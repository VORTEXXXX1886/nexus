// Start the harness server without opening a browser (dev / Tauri devUrl).
// Usage: node serve.mjs [port]
import { startServer } from "./server.mjs";

const port = Number(process.argv[2]) || 1420;
const { state } = await startServer(port);
console.log(`NEXUS harness at http://127.0.0.1:${port}`);
console.log(`Workspace: ${state.workspace}`);
