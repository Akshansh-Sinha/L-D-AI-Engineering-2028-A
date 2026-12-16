import { TUTOR_SYSTEM_PROMPT } from "./prompt.js";

// system prompt (separate) -> matching history, chronological -> current prompt exactly once.
export const buildMessages = (history, prompt) => [
  { role: "system", content: TUTOR_SYSTEM_PROMPT },
  ...history,
  { role: "user", content: prompt },
];
