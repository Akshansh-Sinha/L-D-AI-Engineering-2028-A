import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Needs a disposable MongoDB: TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm test
const uri = process.env.TEST_MONGO_URI;
test("preview/confirm lifecycle", { skip: !uri }, async (t) => {
  process.env.GEMINI_API_KEY = "test";
  const { default: express } = await import("express");
  const { default: mongoose } = await import("mongoose");
  const { default: StudyGoal } = await import("../models/StudyGoal.js");
  const { default: StudyPlan } = await import("../models/StudyPlan.js");
  const { previewPlan, confirmPlan } = await import("../controllers/planPreview.js");
  const { llm } = await import("../services/llm.service.js");

  const dbName = "preview_test_" + randomUUID().replaceAll("-", "");
  await mongoose.connect(uri, { dbName });
  const owner = new mongoose.Types.ObjectId();
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => ((req.owner = owner), next()));
  app.post("/preview", previewPlan);
  app.post("/confirm", confirmPlan);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  t.after(async () => {
    server.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  let calls = 0, mode = "ok", prompt = "";
  t.mock.method(llm, "invoke", async (messages) => {
    calls++;
    prompt = messages.at(-1).content;
    if (mode === "fail") throw new Error("offline");
    return { text: mode === "empty" ? "  " : "Day 1: Hooks" };
  });
  const post = async (path, body) => {
    const r = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    return { status: r.status, json: await r.json() };
  };
  const deadline = (n) => new Date(Date.now() + n * 86400000);
  const goal = await StudyGoal.create({ owner, subject: "React", topics: ["Hooks", "Routing", "Redux"], deadline: deadline(4), hoursPerDay: 1.5, proficiency: "Beginner" });

  // invalid / unknown ids
  assert.equal((await post("/preview", { goalId: "nope" })).status, 400);
  assert.equal((await post("/preview", { goalId: "a".repeat(24) })).status, 404);

  // preview twice: no StudyPlan written, client hours ignored
  const p1 = await post("/preview", { goalId: String(goal._id), hoursPerDay: 99, deadline: "2020-01-01" });
  assert.equal(p1.status, 200);
  assert.equal(p1.json.days, 5);
  assert.equal(p1.json.availableHours, 7.5);
  assert.match(prompt, /Hours Per Day: 1.5/);
  await post("/preview", { goalId: String(goal._id) });
  assert.equal(await StudyPlan.countDocuments(), 0);

  // confirm saves exactly one plan from the approved text; no extra model call
  const before = calls;
  const body = { goalId: String(goal._id), goalVersion: p1.json.goalVersion, generatedPlan: "Day 1: Hooks (edited)" };
  const c = await post("/confirm", body);
  assert.equal(c.status, 201);
  assert.equal(c.json.source, "ai");
  assert.equal(c.json.generatedPlan, "Day 1: Hooks (edited)");
  assert.equal(calls, before);
  assert.equal(await StudyPlan.countDocuments(), 1);

  // validation on confirm
  assert.equal((await post("/confirm", { ...body, generatedPlan: " " })).status, 400);
  assert.equal((await post("/confirm", { ...body, generatedPlan: "x".repeat(50001) })).status, 400);
  assert.equal((await post("/confirm", { ...body, goalVersion: "bad" })).status, 400);

  // goal edited after preview -> 409
  await StudyGoal.updateOne({ _id: goal._id }, { hoursPerDay: 3 });
  assert.equal((await post("/confirm", body)).status, 409);
  assert.equal(await StudyPlan.countDocuments(), 1);

  // past / far deadlines: 400 and no model call
  const n = calls;
  const past = await StudyGoal.create({ owner, subject: "Old", topics: ["a"], deadline: deadline(-3), hoursPerDay: 1 });
  const far = await StudyGoal.create({ owner, subject: "Far", topics: ["a"], deadline: deadline(45), hoursPerDay: 1 });
  assert.equal((await post("/preview", { goalId: String(past._id) })).status, 400);
  assert.equal((await post("/preview", { goalId: String(far._id) })).status, 400);
  assert.equal(calls, n);

  // provider failure and empty answer -> 502, nothing saved
  mode = "fail";
  assert.equal((await post("/preview", { goalId: String(goal._id) })).status, 502);
  mode = "empty";
  assert.equal((await post("/preview", { goalId: String(goal._id) })).status, 502);
  assert.equal(await StudyPlan.countDocuments(), 1);
});
