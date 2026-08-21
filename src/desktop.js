const tauriInvoke = () => window.__TAURI__?.core?.invoke;

export function isDesktopRuntime() {
  return typeof tauriInvoke() === "function";
}

async function invoke(command, payload = {}) {
  const call = tauriInvoke();
  if (!call) throw new Error("The persistent desktop repository is not available in this browser preview.");
  return call(command, payload);
}

/** Complete, canonical WorkspaceState. */
export function loadWorkspace() {
  return invoke("get_workspace_state");
}

/** Read-only impact calculation. No repository state changes. */
export function previewWorkspaceOperation(operation) {
  return invoke("preview_operation", { operation });
}

/** Optimistic transactional commit. Returns the complete refreshed WorkspaceState. */
export function commitWorkspaceOperation(operation, expectedRevision) {
  return invoke("commit_operation", { operation, expectedRevision });
}

export function requestIntegrityAudit() {
  return invoke("run_integrity_audit");
}
