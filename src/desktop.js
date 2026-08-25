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

/** Creates and activates an exactly blank portable workspace in a user-selected folder. */
export function createWorkspace(name) {
  return invoke("create_workspace", { name });
}

/** Moves the complete active workspace, including its database and attachments, to a selected folder. */
export function chooseWorkspaceFilesDirectory(expectedWorkspaceId) {
  return invoke("choose_workspace_files_directory", { expectedWorkspaceId });
}

/** Connects an existing portable workspace folder and makes it active. */
export function openWorkspaceVault() {
  return invoke("open_workspace_vault");
}

/** Reloads the active workspace from its portable folder after cloud synchronization. */
export function refreshWorkspaceVault(expectedWorkspaceId) {
  return invoke("refresh_workspace_vault", { expectedWorkspaceId });
}

/** Removes this installation's folder association without deleting either copy of the workspace. */
export function disconnectWorkspaceVault(expectedWorkspaceId, expectedRevision) {
  return invoke("disconnect_workspace_vault", { expectedWorkspaceId, expectedRevision });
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

/** Copies one or more computer files into the active workspace Inbox without assigning an owner. */
export function importInboxFiles(expectedWorkspaceId, expectedRevision) {
  return invoke("import_inbox_files", { expectedWorkspaceId, expectedRevision });
}

/** Returns the active workspace's validated managed-files directory. */
export function workspaceFilesPath(expectedWorkspaceId) {
  return invoke("workspace_files_path", { expectedWorkspaceId });
}

/** Opens the active workspace's managed-files directory in the native file browser. */
export function openWorkspaceFiles(expectedWorkspaceId) {
  return invoke("open_workspace_files", { expectedWorkspaceId });
}

/** Claims an Inbox file for exactly one Instance while preserving the managed file's stable ID. */
export function attachInboxFile(fileId, instanceId, expectedWorkspaceId, expectedRevision) {
  return invoke("attach_inbox_file", { fileId, instanceId, expectedWorkspaceId, expectedRevision });
}

/** Claims a selected batch atomically; either every file receives the owner or none do. */
export function attachInboxFiles(fileIds, instanceId, expectedWorkspaceId, expectedRevision) {
  return invoke("attach_inbox_files", { fileIds, instanceId, expectedWorkspaceId, expectedRevision });
}

export function archiveInboxFile(fileId, expectedWorkspaceId, expectedRevision) {
  return invoke("archive_inbox_file", { fileId, expectedWorkspaceId, expectedRevision });
}

export function restoreInboxFile(fileId, expectedWorkspaceId, expectedRevision) {
  return invoke("restore_inbox_file", { fileId, expectedWorkspaceId, expectedRevision });
}

export function permanentlyDeleteInboxFile(fileId, expectedWorkspaceId, expectedRevision) {
  return invoke("permanently_delete_inbox_file", { fileId, expectedWorkspaceId, expectedRevision });
}

export function openInboxFile(fileId, expectedWorkspaceId) {
  return invoke("open_inbox_file", { fileId, expectedWorkspaceId });
}

export function revealInboxFile(fileId, expectedWorkspaceId) {
  return invoke("reveal_inbox_file", { fileId, expectedWorkspaceId });
}

export async function inboxFileUrl(fileId, expectedWorkspaceId) {
  const path = await invoke("inbox_file_path", { fileId, expectedWorkspaceId });
  const convert = window.__TAURI__?.core?.convertFileSrc;
  if (typeof convert !== "function") throw new Error("The managed file renderer is unavailable.");
  return convert(path);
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
