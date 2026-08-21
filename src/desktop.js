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

/** Lists all discrete local workspaces and identifies the active one. */
export function listWorkspaces() {
  return invoke("list_workspaces");
}

/** Creates and activates an exactly blank, independently persisted workspace. */
export function createWorkspace(name) {
  return invoke("create_workspace", { name });
}

/** Opens a workspace by stable ID and persists it as the active workspace. */
export function openWorkspace(workspaceId) {
  return invoke("open_workspace", { workspaceId });
}

/** Renames any registered workspace without deriving or changing its database path. */
export function renameWorkspace(workspaceId, name, expectedRevision) {
  return invoke("rename_workspace", { workspaceId, name, expectedRevision });
}

/** Read-only destructive impact calculation for deleting one entire workspace. */
export function previewDeleteWorkspace(workspaceId) {
  return invoke("preview_delete_workspace", { workspaceId });
}

/** Deletes a non-active, non-final workspace after explicit ID and revision confirmation. */
export function deleteWorkspace(workspaceId, expectedRevision, confirmationWorkspaceId) {
  return invoke("delete_workspace", { workspaceId, expectedRevision, confirmationWorkspaceId });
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

/** Opens the native Windows multi-file picker and imports the entire batch atomically. */
export function importAttachments(instanceId, expectedRevision) {
  return invoke("import_attachments", { instanceId, expectedRevision });
}

/** Reorders the complete active or archived attachment list for one Instance. */
export function reorderAttachments(instanceId, attachmentIds, status, expectedRevision) {
  return invoke("reorder_attachments", { instanceId, attachmentIds, status, expectedRevision });
}

export function archiveAttachment(attachmentId, expectedRevision) {
  return invoke("archive_attachment", { attachmentId, expectedRevision });
}

export function restoreAttachment(attachmentId, expectedRevision) {
  return invoke("restore_attachment", { attachmentId, expectedRevision });
}

export function permanentlyDeleteAttachment(attachmentId, expectedRevision) {
  return invoke("permanently_delete_attachment", { attachmentId, expectedRevision });
}

export function openAttachment(attachmentId) {
  return invoke("open_attachment", { attachmentId });
}

export function revealAttachment(attachmentId) {
  return invoke("reveal_attachment", { attachmentId });
}

/** Returns a scoped asset URL suitable for image, audio, video, and PDF rendering. */
export async function attachmentFileUrl(attachmentId) {
  const path = await invoke("attachment_file_path", { attachmentId });
  const convert = window.__TAURI__?.core?.convertFileSrc;
  if (typeof convert !== "function") throw new Error("The managed attachment renderer is unavailable.");
  return convert(path);
}
