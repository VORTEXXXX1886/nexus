// NEXUS harness local server. Zero dependencies.
// Binds 127.0.0.1 only. All file/command operations are confined to the
// chosen workspace root; path traversal outside it is refused.
// Mutating operations and command execution require an approval field:
// "auto" (Approve for me) or "approved" (user confirmed in the UI).
import { createServer as httpCreateServer } from "node:http";
import { spawn } from "node:child_process";
import {
  readdir, readFile, writeFile, mkdir, stat, access,
} from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve, relative, sep, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const APP_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(APP_DIR, "..", "..");
const MAX_BODY = 2 * 1024 * 1024;
const MAX_FILE = 1024 * 1024;
const MAX_OUTPUT = 64 * 1024;

export function resolveWithin(root, relPath = ".") {
  const target = resolve(root, String(relPath || "."));
  const rel = relative(root, target);
  if (rel === ".." || rel.startsWith(".." + sep) || rel.startsWith("../")) {
    throw Object.assign(new Error("Path escapes workspace: " + relPath), { status: 403 });
  }
  return target;
}

function json(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { "content-type": "application/json" });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw Object.assign(new Error("Body too large"), { status: 413 });
    chunks.push(c);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Invalid JSON body"), { status: 400 }); }
}

function requireApproval(body) {
  if (body.approval !== "auto" && body.approval !== "approved") {
    throw Object.assign(
      new Error("Approval required: set approval mode to Approve for me, or confirm the action."),
      { status: 403, code: "approval_required" });
  }
}

export function runCommand(command, cwd, timeoutMs = 30000) {
  return new Promise((resolvePromise) => {
    const child = spawn(command, { cwd, shell: true, windowsHide: true });
    let stdout = "", stderr = "", timedOut = false;
    const cap = (s) => s.length > MAX_OUTPUT ? s.slice(0, MAX_OUTPUT) + "\n[output truncated]" : s;
    const timer = setTimeout(() => { timedOut = true; child.kill("SIGKILL"); }, timeoutMs);
    child.stdout.on("data", d => { stdout = cap(stdout + d); });
    child.stderr.on("data", d => { stderr = cap(stderr + d); });
    child.on("error", e => {
      clearTimeout(timer);
      resolvePromise({ exitCode: null, stdout, stderr: stderr + String(e.message), timedOut });
    });
    child.on("close", code => {
      clearTimeout(timer);
      resolvePromise({ exitCode: code, stdout, stderr, timedOut });
    });
  });
}

async function listDir(abs) {
  const entries = await readdir(abs, { withFileTypes: true });
  return entries
    .filter(e => e.name !== ".git" && e.name !== "node_modules")
    .map(e => ({ name: e.name, type: e.isDirectory() ? "dir" : "file" }))
    .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "dir" ? -1 : 1));
}

async function searchFiles(root, query, mode, limit = 100) {
  const hits = [];
  const q = query.toLowerCase();
  async function walk(abs, rel) {
    if (hits.length >= limit) return;
    let entries;
    try { entries = await readdir(abs, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (hits.length >= limit) return;
      if (e.name === ".git" || e.name === "node_modules") continue;
      const childRel = rel ? rel + "/" + e.name : e.name;
      if (e.isDirectory()) await walk(join(abs, e.name), childRel);
      else if (mode === "name") {
        if (e.name.toLowerCase().includes(q)) hits.push({ path: childRel });
      } else {
        try {
          const st = await stat(join(abs, e.name));
          if (st.size > MAX_FILE) continue;
          const text = await readFile(join(abs, e.name), "utf8");
          const lines = text.split("\n");
          for (let i = 0; i < lines.length; i++) {
            if (lines[i].toLowerCase().includes(q)) {
              hits.push({ path: childRel, line: i + 1, text: lines[i].trim().slice(0, 200) });
              break;
            }
          }
        } catch { /* binary or unreadable */ }
      }
    }
  }
  await walk(root, "");
  return hits;
}

async function loadManifests(dirs) {
  const out = [];
  for (const { dir, source } of dirs) {
    if (!existsSync(dir)) continue;
    let entries = [];
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      for (const fname of ["skill.json", "plugin.json"]) {
        const p = join(dir, e.name, fname);
        if (!existsSync(p)) continue;
        try {
          const manifest = JSON.parse(await readFile(p, "utf8"));
          out.push({
            id: manifest.name || e.name,
            name: manifest.name || e.name,
            version: manifest.version || "",
            description: manifest.description || "",
            capabilities: manifest.capabilities || [],
            permissions: manifest.permissions || {},
            command: manifest.command || null,
            prompt: manifest.prompt || null,
            source,
            path: join(dir, e.name),
          });
        } catch { /* skip invalid manifest */ }
        break;
      }
    }
  }
  return out;
}

