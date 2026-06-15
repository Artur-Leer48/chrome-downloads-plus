# Downloads Plus

A Chrome extension that lets you pick any subfolder of your Downloads directory as the automatic save target for new downloads — without any confirmation dialogs.

## How it works

When you trigger a download, the extension intercepts it via `chrome.downloads.onDeterminingFilename` and redirects it into your selected subfolder. You pick the folder once through a native Windows folder dialog; from then on every download lands there automatically until you change it.

The folder picker is powered by a small Python native messaging host that opens a real Windows dialog. Chrome extensions cannot open OS dialogs directly, so this bridge is necessary.

## Requirements

- Windows
- Python 3.x (standard installation includes tkinter)
  - Verify: `python -c "import tkinter"` should return no errors

## Setup

### 1. Load the extension

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select this folder
5. Copy the **Extension ID** shown (32 characters)

### 2. Install the native host

The native host is what opens the Windows folder dialog.

1. Open the `native_host\` folder
2. Run `install_host.bat` (double-click)
3. Paste the Extension ID when prompted
4. The script writes the host manifest and registers it in the Windows registry

### 3. Reload the extension

Hit the reload button on `chrome://extensions` for Downloads Plus.

## Usage

1. Click the Downloads Plus icon in the toolbar
2. Click **Select folder…**
3. A Windows folder dialog opens — pick any subfolder inside your Downloads folder
4. Select it in the dropdown as the active target
5. All new downloads go there automatically

To stop redirecting, select **No subfolder (default)** in the dropdown.

## Why only subfolders of Downloads?

Chrome's download API only accepts paths relative to the system Downloads folder. This is a hard browser-level restriction, not something the extension can work around. The folder dialog opens directly inside your Downloads folder so you can create and pick subfolders freely.

## Project structure

```
chrome-downloads-plus/
  manifest.json            Extension config (Manifest V3)
  background.js            Service worker: intercepts downloads + native messaging
  popup.html               Popup UI
  popup.css                Styles (light + dark mode)
  popup.js                 Popup logic
  icons/                   Extension icons
  native_host/
    folder_picker_host.py  Opens the Windows folder dialog, returns relative path
    run_host.bat           Wrapper Chrome launches as the native host
    install_host.bat       One-time setup: writes manifest, sets registry key
    folder_picker_host.json  Host manifest template
```

## Troubleshooting

| Issue | Fix |
|---|---|
| "Native host not connected" | Run `install_host.bat` again, then reload the extension |
| Dialog does not appear | Run `python native_host\folder_picker_host.py` in a terminal to see errors |
| tkinter not available | Reinstall Python with default options (tkinter is included by default) |
| Folder not being applied | Make sure you also select it in the dropdown after adding it |
