// NEXUS desktop shell (Tauri 2) — scaffold, not yet compiled.
// The harness UI is the self-contained ../index.html; the shell hosts it
// in a native window. Core logic stays in the TypeScript packages for now;
// native commands (orchestrator, Project Brain, verification) are roadmap.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running NEXUS desktop");
}
