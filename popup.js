const STORAGE_KEY_FOLDER  = "selectedFolder";
const STORAGE_KEY_FOLDERS = "customFolders";
const STORAGE_KEY_THEME   = "theme";

const folderSelect = document.getElementById("folderSelect");
const statusPill   = document.getElementById("statusPill");
const statusText   = document.getElementById("statusText");
const folderList   = document.getElementById("folderList");
const pickBtn      = document.getElementById("pickBtn");
const pickError    = document.getElementById("pickError");
const themeToggle  = document.getElementById("themeToggle");

// --- Theme -------------------------------------------------------------------

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme === "dark" ? "dark" : "";
}

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
  chrome.storage.sync.set({ [STORAGE_KEY_THEME]: next });
});

// --- Status pill -------------------------------------------------------------

function updateStatus(relativePath) {
  if (relativePath) {
    statusPill.className    = "status-pill status-active";
    statusText.textContent  = `→ Downloads/${relativePath}`;
  } else {
    statusPill.className    = "status-pill status-default";
    statusText.textContent  = "Default folder active";
  }
}

// --- Dropdown ----------------------------------------------------------------

function rebuildSelect(folders, selected) {
  while (folderSelect.options.length > 1) folderSelect.remove(1);

  folders.forEach(({ relativePath, label }) => {
    const opt = document.createElement("option");
    opt.value       = relativePath;
    opt.textContent = label;
    folderSelect.appendChild(opt);
  });

  folderSelect.value = folders.some((f) => f.relativePath === selected) ? selected : "";
  updateStatus(folderSelect.value);
}

// --- Folder list -------------------------------------------------------------

function renderFolderList(folders) {
  folderList.innerHTML = "";

  if (folders.length === 0) {
    const empty = document.createElement("div");
    empty.className    = "folder-list-empty";
    empty.textContent  = "No folders added yet";
    folderList.appendChild(empty);
    return;
  }

  folders.forEach(({ relativePath, label, fullPath }) => {
    const row = document.createElement("div");
    row.className = "folder-row";

    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("fill", "none");
    icon.setAttribute("stroke", "currentColor");
    icon.setAttribute("stroke-width", "2");
    icon.setAttribute("stroke-linecap", "round");
    icon.setAttribute("stroke-linejoin", "round");
    icon.classList.add("folder-row-icon");
    icon.innerHTML = '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>';

    const nameEl = document.createElement("span");
    nameEl.className   = "folder-row-name";
    nameEl.textContent = label;

    const pathEl = document.createElement("span");
    pathEl.className   = "folder-row-path";
    pathEl.textContent = fullPath || relativePath;
    pathEl.title       = fullPath || relativePath;

    const delBtn = document.createElement("button");
    delBtn.className = "folder-row-delete";
    delBtn.title     = `Remove "${label}"`;
    delBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
    delBtn.addEventListener("click", () => deleteFolder(relativePath));

    row.append(icon, nameEl, pathEl, delBtn);
    folderList.appendChild(row);
  });
}

// --- Folder picker -----------------------------------------------------------

const PICK_BTN_HTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>Select folder…`;

pickBtn.addEventListener("click", () => {
  pickError.hidden = true;
  pickBtn.classList.add("loading");
  pickBtn.textContent = "Waiting for dialog…";

  chrome.runtime.sendMessage({ action: "pickFolder" }, (response) => {
    pickBtn.classList.remove("loading");
    pickBtn.innerHTML = PICK_BTN_HTML;

    if (chrome.runtime.lastError) {
      showError("Native host not connected. Run install_host.bat and reload the extension.");
      return;
    }
    if (!response)              { showError("No response from native host."); return; }
    if (response.error)         { showError(response.error); return; }
    if (response.cancelled)     { return; }
    if (!response.relativePath) { showError("No valid subfolder selected."); return; }

    const { relativePath, fullPath } = response;
    const label = relativePath.replace(/\\/g, "/").split("/").filter(Boolean).pop() || relativePath;

    chrome.storage.sync.get([STORAGE_KEY_FOLDERS, STORAGE_KEY_FOLDER], (result) => {
      const folders  = result[STORAGE_KEY_FOLDERS] || [];
      const selected = result[STORAGE_KEY_FOLDER]  || "";

      if (folders.some((f) => f.relativePath === relativePath)) {
        showError("This folder is already saved.");
        return;
      }

      const updated = [...folders, { relativePath, label, fullPath: fullPath || "" }];
      chrome.storage.sync.set({ [STORAGE_KEY_FOLDERS]: updated }, () => {
        rebuildSelect(updated, selected);
        renderFolderList(updated);
      });
    });
  });
});

// --- Delete folder -----------------------------------------------------------

function deleteFolder(relativePath) {
  chrome.storage.sync.get([STORAGE_KEY_FOLDERS, STORAGE_KEY_FOLDER], (result) => {
    const folders  = (result[STORAGE_KEY_FOLDERS] || []).filter((f) => f.relativePath !== relativePath);
    let   selected = result[STORAGE_KEY_FOLDER] || "";
    if (selected === relativePath) selected = "";

    chrome.storage.sync.set({ [STORAGE_KEY_FOLDERS]: folders, [STORAGE_KEY_FOLDER]: selected }, () => {
      rebuildSelect(folders, selected);
      renderFolderList(folders);
    });
  });
}

// --- Dropdown change ---------------------------------------------------------

folderSelect.addEventListener("change", () => {
  const val = folderSelect.value;
  chrome.storage.sync.set({ [STORAGE_KEY_FOLDER]: val }, () => updateStatus(val));
});

// --- Error display -----------------------------------------------------------

function showError(msg) {
  pickError.textContent = msg;
  pickError.hidden      = false;
}

// --- Init --------------------------------------------------------------------

chrome.storage.sync.get([STORAGE_KEY_FOLDER, STORAGE_KEY_FOLDERS, STORAGE_KEY_THEME], (result) => {
  applyTheme(result[STORAGE_KEY_THEME] || "light");
  rebuildSelect(result[STORAGE_KEY_FOLDERS] || [], result[STORAGE_KEY_FOLDER] || "");
  renderFolderList(result[STORAGE_KEY_FOLDERS] || []);
});
