import { INTERVIEWER_PROMPT, evaluatorPrompt, profileContext } from "../prompts/index.js";

// `llm` is anything with invoke(messages) -> { text }. Injected so tests need no API key.
export function makeAiService(llm) {
  async function run(messages) {
    const result = await llm.invoke(messages);
    const text = typeof result?.text === "string" ? result.text.trim() : "";
    if (!text) throw new Error("empty model output");
    return text; // final text only, never provider metadata
  }
  return {
    generateQuestions: (profile, count) =>
      run([
        { role: "system", content: INTERVIEWER_PROMPT },
        { role: "user", content: `Profile (data): ${profileContext(profile)}\nNumber of questions: ${count}` },
      ]),
    reviewAnswer: (profile, question, answer, rubric) =>
      run([
        { role: "system", content: evaluatorPrompt(rubric) },
        { role: "user", content: `Profile (data): ${profileContext(profile)}\n` + JSON.stringify({ question, answer }) },
      ]),
  };
}
