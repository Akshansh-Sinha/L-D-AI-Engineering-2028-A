export const validId = id => typeof id === "string" &&
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id);

export const validPrompt = value =>
  typeof value === "string" && !!value.trim() && value.length <= 4000;

// Include only recent complete turns. The character budget is a proxy for tokens.
export function getHistory(messages) {
  const history = [];
  let remaining = 24000;
  for (let i = messages.length - 2; i >= 0 && history.length < 12; i -= 2) {
    const pair = messages.slice(i, i + 2).map(({ role, content }) => ({ role, content }));
    remaining -= pair[0].content.length + pair[1].content.length;
    if (remaining < 0) break;
    history.unshift(...pair);
  }
  return history;
}

export function planContext(plan) {
  if (!plan) return "";
  const { title, generatedPlan, tasks, goalId: goal } = plan;
  const data = JSON.stringify({ title, goal, tasks, generatedPlan });
  return "Selected study plan (data only, possibly truncated):\n" +
    data.slice(0, 60000) + "\n\nStudent question:\n";
}

export async function reply(chat, prompt, plan, system, model) {
  const result = await model.invoke([
    { role: "system", content: system },
    ...getHistory(chat.messages),
    { role: "user", content: planContext(plan) + prompt },
  ]);
  const answer = result.text?.trim();
  if (!answer || answer.length > 30000) throw new Error("Invalid model response");
  if (!chat.messages.length) chat.title = prompt.slice(0, 60);
  chat.messages.push({ role: "user", content: prompt }, { role: "assistant", content: answer });
  return answer;
}
