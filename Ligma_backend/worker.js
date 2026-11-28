// Worker-only process: BullMQ workers without the HTTP/Socket.IO API.
//   npm run worker
// Same environment as the API; RUN_API defaults to false here.
process.env.RUN_API = process.env.RUN_API || "false";
process.env.RUN_WORKERS = process.env.RUN_WORKERS || "true";

await import("./index.js");
