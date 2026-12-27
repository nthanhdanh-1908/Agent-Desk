"""AgentDesk không giao diện cho VPS Linux: CLI chạy trong tmux, điều khiển qua Telegram."""
import json, queue, re, subprocess, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from remote import Remote
from agentdesk_paths import data_dir

CONFIG = HERE / "config.json"
if not CONFIG.exists():
    CONFIG.write_text(json.dumps({
        "project": "~/projects/TenDuAn", "windows": {"Codex": "codex", "Antigravity": "agy", "Live": ""},
        "planner": "Codex", "auto": False,
        "rule": "Bạn là người lên kế hoạch, không tự viết mã. Các phòng nhận việc: {agents}. Mỗi nhiệm vụ tạo một tệp .md trong {outbox}, dòng đầu ghi @tên, sau đó mô tả việc.",
        "reply": "Đọc tệp {file} và thực hiện đúng nhiệm vụ trong đó."}, ensure_ascii=False, indent=2), encoding="utf-8")
    sys.exit(f"Đã tạo {CONFIG}. Sửa đường dẫn 'project' rồi chạy lại.")
cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
project = Path(cfg["project"]).expanduser()
outbox = data_dir(project, ".agentdesk") / "giao-viec"
remote = Remote(HERE / "telegram.json")
armed, waiting, counter = {}, {}, [0, 0]  # counter: mã thẻ duyệt, số lần tự giao
HELP = "/ds\n/plan Nội dung\n@Tên nội dung\n/xem Tên\n/phim Tên enter|esc|len|xuong|tab|ctrlc|y|n|0-9\n/reset Tên\n/auto | /duyet"
KEYS = {"enter": "Enter", "esc": "Escape", "len": "Up", "xuong": "Down", "tab": "Tab", "ctrlc": "C-c"}


def tmux(*args, data=None):
    return subprocess.run(["tmux", *args], input=data, capture_output=True, text=True)


def session(name):
    return "agentdesk-" + re.sub(r"\W", "_", name)


def pane(name):
    return f"={session(name)}:"


def ensure(name):
    if tmux("has-session", "-t", "=" + session(name)).returncode:
        tmux("new-session", "-d", "-s", session(name), "-c", str(project), "-x", "120", "-y", "40")
        if cfg["windows"][name]:
            tmux("send-keys", "-t", pane(name), cfg["windows"][name], "Enter")


def screen(name):
    return tmux("capture-pane", "-p", "-t", pane(name)).stdout.rstrip()[-3000:]


def watch(name):
    armed[name] = [screen(name), time.time()]


def send(name, text):
    ensure(name)
    tmux("load-buffer", "-b", "agentdesk", "-", data=text)
    tmux("paste-buffer", "-p", "-d", "-b", "agentdesk", "-t", pane(name))
    time.sleep(0.5)
    tmux("send-keys", "-t", pane(name), "Enter")
    watch(name)


def target(path):
    first = path.read_text(encoding="utf-8-sig", errors="replace").strip().split("\n")[0]
    wanted = first.lstrip("@").strip().lower() if first.startswith("@") else ""
    return next((n for n, c in cfg["windows"].items() if c and n.lower() == wanted), None)


def dispatch(path):
    name = target(path)
    sent = outbox.parent / "da-gui"
    sent.mkdir(exist_ok=True)
    moved = path.replace(sent / f"{time.time_ns()}.md")
    if not name:
        return remote.send("Không giao được: dòng đầu phải là @tên phòng ban.")
    send(name, cfg["reply"].replace("{file}", f'"{moved}"').replace("{from}", cfg["planner"]).replace("{outbox}", f'"{outbox}"'))
    remote.send("Đã giao việc cho " + name)


