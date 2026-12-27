# Agent Desk

Quản lý nhiều terminal và CLI (Claude Code, Codex, Antigravity) trong một cửa sổ, chạy trên Windows.

- Chạy: nhấp đúp `run.bat` (cần Python 3.11 hoặc 3.12).
- Đóng gói: chạy `build.bat`, file exe nằm ở `dist/AgentDesk/`.

## Cấu trúc

- `main.py`: terminal, lưu cấu hình, tệp, thông báo.
- `browser.py`: trình duyệt nhúng (WebView2).
- `remote.py`: điều khiển từ xa qua bot Telegram.
- `ui/index.html`, `ui/style.css`, `ui/app.js`: giao diện.
- `ui/vendor/`: thư viện xterm.js (MIT), không cần sửa.

Cấu hình tab và terminal lưu ở `%APPDATA%\AgentDeck`.
