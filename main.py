import base64, ctypes, difflib, json, os, queue, re, subprocess, sys, threading, time, uuid, winsound
from pathlib import Path
import webview
from webview.dom import DOMEventHandler
from winpty import PtyProcess
from browser import Browser
from agentdesk_paths import data_dir
from remote import Remote
from sync import sync as sync_project

BASE = Path(__file__).resolve().parent
DATA = data_dir(os.environ.get("APPDATA", str(Path.home())), "AgentDesk")
CFG = DATA / "terminals.json"
LOCK, SAVE_LOCK = threading.Lock(), threading.Lock()
if sys.stderr is None:
    sys.stdout = sys.stderr = open(BASE / "error.log", "w", encoding="utf-8")
ENV = dict(os.environ, TERM="xterm-256color", COLORTERM="truecolor")

SKIP = {".git", "node_modules", ".next", "dist", "build", "__pycache__", ".venv", "venv", ".agentdesk-images", "target"}
TOAST = r"""
[Windows.Data.Xml.Dom.XmlDocument,Windows.Data.Xml.Dom.XmlDocument,ContentType=WindowsRuntime] | Out-Null
[Windows.UI.Notifications.ToastNotificationManager,Windows.UI.Notifications,ContentType=WindowsRuntime] | Out-Null
$x = New-Object Windows.Data.Xml.Dom.XmlDocument
$x.LoadXml('<toast><visual><binding template=''ToastGeneric''><text/><text/></binding></visual><audio silent=''true''/></toast>')
$t = $x.GetElementsByTagName('text')
[void]$t.Item(0).AppendChild($x.CreateTextNode($env:AD_TITLE))
[void]$t.Item(1).AppendChild($x.CreateTextNode($env:AD_BODY))
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe').Show((New-Object Windows.UI.Notifications.ToastNotification $x))
"""

