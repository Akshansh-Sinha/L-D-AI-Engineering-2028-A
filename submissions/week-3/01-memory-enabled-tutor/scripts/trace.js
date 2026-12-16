import { buildMessages } from "../src/messages.js";
import { arrayMemory } from "../src/memory/arrayMemory.js";
import { createMapMemory } from "../src/memory/mapMemory.js";

const show = (label, msgs) =>
  console.log(`\n${label}\n` + msgs.map((m) => `  ${m.role.padEnd(9)} ${m.role === "system" ? "(tutor prompt)" : m.content}`).join("\n"));
const fake = (p) => `(reply to: ${p})`;

console.log("=== Milestone 1: STATELESS (system + current prompt only) ===");
show("Turn 1 input", buildMessages([], "My preferred language is JavaScript."));
show("Turn 2 input — the model cannot know the language", buildMessages([], "Which language do I prefer?"));

console.log("\n=== Milestone 2: ONE shared array (unsafe) ===");
arrayMemory.append("chat-A", "My preferred language is JavaScript.", fake("A1"));
arrayMemory.append("chat-B", "My preferred language is Python.", fake("B1"));
show("Chat A asks 'which language?' — sees B's data too", buildMessages(arrayMemory.get("chat-A"), "Which language do I prefer?"));

console.log("\n=== Milestone 3: Map keyed by conversation ID ===");
const map = createMapMemory();
map.append("chat-A", "My preferred language is JavaScript.", fake("A1"));
map.append("chat-B", "My preferred language is Python.", fake("B1"));
show("Chat A input — only A", buildMessages(map.get("chat-A"), "Which language do I prefer?"));
show("Chat B input — only B", buildMessages(map.get("chat-B"), "Which language do I prefer?"));
map.delete("chat-A");
show("Chat A after clear — empty history", buildMessages(map.get("chat-A"), "Which language do I prefer?"));
