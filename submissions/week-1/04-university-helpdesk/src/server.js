import "dotenv/config";
import { createApp } from "./app.js";
import { runAgent } from "./agent.js";

const port = process.env.PORT || 8104;
createApp(runAgent).listen(port, () => console.log(`University helpdesk on :${port}`));
