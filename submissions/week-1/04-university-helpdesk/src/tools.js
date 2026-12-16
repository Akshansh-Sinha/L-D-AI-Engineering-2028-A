import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { getUniversityInformation } from "./lookup.js";
import { universityInformation } from "./data.js";

export const universityTool = tool(
  async ({ topic }) => {
    console.log(`[tool] get_university_information topic="${topic}"`);
    return JSON.stringify(getUniversityInformation(topic));
  },
  {
    name: "get_university_information",
    description:
      "Look up an official university policy or schedule by topic. Known topics: " +
      universityInformation.map((d) => d.topic).join(", ") +
      ". Call once per topic; returns the policy or a not-found result.",
    schema: z.object({ topic: z.string().describe("One topic, e.g. 'library' or 'fees'") }),
  },
);
