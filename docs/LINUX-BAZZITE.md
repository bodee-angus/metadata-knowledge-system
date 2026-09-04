# Clade 0.9.1 on Bazzite

The Linux product test is a native **x86_64 AppImage** for Intel and AMD PCs running Bazzite. It contains the same Clade application, SQLite workspace engine, and intrinsic editing improvements as the Windows build.

## Install with the desktop interface

1. Sign in to GitHub and open the latest successful **Linux Product-Test AppImage** run in [Clade Actions](https://github.com/bodee-angus/metadata-knowledge-system/actions/workflows/linux-product-test.yml). Check that its source commit is the iteration you intend to test.
2. In the run's **Artifacts** section, download **Clade-Linux-Product-Test-0.9.1**. Extract the downloaded ZIP in Files or Dolphin. The application inside is `Clade_0.9.1_amd64.AppImage`.
3. Open **Bazaar**, search for **Gear Lever**, and install it.
4. Open Gear Lever and add the extracted AppImage. Follow its desktop integration prompt to make Clade available in your application menu.
5. Launch **Clade** from the application menu. A genuinely fresh installation offers a removable **Example Workspace** and a separate blank **My Workspace**.

Alternatively, keep the AppImage in a permanent folder, enable execution in its file properties, and open it directly. Bazzite documents both direct execution and Gear Lever integration in its [AppImage guide](https://docs.bazzite.gg/Installing_and_Managing_Software/AppImage/).

The download also contains this guide, `PRODUCT-TEST.md`, `ARCHITECTURE.md`, the release manifest, build provenance, `Cargo.lock`, and `SHA256SUMS.txt`. The checksum identifies the AppImage bytes; the provenance identifies the source commit and build. For optional terminal verification from the extracted directory:

```bash
sha256sum -c SHA256SUMS.txt
```

## Start a test workspace

Create a workspace and connect a new folder under Documents, such as **Clade Test Workspace**, using Clade's Workspace Folder controls. Imports become available after a folder is connected. Native file selection, **Open**, **Open containing folder**, and **Open Folder** use your Linux desktop applications.

To bring an existing portable Clade workspace from Windows, close Clade there, let any synchronisation finish, and copy or synchronise the **complete Workspace Folder**, including its application-managed revision history. On Linux use **Open Existing Folder** to select that folder. Clade verifies the revision and creates its own local working copy. Edit from one installation at a time and use **Refresh** after synchronisation.

On a standard Linux installation, Clade's private application data is under `~/.local/share/com.bodeeangus.metadataknowledgesystem`; a configured `XDG_DATA_HOME` changes this base directory. Your selected Workspace Folder is separate and stays at the location you chose. Close Clade before copying either directory for a backup.

## Check this iteration

1. Create a Template and an Instance, edit a value, close Clade, and relaunch. Confirm the workspace and change remain.
2. Add a Temporal Field. Try Year, Quarter, Month, Calendar date, and Date and time. Confirm broad dates retain their precision, and editing a timestamp retains its seconds and UTC offset.
3. Add a Location Field with geographic context and coordinates, including a zero latitude or longitude. Edit its label and confirm its precise values remain. Check the derived Address/place and geographic containment in Intrinsic Templates.
4. Import files whose names contain spaces. Try opening an attachment, opening its containing folder, and opening the Workspace Folder. Confirm each uses your desktop's application or file manager.
5. Open the Graph. Check visible labels, continuous motion, zoom, dragging, and click-to-centre on your actual GPU and desktop session. Check an image and an audio/video attachment as well; playback depends on the format and available decoder support.
6. Resize the window and open the Inspector. Confirm readable controls and unclipped dialogs on your display scale.

The platform-independent scenarios in `PRODUCT-TEST.md` also apply. Its Windows installation, PowerShell, and File Explorer instructions are specific to the Windows build; use the Linux installation and file controls above on Bazzite.

## Build verification and updates

The Linux workflow runs JavaScript and native Rust tests, builds the AppImage on Ubuntu 22.04, and launches the extracted package under a virtual display with isolated application data. The launch check verifies that the process stays running and creates its native workspace catalog. This does not verify a physical Bazzite installation, a particular NVIDIA/AMD/Intel driver, or visual rendering on your monitor; the checks above cover those remaining integration points.

The build follows Tauri's [AppImage baseline and multimedia bundling guidance](https://v2.tauri.app/distribute/appimage/). Clade retains its WebGL2 graph and hardware acceleration settings.

For a later product test, close Clade, download the new successful artifact, and replace the integrated AppImage through Gear Lever. This build has no automatic update feed. Replacing the application preserves separately stored workspace data.
