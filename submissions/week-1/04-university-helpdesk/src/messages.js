// Helpers to read a LangChain agent result ({ messages }) without exposing it.
function textOf(m) {
  if (typeof m?.text === "string") return m.text;
  if (typeof m?.content === "string") return m.content;
  if (Array.isArray(m?.content)) return m.content.map((p) => (typeof p === "string" ? p : p?.text ?? "")).join("");
  return "";
}
const type = (m) => (typeof m?._getType === "function" ? m._getType() : m?.type ?? m?.role);

export function finalText(messages) {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (["ai", "assistant"].includes(type(messages[i]))) {
      const t = textOf(messages[i]).trim();
      if (t) return t;
    }
  }
  return "";
}

export function toolCallNames(messages) {
  return messages.filter((m) => ["ai", "assistant"].includes(type(m))).flatMap((m) => (m.tool_calls ?? []).map((c) => c.name));
}

// URLs actually returned by tool results (ignores URLs only the model wrote).
export function retrievedUrls(messages) {
  const urls = new Set();
  for (const m of messages) {
    if (type(m) !== "tool") continue;
    for (const hit of textOf(m).match(/https?:\/\/[^\s"'\\<>)\]]+/g) ?? []) urls.add(hit.replace(/[.,;]+$/, ""));
  }
  return [...urls];
}
