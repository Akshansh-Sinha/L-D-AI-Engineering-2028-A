import "dotenv/config";
import { createApp } from "./app.js";
import { generateReply } from "./gemini.js";

const port = process.env.PORT || 8101;
createApp(generateReply).listen(port, () => console.log(`Support assistant on :${port}`));
