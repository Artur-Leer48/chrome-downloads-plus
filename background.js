const STORAGE_KEY      = "selectedFolder";
const NATIVE_HOST_NAME = "com.downloads_plus.folder_picker";

function getBaseFilename(filename) {
  return filename.replace(/\\/g, "/").split("/").pop() || filename;
}

// Intercept every download before Chrome picks a save path.
// suggest() only accepts paths relative to the Downloads folder.
chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  chrome.storage.sync.get(STORAGE_KEY, (result) => {
    const folder = (result[STORAGE_KEY] || "").trim();

    if (!folder) {
      suggest();
      return;
    }

    const base       = getBaseFilename(item.filename);
    const normalized = folder.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");

    suggest({ filename: `${normalized}/${base}`, conflictAction: "uniquify" });
  });
  return true;
});

// Relay folder-picker requests from the popup to the native host.
// Popups cannot call connectNative directly — only service workers can.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action !== "pickFolder") return false;

  let port;
  try {
    port = chrome.runtime.connectNative(NATIVE_HOST_NAME);
  } catch (err) {
    sendResponse({ error: `Native host unreachable: ${err.message}` });
    return true;
  }

  let responded = false;

  port.onMessage.addListener((response) => {
    responded = true;
    port.disconnect();
    sendResponse(response);
  });

  port.onDisconnect.addListener(() => {
    if (!responded) {
      const err = chrome.runtime.lastError?.message || "Native host disconnected";
      sendResponse({ error: err });
    }
  });

  port.postMessage({ action: "pickFolder" });
  return true;
});
