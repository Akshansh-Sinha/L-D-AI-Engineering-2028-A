import "dotenv/config";
import { createApp } from "./app.js";
import { evaluate } from "./llm.js";

const port = process.env.PORT || 8102;
createApp(evaluate).listen(port, () => console.log(`Interview evaluator on :${port}`));
