import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const desktop = fs.readFileSync(new URL("../src/desktop.js", import.meta.url), "utf8");
const index = fs.readFileSync(new URL("../src/index.html", import.meta.url), "utf8");
const navigation = fs.readFileSync(new URL("../src/navigation.js", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("the desktop boundary exposes the exclusive managed-attachment lifecycle", () => {
  assert.match(desktop, /export function importAttachments\(instanceId, expectedRevision\)[\s\S]*invoke\("import_attachments", \{ instanceId, expectedRevision \}\)/);
  assert.match(desktop, /export function reorderAttachments\(instanceId, attachmentIds, status, expectedRevision\)[\s\S]*invoke\("reorder_attachments", \{ instanceId, attachmentIds, status, expectedRevision \}\)/);
  assert.match(desktop, /export function archiveAttachment\(attachmentId, expectedRevision\)[\s\S]*invoke\("archive_attachment", \{ attachmentId, expectedRevision \}\)/);
  assert.match(desktop, /export function restoreAttachment\(attachmentId, expectedRevision\)[\s\S]*invoke\("restore_attachment", \{ attachmentId, expectedRevision \}\)/);
  assert.match(desktop, /export function permanentlyDeleteAttachment\(attachmentId, expectedRevision\)[\s\S]*invoke\("permanently_delete_attachment", \{ attachmentId, expectedRevision \}\)/);
  assert.match(desktop, /export function openAttachment\(attachmentId\)[\s\S]*invoke\("open_attachment", \{ attachmentId \}\)/);
  assert.match(desktop, /export function revealAttachment\(attachmentId\)[\s\S]*invoke\("reveal_attachment", \{ attachmentId \}\)/);
  assert.match(desktop, /export async function attachmentFileUrl\(attachmentId\)[\s\S]*invoke\("attachment_file_path", \{ attachmentId \}\)[\s\S]*convertFileSrc/);
  assert.doesNotMatch(desktop, /assignAttachment|attachExisting|moveAttachmentToInstance/);
});

test("Archive is a first-class application-wide destination", () => {
  assert.match(index, /href="#\/archive"[^>]*data-view="archive"/);
  assert.match(index, /id="archive-count"/);
  assert.match(navigation, /workspaceViews = new Set\(\[[^\]]*"archive"/);
  assert.match(navigation, /archive: "Archive"/);
  assert.match(application, /archive: renderArchive/);
  assert.match(application, /#archive-count/);
});

test("every Instance can import and render any number of owned attachments", () => {
  assert.match(application, /importAttachments/);
  assert.match(application, /function attachmentsForInstance\(instanceId, status = "active"\)[\s\S]*entry\.instanceId === instanceId && entry\.status === status/);
  assert.match(application, /renderInstanceDetail[\s\S]*renderAttachments\(instance\)/);
  assert.match(application, /button\("Add attachments", "import-attachments"/);
  assert.match(application, /attachmentFileUrl\(/);
  assert.match(application, /const mime = attachment\.mimeType\.toLowerCase\(\)/);
  assert.match(application, /mime\.startsWith\(["']image\//);
  assert.match(application, /mime\.startsWith\(["']audio\//);
  assert.match(application, /mime\.startsWith\(["']video\//);
  assert.match(application, /application\/pdf/);
  assert.match(application, /document\.createElement\("img"\)/);
  assert.match(application, /document\.createElement\("iframe"\)/);
  assert.match(application, /media = document\.createElement\(kind\)[\s\S]*media\.controls = true/);
  assert.match(styles, /\.attachment-preview/);
});

test("active attachment controls support order, archive, native open, and Explorer reveal", () => {
  assert.match(application, /reorderAttachments/);
  assert.match(application, /archiveAttachment/);
  assert.match(application, /openAttachment/);
  assert.match(application, /revealAttachment/);
  assert.match(application, /button\("Archive", "archive-attachment"/);
  assert.match(application, /button\("Open", "open-attachment"/);
  assert.match(application, /button\("Show in Explorer", "reveal-attachment"/);
  assert.match(application, /button\("Move up", "move-attachment"[\s\S]*data-direction="up"/);
  assert.match(application, /button\("Move down", "move-attachment"[\s\S]*data-direction="down"/);
  assert.match(application, /reorderAttachments\(target\.dataset\.instanceId, items\.map\(\(entry\) => entry\.id\), "active", revision\)/);
});

test("the Archive offers restoration and confirmed permanent deletion without sharing files", () => {
  assert.match(application, /function renderArchive\(/);
  assert.match(application, /state\.attachments\.filter\([^\n]*status[^\n]*archived/);
  assert.match(application, /restoreAttachment/);
  assert.match(application, /permanentlyDeleteAttachment/);
  assert.match(application, /button\("Restore", "restore-attachment"/);
  assert.match(application, /button\("Delete permanently", "review-permanent-attachment-delete"/);
  assert.match(application, /button\("Delete permanently", "confirm-permanent-attachment-delete"/);
  assert.match(application, /permanent(?:ly)? delete|cannot be undone/i);
  assert.match(application, /semanticName\("instance"/);
  assert.doesNotMatch(application, /attach-existing|share-attachment/);
});
