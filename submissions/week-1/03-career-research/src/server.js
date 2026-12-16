import "dotenv/config";
import { createApp } from "./app.js";
import { runAgent } from "./agent.js";

const port = process.env.PORT || 8103;
createApp(runAgent).listen(port, () => console.log(`Career research on :${port}`));
