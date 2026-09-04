#!/usr/bin/env bash
# Exercise the packaged native application without mounting it with FUSE.
set -euo pipefail

if [[ "${1:-}" == "--session" ]]; then
  clade_app_run=$2
  clade_smoke_root=$3
  clade_original_appimage=$4
  # Direct extraction bypasses the AppImage runtime's environment bootstrap.
  # Supply its paths before any GTK/GStreamer AppRun hook is sourced.
  env APPDIR="$(dirname "$clade_app_run")" APPIMAGE="$clade_original_appimage" \
    "$clade_app_run" >"$clade_smoke_root/startup.log" 2>&1 &
  clade_pid=$!

  # Check both a living native process and an actual mapped application window.
  # The outer timeout terminates the complete process group after observation.
  for ((attempt = 0; attempt < 100; attempt++)); do
    if ! kill -0 "$clade_pid" 2>/dev/null; then
      printf 'Clade exited before its window appeared.\n' >&2
      exit 1
    fi
    if xdotool search --onlyvisible --name '^Clade$' >/dev/null 2>&1; then
      touch "$clade_smoke_root/window-visible"
      break
    fi
    sleep 0.2
  done
  if [[ ! -f "$clade_smoke_root/window-visible" ]]; then
    printf 'Clade did not create a visible window within 20 seconds.\n' >&2
    exit 1
  fi
  if wait "$clade_pid"; then
    printf 'Clade exited before the startup observation period ended.\n' >&2
    exit 1
  else
    printf 'Clade failed before the startup observation period ended.\n' >&2
    exit 1
  fi
fi

if [[ $# -ne 2 ]]; then
  printf 'Usage: bash scripts/smoke-linux.sh <AppImage> <report-directory>\n' >&2
  exit 2
fi

clade_appimage=$(realpath "$1")
clade_script=$(realpath "$0")
mkdir -p "$2"
clade_report_directory=$(realpath "$2")
clade_smoke_root=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/clade-smoke.XXXXXXXX")

clade_cleanup() {
  if [[ -f "$clade_smoke_root/startup.log" ]]; then
    cp "$clade_smoke_root/startup.log" "$clade_report_directory/startup.log"
  fi
  rm -rf -- "$clade_smoke_root"
}
trap clade_cleanup EXIT

chmod u+x "$clade_appimage"
mkdir -p "$clade_smoke_root/extracted"
(
  cd "$clade_smoke_root/extracted"
  "$clade_appimage" --appimage-extract >"$clade_report_directory/extraction.log" 2>&1
)
clade_app_run="$clade_smoke_root/extracted/squashfs-root/AppRun"
test -x "$clade_app_run"

# Keep the smoke launch wholly separate from the runner's existing app data.
# Software rendering is limited to this headless CI launch, not the bundle.
export XDG_DATA_HOME="$clade_smoke_root/data"
export XDG_CONFIG_HOME="$clade_smoke_root/config"
export XDG_CACHE_HOME="$clade_smoke_root/cache"
export XDG_STATE_HOME="$clade_smoke_root/state"
export XDG_RUNTIME_DIR="$clade_smoke_root/runtime"
mkdir -p "$XDG_DATA_HOME" "$XDG_CONFIG_HOME" "$XDG_CACHE_HOME" "$XDG_STATE_HOME" "$XDG_RUNTIME_DIR"
chmod 700 "$XDG_RUNTIME_DIR"
export GDK_BACKEND=x11
export LIBGL_ALWAYS_SOFTWARE=1

clade_exit_status=0
xvfb-run -a -s '-screen 0 1600x1000x24' dbus-run-session -- \
  timeout --kill-after=5s 30s bash "$clade_script" --session "$clade_app_run" "$clade_smoke_root" "$clade_appimage" \
  || clade_exit_status=$?
if [[ "$clade_exit_status" -ne 124 ]]; then
  cat "$clade_smoke_root/startup.log" >&2 || true
  printf 'Expected a living app stopped by timeout (124), received %s.\n' "$clade_exit_status" >&2
  exit 1
fi
test -f "$clade_smoke_root/window-visible"

python3 - "$XDG_DATA_HOME" "$clade_report_directory" <<'PY'
import json
import pathlib
import sqlite3
import sys

data_directory, report_directory = map(pathlib.Path, sys.argv[1:])
app_directory = data_directory / "com.bodeeangus.metadataknowledgesystem"
catalog_path = app_directory / "workspace-catalog.json"
catalog = json.loads(catalog_path.read_text())
workspace_ids = catalog["workspaceIds"]
assert catalog["version"] == 2, "Unexpected workspace catalog version"
assert len(workspace_ids) == 2, "Fresh launch must create exactly two workspaces"
assert len(set(workspace_ids)) == 2, "Fresh workspace IDs must be distinct"
assert catalog["activeWorkspaceId"] in workspace_ids, "Active workspace is missing"
names = []
for workspace_id in workspace_ids:
    assert pathlib.Path(workspace_id).name == workspace_id, "Invalid workspace ID"
    database = app_directory / "workspaces" / f"{workspace_id}.sqlite3"
    assert database.is_file(), f"Workspace database missing: {workspace_id}"
    with sqlite3.connect(f"{database.as_uri()}?mode=ro", uri=True) as connection:
        assert connection.execute("PRAGMA quick_check").fetchone()[0] == "ok"
        names.append(connection.execute("SELECT name FROM workspace_meta WHERE singleton=1").fetchone()[0])
assert sorted(names) == ["Example Workspace", "My Workspace"], names
report = (
    "Native AppImage startup: passed\n"
    "AppImage launched from extracted bundle without FUSE\n"
    "Display: Xvfb/X11; headless software rendering\n"
    "WebKit sandbox: default, not disabled\n"
    "Visible Clade window detected\n"
    "Native process remained alive for the 30-second observation period\n"
    "Isolated workspace catalog and both initial SQLite databases verified\n"
    "Hardware-specific Bazzite graphics, portals, and media playback require user testing\n"
)
(report_directory / "SMOKE-RESULT.txt").write_text(report)
print(report, end="")
PY
