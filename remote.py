"""Điều khiển từ xa qua bot Telegram, chỉ nhận lệnh từ đúng một tài khoản đã ghép nối."""
import ctypes, json, os, queue, secrets, threading, time, urllib.request


class Remote:
    def __init__(self, path):
        self._path, self.inbox, self._gen, self.code = path, queue.Queue(), 0, ""
        try:
            self._cfg = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            self._cfg = {}
        if self._cfg.get("chat"):
            self._start()

    def _call(self, method, **data):
        url = f"https://api.telegram.org/bot{self._cfg['token']}/{method}"
        request = urllib.request.Request(url, json.dumps(data).encode(), {"Content-Type": "application/json"})
        with urllib.request.urlopen(request, timeout=40) as response:
            return json.load(response)["result"]

    def _save(self):
        self._path.parent.mkdir(parents=True, exist_ok=True)
        self._path.write_text(json.dumps(self._cfg), encoding="utf-8")

    def _start(self):
        self._gen += 1
        threading.Thread(target=self._run, args=(self._gen,), daemon=True).start()

    def setup(self, token):
        self._gen += 1
        self._cfg = {"token": token.strip()}
        bot = self._call("getMe")["username"]
        self.code = secrets.token_hex(4)
        self._save()
        self._start()
        return {"bot": bot, "code": self.code}

    def off(self):
        self._gen += 1
        self._cfg, self.code = {}, ""
        self._path.unlink(missing_ok=True)

    def status(self):
        return bool(self._cfg.get("chat"))

    def send(self, text, buttons=None):
        if not self._cfg.get("chat"):
            return
        extra = {}
        if buttons:
            row = [{"text": label, "callback_data": data} for label, data in buttons]
            extra["reply_markup"] = {"inline_keyboard": [row]}
        try:
            self._call("sendMessage", chat_id=self._cfg["chat"], text=text[-4000:] or "(trống)", **extra)
        except Exception as error:
            print("Telegram:", type(error).__name__)

    def _run(self, gen):
        if os.name == "nt": ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)  # không cho máy tự ngủ
        offset, skipped = None, False
        while gen == self._gen:
            try:
                if not skipped:  # bỏ lệnh cũ gửi lúc phần mềm đang tắt
                    old = self._call("getUpdates", offset=-1, timeout=0)
                    offset, skipped = (old[-1]["update_id"] + 1 if old else None), True
                for update in self._call("getUpdates", offset=offset, timeout=25):
                    offset = update["update_id"] + 1
                    if gen == self._gen:
                        self._handle(update)
            except Exception as error:
                print("Telegram:", type(error).__name__)
                time.sleep(5)
        if os.name == "nt": ctypes.windll.kernel32.SetThreadExecutionState(0x80000000)

    def _handle(self, update):
        button = update.get("callback_query")
        message = button["message"] if button else update.get("message")
        if not message or message["chat"]["type"] != "private":
            return
        sender = (button or message)["from"]["id"]
        text = (button.get("data") if button else message.get("text")) or ""
        if button:
            self._call("answerCallbackQuery", callback_query_id=button["id"])
        if not self._cfg.get("chat"):
            if self.code and text.strip() == f"/pair {self.code}":
                self._cfg["chat"], self.code = sender, ""
                self._save()
                self.send("Đã ghép nối. Gõ /help để xem lệnh.")
        elif sender == self._cfg["chat"] and text:
            self.inbox.put(text)
