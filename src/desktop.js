const tauriInvoke = () => window.__TAURI__?.core?.invoke;

export function isDesktopRuntime() {
  return typeof tauriInvoke() === "function";
}

async function invoke(command, payload = {}) {
  const invokeCommand = tauriInvoke();
  if (!invokeCommand) return null;
  return invokeCommand(command, payload);
}

export function loadDesktopWorkspace() {
  return invoke("bootstrap_workspace");
}

export function persistInstanceValue(instanceId, fieldKey, value) {
  return invoke("update_instance_value", { instanceId, fieldKey, value });
}

export function persistInstanceNotes(instanceId, notes) {
  return invoke("update_instance_notes", { instanceId, notes });
}

export function persistCompletion(instanceId, completed) {
  return invoke("set_instance_completion", { instanceId, completed });
}

export function requestIntegrityAudit() {
  return invoke("run_integrity_audit");
}
