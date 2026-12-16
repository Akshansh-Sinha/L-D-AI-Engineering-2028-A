import { REVIEWER_PROMPT, reviewInput } from "../prompts/index.js";

// `llm` only needs invoke(messages) -> { text }; injected so tests need no API key.
export function makeReviewer(llm) {
  return async function draftReview(rubric, submission) {
    const result = await llm.invoke([
      { role: "system", content: REVIEWER_PROMPT },
      { role: "user", content: reviewInput(rubric, submission) },
    ]);
    const text = typeof result?.text === "string" ? result.text.trim() : "";
    if (!text) throw new Error("empty model output");
    return text;
  };
}
