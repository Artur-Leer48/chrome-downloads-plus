"""
Native messaging host for Downloads Plus.

Opens a Windows folder dialog rooted at the system Downloads directory
and returns the chosen path relative to that directory.

Protocol: each message is a 4-byte little-endian length followed by UTF-8 JSON.
"""

import sys
import json
import struct
import os

try:
    import tkinter as tk
    from tkinter import filedialog
except ImportError:
    _err = json.dumps({"error": "tkinter is not available."}).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("<I", len(_err)))
    sys.stdout.buffer.write(_err)
    sys.stdout.buffer.flush()
    sys.exit(1)


def read_message():
    raw_length = sys.stdin.buffer.read(4)
    if not raw_length or len(raw_length) < 4:
        return None
    length = struct.unpack("<I", raw_length)[0]
    return json.loads(sys.stdin.buffer.read(length).decode("utf-8"))


def send_message(payload: dict):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("<I", len(data)))
    sys.stdout.buffer.write(data)
    sys.stdout.buffer.flush()


def get_downloads_dir() -> str:
    """Returns the real Downloads folder path, even if the user moved it."""
    try:
        import winreg
        key = winreg.OpenKey(
            winreg.HKEY_CURRENT_USER,
            r"Software\Microsoft\Windows\CurrentVersion\Explorer\Shell Folders",
        )
        value, _ = winreg.QueryValueEx(key, "{374DE290-123F-4565-9164-39C4925E467B}")
        winreg.CloseKey(key)
        if os.path.isdir(value):
            return value
    except Exception:
        pass
    return os.path.join(os.path.expanduser("~"), "Downloads")


def open_folder_dialog(downloads_dir: str):
    """
    Opens a folder dialog rooted at downloads_dir.
    Returns (relative_path, None) on success or (None, chosen_abs_path) when
    the user picks a folder outside Downloads.
    """
    root = tk.Tk()
    root.withdraw()
    root.wm_attributes("-topmost", True)

    chosen = filedialog.askdirectory(
        title=f"Select a subfolder inside: {downloads_dir}",
        initialdir=downloads_dir,
        mustexist=True,
    )
    root.destroy()

    if not chosen:
        return None, None

    chosen_norm    = os.path.normpath(chosen)
    downloads_norm = os.path.normpath(downloads_dir)

    try:
        rel = os.path.relpath(chosen_norm, downloads_norm)
    except ValueError:
        rel = None

    if rel is None or rel.startswith(".."):
        return None, chosen_norm

    return rel, None


def main():
    msg = read_message()
    if msg is None:
        send_message({"error": "No message received"})
        return

    if msg.get("action") != "pickFolder":
        send_message({"error": f"Unknown action: {msg.get('action')}"})
        return

    downloads_dir          = get_downloads_dir()
    rel_path, outside_path = open_folder_dialog(downloads_dir)

    if outside_path:
        send_message({
            "error": (
                f"The selected folder is outside the Downloads directory.\n"
                f"Please pick a subfolder of:\n{downloads_dir}"
            ),
            "outsideDownloads": True,
        })
        return

    if rel_path is None:
        send_message({"cancelled": True})
        return

    send_message({
        "relativePath": rel_path.replace("\\", "/"),
        "fullPath":     os.path.join(downloads_dir, rel_path),
        "downloadsDir": downloads_dir,
    })


if __name__ == "__main__":
    main()