class Api:
    def notify(self, title, body):
        winsound.PlaySound("SystemNotification", winsound.SND_ALIAS | winsound.SND_ASYNC)
        subprocess.Popen(["powershell", "-NoProfile", "-Command", TOAST], creationflags=subprocess.CREATE_NO_WINDOW,
                         env=dict(os.environ, AD_TITLE=title, AD_BODY=body))

    @staticmethod
    def _git_exclude(root, pattern):
        try:
            git_dir = Path(root) / ".git"
            if git_dir.is_file():
                m = re.match(r"^gitdir:\s*(.+)$", git_dir.read_text(encoding="utf-8", errors="replace").strip())
                if not m:
                    return
                git_dir = (Path(root) / m.group(1).strip()).resolve()
            if not git_dir.is_dir():
                return
            exclude = git_dir / "info" / "exclude"
            exclude.parent.mkdir(parents=True, exist_ok=True)
            existing = exclude.read_text(encoding="utf-8", errors="replace").splitlines() if exclude.exists() else []
            if pattern not in [line.strip() for line in existing]:
                with exclude.open("a", encoding="utf-8") as f:
                    if existing and existing[-1] != "":
                        f.write("\n")
                    f.write(pattern + "\n")
        except OSError:
            pass

    def save_image(self, data, ext, root):
        inside = bool(root) and os.path.isdir(root)
        folder = data_dir(root, ".agentdesk-images") if inside else DATA / "images"
        folder.mkdir(parents=True, exist_ok=True)
        if inside:
            (folder / ".gitignore").write_text("*")
            self._git_exclude(root, ".agentdesk-images/")
        path = folder / f"anh-{time.strftime('%H%M%S')}-{uuid.uuid4().hex[:4]}.{re.sub(r'[^a-z]', '', ext) or 'png'}"
        path.write_bytes(base64.b64decode(data))
        return str(path)

    def outbox(self, root):
        box = data_dir(root, ".agentdesk")
        (box / "giao-viec").mkdir(parents=True, exist_ok=True)
        (box / ".gitignore").write_text("*")
        self._git_exclude(root, ".agentdesk/")
        return str(box / "giao-viec")

    def tasks(self, root):
        found = []
        for file in sorted((data_dir(root, ".agentdesk") / "giao-viec").glob("*.md")):
            try:
                changed = file.stat().st_mtime
                if changed < self._since or time.time() - changed < 3:
                    continue
                lines = file.read_text(encoding="utf-8-sig", errors="replace").strip().splitlines()
            except OSError:
                continue
            if lines:
                first = lines[0].strip()
                found.append([str(file), first[1:].strip() if first.startswith("@") else ""])
        return found

    def take(self, path):
        source = Path(path)
        sent = source.parent.parent / "da-gui"
        sent.mkdir(exist_ok=True)
        target = sent / f"{time.strftime('%Y%m%d-%H%M%S')}-{uuid.uuid4().hex[:4]}.md"
        source.replace(target)
        return str(target)

    def preview(self, path):
        kind = Path(path).suffix[1:].lower().replace("jpg", "jpeg")
        try:
            if kind not in {"png", "jpeg", "gif", "webp", "bmp"} or os.path.getsize(path) > 8_000_000:
                return ""
            return f"data:image/{kind};base64," + base64.b64encode(Path(path).read_bytes()).decode()
        except OSError:
            return ""

    def web_layout(self, tab, rect, url):
        self._browser.layout(tab, rect, url)

    def web_go(self, tab, action, value=""):
        return self._browser.go(tab, action, value)

    def web_capture(self, tab):
        return self._browser.capture(tab)

    def web_script(self, tab, code):
        return self._browser.script(tab, code)

    def remote_setup(self, token):
        return self._remote.setup(token)

    def remote_off(self):
        self._remote.off()

    def remote_status(self):
        return self._remote.status()

    def remote_send(self, text, buttons=None):
        self._remote.send(text, buttons)

    def remote_poll(self):
        try:
            return self._remote.inbox.get(timeout=5)
        except queue.Empty:
            return ""

    def cloud_sync(self, root):
        try:
            return sync_project(root)
        except Exception as error:
            return "Đồng bộ lỗi: " + str(error)

    def pick(self):
        found = self._window.create_file_dialog(webview.FileDialog.OPEN, allow_multiple=True)
        return [[p, False] for p in found or []]

    def pick_folder(self, current=""):
        cleaned = (current or "").strip().strip('"').strip("'")
        start = str(Path(cleaned)) if cleaned and os.path.isdir(cleaned) else str(Path.home())
        dialog_type = getattr(webview.FileDialog, "FOLDER", getattr(webview, "FOLDER_DIALOG", 20))
        found = self._window.create_file_dialog(dialog_type, directory=start)
        return found[0] if found else ""

    def read_clipboard(self):
        user32, kernel32 = ctypes.windll.user32, ctypes.windll.kernel32
        user32.OpenClipboard.argtypes = [ctypes.c_void_p]
        user32.OpenClipboard.restype = ctypes.c_bool
        user32.GetClipboardData.argtypes = [ctypes.c_uint]
        user32.GetClipboardData.restype = ctypes.c_void_p
        user32.CloseClipboard.argtypes = []
        user32.CloseClipboard.restype = ctypes.c_bool
        kernel32.GlobalLock.argtypes = [ctypes.c_void_p]
        kernel32.GlobalLock.restype = ctypes.c_void_p
        kernel32.GlobalUnlock.argtypes = [ctypes.c_void_p]
        kernel32.GlobalUnlock.restype = ctypes.c_bool
        if not user32.OpenClipboard(None):
            return ""
        try:
            handle = user32.GetClipboardData(13)
            if not handle:
                return ""
            ptr = kernel32.GlobalLock(handle)
            if not ptr:
                return ""
            try:
                return ctypes.wstring_at(ptr)
            finally:
                kernel32.GlobalUnlock(handle)
        finally:
            user32.CloseClipboard()

    def list_dir(self, path):
        folder = Path(path) if path and os.path.isdir(path) else Path.home()
        try:
            items = sorted(os.scandir(folder), key=lambda e: (not e.is_dir(), e.name.lower()))
        except OSError:
            items = []
        return {"path": str(folder), "parent": str(folder.parent),
                "entries": [[e.name, e.path, e.is_dir()] for e in items[:500]]}

    def recent(self, root):
        found, seen = [], 0
        for base, dirs, files in os.walk(root):
            dirs[:] = [d for d in dirs if d not in SKIP]
            for name in files:
                path = os.path.join(base, name)
                try:
                    changed = os.path.getmtime(path)
                except OSError:
                    continue
                if changed > self._since:
                    found.append((changed, path))
            seen += len(files)
            if seen > 20000:
                break
        return [p for _, p in sorted(found, reverse=True)[:8]]

    def mtime(self, path):
        try:
            return str(os.stat(path).st_mtime_ns)
        except OSError:
            return ""

    def read_file(self, path):
        try:
            if os.path.getsize(path) > 2_000_000:
                return {"error": "Tệp lớn hơn 2 MB"}
            stamp, data = self.mtime(path), Path(path).read_bytes()
            if b"\0" in data:
                return {"error": "Đây không phải tệp văn bản"}
            text = data.decode("utf-8")
            self._orig.setdefault(path, text)
            return {"text": text, "mtime": stamp, "crlf": b"\r\n" in data}
        except (OSError, UnicodeDecodeError) as error:
            return {"error": "Không đọc được: " + str(error)}

    def write_file(self, path, text, stamp, crlf):
        try:
            if stamp and self.mtime(path) != stamp:
                return "conflict"
            if crlf:
                text = text.replace("\n", "\r\n")
            Path(path).write_bytes(text.encode("utf-8"))
            return self.mtime(path)
        except OSError as error:
            return "error: " + str(error)

    def file_diff(self, root, path):
        def count_lines(text):
            added = sum(1 for ln in text.splitlines() if ln.startswith("+") and not ln.startswith("+++"))
            removed = sum(1 for ln in text.splitlines() if ln.startswith("-") and not ln.startswith("---"))
            return added, removed

        def synth_added(fpath):
            if not os.path.isfile(fpath) or os.path.getsize(fpath) > 2_000_000:
                return {"diff": "", "added": 0, "removed": 0, "status": "error"}
            raw = Path(fpath).read_bytes()
            if b"\0" in raw:
                return {"diff": "", "added": 0, "removed": 0, "status": "error"}
            lines = raw.decode("utf-8", errors="replace").splitlines()
            name = Path(fpath).name
            body = [f"--- /dev/null", f"+++ b/{name}", f"@@ -0,0 +1,{len(lines)} @@"] + [f"+{ln}" for ln in lines]
            diff_text = "\n".join(body) + ("\n" if lines else "")
            return {"diff": diff_text, "added": len(lines), "removed": 0, "status": "added"}

        def run_git(cwd, *args):
            return subprocess.run(
                ["git", "-C", cwd, *args],
                capture_output=True, text=True, encoding="utf-8", errors="replace",
                timeout=5, creationflags=subprocess.CREATE_NO_WINDOW
            )

        try:
            if not path:
                return {"diff": "", "added": 0, "removed": 0, "status": "clean"}
            cwd = root if root and os.path.isdir(root) else str(Path(path).parent)
            in_git = False
            try:
                res = run_git(cwd, "diff", "--no-color", "-U3", "HEAD", "--", path)
                if res.returncode == 0:
                    in_git = True
                    diff_text = res.stdout or ""
                    if diff_text.strip():
                        added, removed = count_lines(diff_text)
                        return {"diff": diff_text, "added": added, "removed": removed, "status": "modified"}
                    st = run_git(cwd, "status", "--porcelain", "--", path)
                    if st.returncode == 0 and any(ln.startswith("??") for ln in (st.stdout or "").splitlines()):
                        return synth_added(path)
                    return {"diff": "", "added": 0, "removed": 0, "status": "clean"}
                chk = run_git(cwd, "rev-parse", "--is-inside-work-tree")
                if chk.returncode == 0 and (chk.stdout or "").strip() == "true":
                    in_git = True
                    res2 = run_git(cwd, "diff", "--no-color", "-U3", "--", path)
                    if res2.returncode == 0 and (res2.stdout or "").strip():
                        diff_text = res2.stdout
                        added, removed = count_lines(diff_text)
                        return {"diff": diff_text, "added": added, "removed": removed, "status": "modified"}
                    st = run_git(cwd, "status", "--porcelain", "--", path)
                    if st.returncode == 0 and any(ln[:2] in {"??", "A ", "AM"} for ln in (st.stdout or "").splitlines()):
                        return synth_added(path)
                    return {"diff": "", "added": 0, "removed": 0, "status": "clean"}
            except (OSError, subprocess.SubprocessError):
                in_git = False

            if not in_git and path in self._orig and os.path.isfile(path) and os.path.getsize(path) <= 2_000_000:
                raw = Path(path).read_bytes()
                if b"\0" not in raw:
                    cur = raw.decode("utf-8", errors="replace")
                    name = Path(path).name
                    diff_text = "".join(difflib.unified_diff(
                        self._orig[path].splitlines(keepends=True),
                        cur.splitlines(keepends=True),
                        fromfile=f"a/{name}", tofile=f"b/{name}", n=3
                    ))
                    if diff_text.strip():
                        added, removed = count_lines(diff_text)
                        return {"diff": diff_text, "added": added, "removed": removed, "status": "modified"}
            return {"diff": "", "added": 0, "removed": 0, "status": "nogit"}
        except Exception as error:
            return {"diff": "", "added": 0, "removed": 0, "status": "error", "error": str(error)}

    def __init__(self):
        self._since, self._window = time.time(), None
        self._browser = Browser(DATA / "browser")
        self._remote = Remote(DATA / "telegram.json")
        self._terms, self._out, self._orig = {}, queue.Queue(), {}

    def load(self):
        old = BASE / "terminals.json"
        if not CFG.exists() and old.exists():
            DATA.mkdir(parents=True, exist_ok=True)
            CFG.write_bytes(old.read_bytes())
        try:
            return json.loads(CFG.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return None

    def save(self, cfg):
        with SAVE_LOCK:
            DATA.mkdir(parents=True, exist_ok=True)
            tmp = DATA / "terminals.tmp"
            tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
            os.replace(tmp, CFG)

    def start(self, tid, cwd, commands, rows, cols, gen):
        with LOCK:
            self._start(tid, cwd, commands, rows, cols, gen)

    def _start(self, tid, cwd, commands, rows, cols, gen):
        self.stop(tid)
        cwd = cwd.strip().strip('"')
        if not os.path.isdir(cwd):
            cwd = str(Path.home())
        p = PtyProcess.spawn("cmd.exe", cwd=cwd, env=ENV, dimensions=(rows, cols))
        self._terms[tid] = p
        threading.Thread(target=self._read, args=(tid, p, gen), daemon=True).start()
        lines = [line for line in commands.splitlines() if line.strip()]
        if lines:
            p.write("\r".join(lines) + "\r")

    def _read(self, tid, p, gen):
        try:
            while True:
                self._out.put((tid, gen, p.read(4096)))
        except (EOFError, OSError):
            if self._terms.get(tid) is p:
                self._out.put((tid, gen, "\r\n[Terminal đã đóng. Bấm ↻ để mở lại]\r\n"))

    def write(self, tid, data):
        p = self._terms.get(tid)
        if p and p.isalive():
            p.write(data)

    def resize(self, tid, rows, cols):
        p = self._terms.get(tid)
        if p and p.isalive():
            p.setwinsize(rows, cols)

    def stop(self, tid):
        p = self._terms.pop(tid, None)
        if p and p.isalive():
            subprocess.Popen(["taskkill", "/F", "/T", "/PID", str(p.pid)],
                           creationflags=subprocess.CREATE_NO_WINDOW)

    def poll(self):
        try:
            items = [self._out.get(timeout=0.5)]
        except queue.Empty:
            return []
        while not self._out.empty():
            items.append(self._out.get())
        return items

if __name__ == "__main__":
    try:
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("AgentDesk.App")
    except Exception:
        pass
    api = Api()
    api._window = webview.create_window("AgentDesk", str(BASE / "ui" / "index.html"), js_api=api,
                          width=1360, height=880, background_color="#faf9f5")

    api._browser.window = api._window

    def bind(window):
        def on_drop(event):
            paths = [f.get("pywebviewFullPath") for f in event["dataTransfer"]["files"]]
            found = [[p, os.path.isdir(p)] for p in paths if p]
            if found:
                window.evaluate_js(f"dropped({json.dumps(found)})")
        window.dom.document.events.drop += DOMEventHandler(on_drop, True, False)

    icon_path = BASE / "ui" / "icon.ico"
    webview.start(bind, api._window, icon=str(icon_path) if icon_path.exists() else None)
    for tid in list(api._terms):
        api.stop(tid)
