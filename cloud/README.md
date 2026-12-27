# Chạy trên cloud

## 1. Tạo VPS (một lần)
Đăng ký Oracle Cloud Always Free, tạo máy Ubuntu, shape VM.Standard.A1.Flex (tối đa 2 OCPU, 12 GB), tải khóa SSH về.
Hay gặp lỗi hết chỗ (out of capacity), và máy để không lâu có thể bị thu hồi.

## 2. Trên máy tính
Thêm vào `C:\Users\<tên>\.ssh\config`:

    Host cloud-agentdesk
      HostName <IP của VPS>
      User ubuntu
      IdentityFile ~/.ssh/<tên file khóa>

Mở cmd trong thư mục AgentDesk:

    ssh cloud-agentdesk mkdir -p AgentDesk
    scp -r cloud remote.py agentdesk_paths.py cloud-agentdesk:AgentDesk/

## 3. Trên VPS (`ssh cloud-agentdesk`)

    bash AgentDesk/cloud/setup.sh
    source ~/.bashrc
    codex login --device-auth
    agy

## 4. Đẩy code lên
Trong thư mục dự án trên máy tính (dự án đã dùng git):

    git remote add cloud cloud-agentdesk:projects/EduDocs

Mở AgentDesk, vào tab dự án, bấm **☁ Đồng bộ**.
Tệp `.env` và `node_modules` không được đẩy lên: chép `.env` bằng `scp` và cài lại thư viện trên VPS.

## 5. Bật trên VPS
Tạo một bot Telegram **mới** (không dùng chung bot với máy tính).

    cd ~/AgentDesk/cloud
    python3 server.py        # lần đầu tạo config.json
    nano config.json         # sửa "project": "~/projects/EduDocs"
    tmux new -s bot "python3 server.py"

Dán token, gửi `/pair ...` cho bot, rồi nhấn Ctrl+B, D để thoát mà bot vẫn chạy.
Sau khi VPS khởi động lại, chạy lại dòng `tmux new`.

## Hằng ngày
Trước khi ra ngoài: bấm ☁ Đồng bộ. Khi về: đợi agent chạy xong rồi bấm ☁ Đồng bộ.
