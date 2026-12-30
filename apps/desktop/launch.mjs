// Launch the NEXUS harness: start the local server and open the browser.
// Usage: node launch.mjs [workspace-folder]
import { spawn } from "node:child_process";
import { startServer } from "./server.mjs";

const port = Number(process.env.NEXUS_PORT) || 1420;
const workspace = process.argv[2];
const { state } = await startServer(port, workspace);
const url = `http://127.0.0.1:${port}`;
console.log(`NEXUS harness: ${url}`);
console.log(`Workspace: ${state.workspace}`);
console.log("Press Ctrl+C to stop.");

const opener =
  process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] :
  process.platform === "darwin" ? ["open", [url]] :
  ["xdg-open", [url]];
try {
  spawn(opener[0], opener[1], { detached: true, stdio: "ignore" }).unref();
} catch {
  console.log("Open this address in your browser: " + url);
}