export function createHarnessServer(options = {}) {
  const state = {
    workspace: resolve(options.workspace || REPO_ROOT),
    log: [],
  };
  const logAction = (action, detail) => {
    state.log.unshift({ ts: Date.now(), action, detail: String(detail).slice(0, 300) });
    state.log = state.log.slice(0, 200);
  };
  const stateFile = () => join(state.workspace, ".nexus", "nexus-state.json");
  async function readState() {
    try { return JSON.parse(await readFile(stateFile(), "utf8")); }
    catch { return { disabledPlugins: [] }; }
  }
  async function writeState(s) {
    await mkdir(join(state.workspace, ".nexus"), { recursive: true });
    await writeFile(stateFile(), JSON.stringify(s, null, 2));
  }
  const pluginDirs = () => [
    { dir: join(REPO_ROOT, "extensions"), source: "repo" },
    { dir: join(state.workspace, ".nexus", "plugins"), source: "workspace" },
  ];
  const skillDirs = () => [
    { dir: join(REPO_ROOT, "extensions"), source: "repo" },
    { dir: join(state.workspace, ".nexus", "skills"), source: "workspace" },
  ];

  const server = httpCreateServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const path = url.pathname;
    try {
      if (path === "/" || path === "/index.html") {
        const body = await readFile(join(APP_DIR, "index.html"));
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        return res.end(body);
      }
      if (!path.startsWith("/api/")) { res.writeHead(404); return res.end("not found"); }

      if (path === "/api/health") return json(res, 200, { ok: true, workspace: state.workspace });
      if (path === "/api/log") return json(res, 200, { log: state.log });

      if (path === "/api/workspace" && req.method === "GET")
        return json(res, 200, { workspace: state.workspace, name: basename(state.workspace) });
      if (path === "/api/workspace" && req.method === "POST") {
        const body = await readBody(req);
        const target = resolve(String(body.path || ""));
        const st = await stat(target).catch(() => null);
        if (!st || !st.isDirectory())
          throw Object.assign(new Error("Not a folder: " + target), { status: 400 });
        state.workspace = target;
        logAction("workspace", target);
        return json(res, 200, { workspace: state.workspace, name: basename(state.workspace) });
      }
      if (path === "/api/browse") {
        // Folder picker: list directory names only (no file contents).
        const target = resolve(url.searchParams.get("path") || homedir());
        const entries = await readdir(target, { withFileTypes: true });
        return json(res, 200, {
          path: target,
          parent: dirname(target) === target ? null : dirname(target),
          dirs: entries.filter(e => e.isDirectory()).map(e => e.name).sort(),
        });
      }

      if (path === "/api/files/tree") {
        const rel = url.searchParams.get("path") || ".";
        const abs = resolveWithin(state.workspace, rel);
        return json(res, 200, { path: rel, entries: await listDir(abs) });
      }
      if (path === "/api/files/read") {
        const rel = url.searchParams.get("path") || "";
        const abs = resolveWithin(state.workspace, rel);
        const st = await stat(abs);
        if (st.size > MAX_FILE) throw Object.assign(new Error("File too large to read (1 MB limit)"), { status: 413 });
        const content = await readFile(abs, "utf8");
        logAction("read", rel);
        return json(res, 200, { path: rel, content, size: st.size });
      }
      if (path === "/api/files/write" && req.method === "POST") {
        const body = await readBody(req);
        requireApproval(body);
        const abs = resolveWithin(state.workspace, body.path);
        await mkdir(dirname(abs), { recursive: true });
        await writeFile(abs, String(body.content ?? ""), "utf8");
        logAction("write", body.path);
        return json(res, 200, { ok: true, path: body.path });
      }
      if (path === "/api/files/mkdir" && req.method === "POST") {
        const body = await readBody(req);
        requireApproval(body);
        const abs = resolveWithin(state.workspace, body.path);
        await mkdir(abs, { recursive: true });
        logAction("mkdir", body.path);
        return json(res, 200, { ok: true, path: body.path });
      }
      if (path === "/api/files/search") {
        const q = url.searchParams.get("q") || "";
        const mode = url.searchParams.get("mode") === "name" ? "name" : "content";
        if (!q) return json(res, 200, { hits: [] });
        return json(res, 200, { hits: await searchFiles(state.workspace, q, mode) });
      }
      if (path === "/api/command" && req.method === "POST") {
        const body = await readBody(req);
        requireApproval(body);
        const command = String(body.command || "").trim();
        if (!command) throw Object.assign(new Error("Empty command"), { status: 400 });
        const cwd = resolveWithin(state.workspace, body.cwd || ".");
        const timeout = Math.min(Math.max(Number(body.timeoutMs) || 30000, 1000), 120000);
        logAction("command", command);
        const result = await runCommand(command, cwd, timeout);
        return json(res, 200, result);
      }
      if (path === "/api/git/status") {
        const r = await runCommand("git status --porcelain --branch", state.workspace, 15000);
        return json(res, 200, { isRepo: r.exitCode === 0, output: (r.stdout || r.stderr).trim() });
      }
      if (path === "/api/git/diff") {
        const r = await runCommand("git diff --stat", state.workspace, 15000);
        return json(res, 200, { isRepo: r.exitCode === 0, output: (r.stdout || r.stderr).trim() });
      }
      if (path === "/api/plugins") {
        const s = await readState();
        const plugins = (await loadManifests(pluginDirs()))
          .map(p => ({ ...p, enabled: !s.disabledPlugins.includes(p.id) }));
        return json(res, 200, { plugins });
      }
      if (path === "/api/plugins/toggle" && req.method === "POST") {
        const body = await readBody(req);
        requireApproval(body);
        const s = await readState();
        s.disabledPlugins = body.enabled
          ? s.disabledPlugins.filter(id => id !== body.id)
          : [...new Set([...s.disabledPlugins, body.id])];
        await writeState(s);
        logAction("plugin-toggle", body.id + " " + (body.enabled ? "enabled" : "disabled"));
        return json(res, 200, { ok: true });
      }
      if (path === "/api/plugins/run" && req.method === "POST") {
        const body = await readBody(req);
        requireApproval(body);
        const plugins = await loadManifests(pluginDirs());
        const plugin = plugins.find(p => p.id === body.id);
        if (!plugin) throw Object.assign(new Error("Plugin not found: " + body.id), { status: 404 });
        if (!plugin.command) throw Object.assign(new Error("Plugin declares no command: " + body.id), { status: 400 });
        const s = await readState();
        if (s.disabledPlugins.includes(plugin.id))
          throw Object.assign(new Error("Plugin is disabled: " + body.id), { status: 403 });
        logAction("plugin-run", plugin.id + ": " + plugin.command);
        const result = await runCommand(plugin.command, state.workspace, 60000);
        return json(res, 200, result);
      }
      if (path === "/api/skills") {
        return json(res, 200, { skills: await loadManifests(skillDirs()) });
      }
      res.writeHead(404); res.end("not found");
    } catch (e) {
      json(res, e.status || 500, { error: e.message, code: e.code || null });
    }
  });
  return { server, state };
}

export function startServer(port = 1420, workspace) {
  const { server, state } = createHarnessServer({ workspace });
  return new Promise((resolvePromise) => {
    server.listen(port, "127.0.0.1", () => resolvePromise({ server, state, port }));
  });
}
