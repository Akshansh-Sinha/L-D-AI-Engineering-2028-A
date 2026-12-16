import { universityInformation } from "./data.js";

const norm = (s) => s.toLowerCase().replace(/\s+/g, " ").trim();
const commonPrefix = (a, b) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};

// Plain JS lookup, testable without any AI. Returns { found, ... }.
export function getUniversityInformation(topic, data = universityInformation) {
  const t = norm(topic);
  if (!t) return { found: false, message: "No topic given." };
  const hit = data.find((d) => {
    const k = norm(d.topic);
    return k === t || k.includes(t) || t.includes(k) || commonPrefix(k, t) >= 4; // exam ~ examination
  });
  return hit
    ? { found: true, topic: hit.topic, information: hit.information }
    : { found: false, message: `No information available for "${topic}".`, availableTopics: data.map((d) => d.topic) };
}