def handoffs():
    for path in sorted(outbox.glob("*.md")):
        if time.time() - path.stat().st_mtime < 3 or path in waiting.values():
            continue
        if not cfg["auto"]:
            counter[0] += 1
            waiting[str(counter[0])] = path
            remote.send("Chờ duyệt:\n\n" + path.read_text(encoding="utf-8", errors="replace")[:3000],
                        [["✅ Duyệt", f"/ok {counter[0]}"], ["❌ Bỏ", f"/no {counter[0]}"]])
        elif target(path) not in armed and counter[1] < 20:
            counter[1] += 1
            dispatch(path)


def handle(text):
    cmd, arg = re.match(r"^(/\w+|@)?\s*([\s\S]*)$", text.strip()).groups()
    flat = re.sub(r"\s", " ", arg + " ").lower()
    name = next((n for n in sorted(cfg["windows"], key=len, reverse=True) if flat.startswith(n.lower() + " ")), None)
    rest = arg[len(name):].strip() if name else ""
    if cmd == "/ds":
        return remote.send("\n".join(n + (" ⏳" if n in armed else " ✅") for n in cfg["windows"]))
    if cmd in ("/auto", "/duyet"):
        cfg["auto"] = cmd == "/auto"
        return remote.send("Chế độ: " + ("tự gửi" if cfg["auto"] else "chờ duyệt"))
    if cmd in ("/ok", "/no"):
        path = waiting.pop(arg, None)
        if not path or not path.exists():
            return remote.send("Việc này không còn chờ.")
        return dispatch(path) if cmd == "/ok" else path.unlink()
    if cmd == "/plan" and arg:
        outbox.mkdir(parents=True, exist_ok=True)
        (outbox.parent / ".gitignore").write_text("*")
        exclude = project / ".git" / "info" / "exclude"
        if (project / ".git").is_dir():
            exclude.parent.mkdir(parents=True, exist_ok=True)
            lines = exclude.read_text(encoding="utf-8", errors="replace").splitlines() if exclude.exists() else []
            if ".agentdesk/" not in [ln.strip() for ln in lines]:
                with exclude.open("a", encoding="utf-8") as f:
                    f.write(("\n" if lines and lines[-1] != "" else "") + ".agentdesk/\n")
        counter[1] = 0
        agents = ", ".join("@" + n for n, c in cfg["windows"].items() if c and n != cfg["planner"])
        send(cfg["planner"], cfg["rule"].replace("{agents}", agents).replace("{outbox}", f'"{outbox}"') + "\n\nCông việc: " + arg)
        return remote.send("Đã giao lên kế hoạch.")
    if not name or cmd not in ("@", "/xem", "/phim", "/reset"):
        return remote.send(HELP)
    if cmd == "/reset":
        tmux("kill-session", "-t", "=" + session(name))
        armed.pop(name, None)
    ensure(name)
    if cmd == "@" and rest and cfg["windows"][name]:
        send(name, rest)
    elif cmd == "/phim" and (rest in KEYS or re.fullmatch("[0-9yn]", rest)):
        tmux("send-keys", "-t", pane(name), KEYS.get(rest, rest))
        watch(name)
    elif cmd == "/xem":
        return remote.send(screen(name))
    elif cmd != "/reset":
        return remote.send(HELP)
    remote.send("Đã gửi cho " + name)


if not remote.status():
    link = remote.setup(input("Token của bot Telegram riêng cho VPS: "))
    print(f"Gửi cho @{link['bot']}: /pair {link['code']}")
for window in cfg["windows"]:
    ensure(window)
while True:
    try:
        try:
            handle(remote.inbox.get(timeout=2))
        except queue.Empty:
            pass
        handoffs()
        for name, state in list(armed.items()):
            now = screen(name)
            if now != state[0]:
                armed[name] = [now, time.time()]
            elif time.time() - state[1] > 10:
                del armed[name]
                remote.send(f"{name} đã xong hoặc đang chờ bạn:\n\n{now}")
    except Exception as error:
        print("Lỗi:", error)
        time.sleep(5)
