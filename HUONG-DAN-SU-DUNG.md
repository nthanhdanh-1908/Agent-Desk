# Hướng Dẫn Sử Dụng Phần Mềm Agent Desk

Tài liệu này hướng dẫn chi tiết toàn bộ bố cục giao diện, chức năng của từng thành phần, từng nút bấm, phím tắt và quy trình vận hành thực tế của **Agent Desk**.

---

## Mục Lục

1. [Cách mở phần mềm & Cấu trúc tổng quan](#1-cách-mở-phần-mềm--cấu-trúc-tổng-quan)
2. [Thanh trên cùng (Top Bar)](#2-thanh-trên-cùng-top-bar)
3. [Thanh công cụ dọc bên trái (Activity Rail)](#3-thanh-công-cụ-dọc-bên-trái-activity-rail)
4. [Cột danh sách Agent bên trái](#4-cột-danh-sách-agent-bên-trái)
5. [Khung Terminal (Cửa sổ làm việc của từng Agent)](#5-khung-terminal-cửa-sổ-làm-việc-của-từng-agent)
6. [Khung Chat (Composer) & Gọi nhanh `@plan`](#6-khung-chat-composer--gọi-nhanh-plan)
7. [Hộp thoại Giao việc & Điều phối (`Giao việc`)](#7-hộp-thoại-giao-việc--điều-phối-giao-việc)
8. [Khung Tệp & Xem Diff Code (Xanh / Đỏ)](#8-khung-tệp--xem-diff-code-xanh--đỏ)
9. [Khung Trình duyệt nhúng nhiều tab (WebView2)](#9-khung-trình-duyệt-nhúng-nhiều-tab-webview2)
10. [Điều khiển từ xa qua Telegram](#10-điều-khiển-từ-xa-qua-telegram)
11. [Thanh trạng thái (Status Bar) & Lưu trữ dữ liệu](#11-thanh-trạng-thái-status-bar--lưu-trữ-dữ-liệu)
12. [Tổng hợp phím tắt nhanh](#12-tổng-hợp-phím-tắt-nhanh)

---

## 1. Cách mở phần mềm & Cấu trúc tổng quan

### Cách khởi chạy
- **Cách 1 (Khuyên dùng):** Mở shortcut **`Agent Desk.lnk`** (đã gắn sẵn biểu tượng, chạy nền sạch không hiện cửa sổ CMD đen).
- **Cách 2:** Chạy file **`run.bat`** trong thư mục dự án `AgentDesk`.

### Bố cục giao diện IDE (6 vùng chính)
```text
┌────────────────────────────────────────────────────────────────────────────┐
│ [Logo Agent Desk]  [Tab Dự án 1 ✎] [+ Tab]    [Tự gửi][Giao việc][Từ xa]..│  ← 1. Thanh trên (Top Bar)
├──┬───────────────┬─────────────────────────────────────┬───────────────────┤
│R │ AGENTS (N)    │                                     │ [Tab web / Tệp]   │
│a │ [+ Terminal]  │   Khu vực các khung Terminal        │                   │  ← 5. Khung phải
│i │ [✓] Agent 1   │   (kéo-thả đổi vị trí, chỉnh cỡ)    │   Trình duyệt     │     (Tệp & Diff
│l │ [ ] Agent 2   │                                     │   hoặc Trình sửa  │      HOẶC Web)
│  │               ├─────────────────────────────────────┤   code + Diff     │
│  │               │ [@plan] [@Agent1] [@Agent2]         │                   │
│  │               │ [Ô nhập lệnh chat...]   [📎] [Gửi]  │                   │  ← 4. Khung Chat
├──┴───────────────┴─────────────────────────────────────┴───────────────────┤
│ 🌿 Tên tab · Thư mục dự án                [>_ N terminal · Tự gửi: Bật]    │  ← 6. Thanh trạng thái
└────────────────────────────────────────────────────────────────────────────┘
 ↑        ↑
2. Rail  3. Cột Agent trái (có thanh kéo chỉnh độ rộng)
```

---

## 2. Thanh trên cùng (Top Bar)

| Thành phần / Nút bấm | Biểu tượng | Chức năng chi tiết |
| :--- | :---: | :--- |
| **Logo & Tên `Agent Desk`** | Logo SVG | Nhận diện ứng dụng. |
| **Các Tab dự án** | Tên tab + `✎` | Chuyển nhanh giữa các dự án khác nhau. **Bấm vào tab đang mở** (có biểu tượng bút `✎`) để mở hộp thoại **Sửa Tab**: đổi tên tab, đặt **Thư mục dự án**, hoặc bấm **Xóa tab** (tự đóng toàn bộ terminal và tab trình duyệt của dự án đó). |
| **`+ Tab`** | `+` | Tạo tab dự án mới. Có tùy chọn tick **Sao chép các terminal của tab hiện tại** để nhân bản nhanh bộ agent sang dự án mới. |
| **`Tự gửi` / `Chờ duyệt`** | `⚡` / `✋` | Chuyển đổi chế độ điều phối tự động:<br>• **`⚡ Tự gửi`**: Khi có file `.md` mới trong thư mục giao việc, phần mềm tự động gửi thẳng cho agent tương ứng.<br>• **`✋ Chờ duyệt`**: Mọi nhiệm vụ tự động sẽ hiện thành thẻ xem trước ở góc dưới màn hình (và gửi nút duyệt qua Telegram nếu bật) để bạn bấm **Duyệt gửi** hoặc **Bỏ việc này**. |
| **`Giao việc`** | `🧩` | Mở hộp thoại **Điều phối & Giao việc theo phòng ban** (gồm 2 tab: *Giao riêng từng agent* và *Giao qua Plan & Rule*). |
| **`Từ xa`** | Biểu tượng Telegram | Mở hộp thoại cài đặt **Điều khiển từ xa qua Telegram**. |
| **`Web`** | `🌐` | Bật / tắt **Khung Trình duyệt nhúng** bên phải (tự ẩn khung Tệp nếu đang mở). |
| **`Tệp`** | `📄` | Bật / tắt **Khung duyệt Tệp, sửa code & xem Diff** bên phải (tự ẩn khung Web nếu đang mở). |
| **Thông báo** | `🔔` / `🔕` | Bật hoặc tắt âm thanh + thông báo Windows Toast khi agent làm xong việc hoặc có việc chờ duyệt. |

---

## 3. Thanh công cụ dọc bên trái (Activity Rail)

Thanh icon mỏng sát mép trái giúp thao tác nhanh 1 chạm:

| Nút bấm | Biểu tượng | Chức năng |
| :--- | :---: | :--- |
| **Danh sách Agent** | `>_` (Terminal) | Ẩn hoặc hiện cột danh sách Agent bên trái. Đèn xanh bên trái sáng khi đang mở. |
| **Khung Tệp** | Thư mục mở | Ẩn hoặc hiện khung duyệt Tệp & xem Diff bên phải. |
| **Trình duyệt Web** | Địa cầu `🌐` | Ẩn hoặc hiện khung Trình duyệt nhúng nhiều tab bên phải. |
| **Terminal mới** | Dấu `+` | Mở ngay hộp thoại tạo cửa sổ Terminal / Agent mới. |
| **Giao việc tự động** | Mảnh ghép `🧩` | Mở hộp thoại Giao việc & Điều phối. |
| **Điều khiển từ xa** | Telegram | Mở hộp thoại cấu hình Bot Telegram. |

---

## 4. Cột danh sách Agent bên trái

- **Tiêu đề `AGENTS (N)`:** Hiển thị tổng số terminal trong tab dự án hiện tại.
- **`Tất cả`:** Đánh dấu chọn toàn bộ terminal trong tab để gửi lệnh hàng loạt từ khung chat.
- **`Bỏ`:** Bỏ chọn tất cả terminal.
- **`+ Terminal mới`:** Tạo thêm một cửa sổ terminal / CLI agent mới.
- **Từng dòng Agent:**
  - **Ô Checkbox (`✓`):** Đánh dấu để chọn cửa sổ làm đích nhận tin nhắn từ khung chat (khung terminal tương ứng sẽ sáng viền xanh).
  - **Chấm màu:** Màu nhận diện riêng của từng agent.
  - **Bấm vào tên Agent:** Tự động cuộn màn hình tới khung terminal đó và đặt con trỏ vào để gõ ngay (nếu đang phóng to 1 cửa sổ khác thì chuyển thẳng sang phóng to cửa sổ này).
- **Thanh kéo ngăn cách (Splitter):** Kéo ranh giới giữa cột trái và khu vực terminal để chỉnh độ rộng (170px – 480px); **nhấp đúp** để đặt lại kích thước mặc định. Hỗ trợ phím `←` / `→` khi focus vào thanh kéo.

---

## 5. Khung Terminal (Cửa sổ làm việc của từng Agent)

Mỗi cửa sổ terminal có đầy đủ điều khiển trực quan:

### Thanh tiêu đề cửa sổ
- **Kéo-thả đổi vị trí:** Giữ chuột vào thanh tiêu đề (có biểu tượng tay nắm `⋮⋮`) và kéo sang vị trí khác — khung nét đứt xanh sẽ báo trước vị trí thả; bấm `Esc` để hủy kéo. Thứ tự mới được tự động lưu lại.
- **Chấm màu & Tên cửa sổ:** Hiển thị tên và màu riêng của agent.
- **Các nút chức năng trên thanh tiêu đề:**
  | Nút | Chức năng |
  | :---: | :--- |
  | **`A−`** | Giảm cỡ chữ terminal (tối thiểu 9px). |
  | **`A+`** | Tăng cỡ chữ terminal (tối đa 24px). |
  | **Phóng to** (`⤢`) | Phóng to 1 terminal chiếm toàn bộ khu vực làm việc; bấm lần nữa để thu lại lưới nhiều cửa sổ. |
  | **Nhân bản** (`⧉`) | Tạo thêm 1 cửa sổ giống hệt cửa sổ hiện tại (tự đánh số tên tránh trùng). |
  | **Mở lại** (`↻`) | Khởi động lại phiên PTY terminal và chạy lại lệnh khởi động (xóa màn hình cũ). |
  | **Cài đặt** (`⚙`) | Mở hộp thoại chỉnh sửa thông tin cửa sổ (xem chi tiết bên dưới). |
  | **Đóng** (`✕`) | Đóng và xóa cửa sổ terminal (có hộp thoại xác nhận). |

### Hộp thoại Cài đặt cửa sổ (`⚙` hoặc `+ Terminal mới`)
- **Tên cửa sổ:** Tên hiển thị và dùng cho cú pháp `@Tên`. Khi đổi tên, phần mềm **tự động cập nhật `@Tên cũ` → `@Tên mới` trong Rule** giao việc!
- **Mẫu (Preset):** Chọn nhanh `Terminal trống`, `Claude Code` (`claude`), `Codex` (`codex`), hoặc `Antigravity` (`agy`).
- **Thư mục làm việc:** Để trống sẽ tự dùng thư mục của tab dự án hiện tại.
- **Lệnh tự chạy khi mở:** Nhập lệnh chạy tự động khi mở terminal (mỗi dòng một lệnh).
- **Vai trò trong Giao việc:** Gắn trực tiếp vai trò `Không gắn`, `Lên kế hoạch (Plan)`, `Code Backend`, `Code Frontend / UI`, hoặc `Review Code / UI UX & Logic` — tự đồng bộ ngay vào bảng phân công và Rule.
- **Màu nhận diện:** Chọn màu chấm và tên tiêu đề.

### Chỉnh kích thước cửa sổ Terminal
- Kéo **mép phải** (chỉnh chiều rộng), **mép dưới** (chỉnh chiều cao), hoặc **góc dưới-phải** (chỉnh cả hai chiều) — có nhãn hiển thị kích thước `Rộng × Cao` theo thời gian thực.
- **Nhấp đúp vào mép phải:** Chuyển đổi nhanh giữa độ rộng mặc định (540px) và rộng tối đa toàn hàng.
- Hỗ trợ copy (`Ctrl+C` khi có bôi đen) và dán (`Ctrl+V`, kể cả dán ảnh chụp màn hình thành đường dẫn file).

---

## 6. Khung Chat (Composer) & Gọi nhanh `@plan`

Nằm cố định ở phía dưới khu vực Terminal, giúp gửi lệnh nhanh tới 1 hoặc nhiều agent cùng lúc:

- **Hàng Chip chọn nhanh:**
  - **Chip `🧩 @plan`:** Bấm để chèn `@plan ` vào ô chat. Khi gửi, phần mềm tự động kích hoạt luồng giao việc lên cửa sổ **Plan** (kèm chế độ tiết kiệm token *Chỉ gửi Rule 1 lần/phiên*).
  - **Chip `@TênAgent`:** Bấm để bật/tắt chọn nhanh từng agent (đồng bộ trực tiếp với checkbox ở cột trái).
- **Gợi ý `@` tự động:** Gõ `@` trong ô chat sẽ hiện danh sách gợi ý gồm `@plan` và các agent trong tab. Dùng `↑` / `↓` để chọn, `Tab` hoặc `Enter` để điền nhanh.
- **Nút Đính kèm (`📎`):** Chọn 1 hoặc nhiều tệp/ảnh từ máy để gắn vào tin nhắn.
- **Dán ảnh (`Ctrl+V`):** Dán trực tiếp ảnh từ clipboard (hỗ trợ dán nhiều ảnh cùng lúc), hiển thị thumbnail xem trước ngay phía trên ô chat; bấm vào chip ảnh để gỡ bỏ. Nếu con trỏ đang nằm trong 1 khung terminal, `Ctrl+V` ảnh sẽ dán thẳng đường dẫn ảnh vào terminal đó.
- **Kéo-thả (Drag & Drop):**
  - Thả **thư mục** vào cửa sổ → mở thư mục đó trong Khung Tệp.
  - Thả **ảnh** (`.png`, `.jpg`, `.gif`, `.webp`, `.bmp`) → đính kèm vào khung chat.
  - Thả **tệp code/văn bản** → mở tệp đó trong Khung Tệp.
- **Nút `Gửi` (`Enter`):** Gửi nội dung (và đường dẫn tệp đính kèm) tới các agent được tag `@Tên` hoặc đang được đánh dấu chọn. Bấm `Shift+Enter` để xuống dòng.

---

## 7. Hộp thoại Giao việc & Điều phối (`Giao việc`)

Bấm nút **`🧩 Giao việc`** trên Top Bar hoặc Activity Rail để mở hộp thoại gồm **2 chế độ (2 tab)** và nút **`+ Thêm agent`** ở góc trên phải:

### Tab 1: `Giao riêng từng agent` (Mặc định — Tiết kiệm tối đa token)
Dành cho trường hợp bạn muốn chia việc trực tiếp cho từng con mà **không cần gửi toàn bộ đoạn Rule dài**:
- Mỗi CLI agent trong tab dự án hiện thành **1 thẻ riêng** gồm: chấm màu, `@Tên`, nhãn vai trò (`Plan`, `Backend`, `Frontend`, `Review`), ô nhập nội dung việc riêng và nút **`Gửi`** nhỏ.
- **Gửi lẻ 1 agent:** Bấm nút **`Gửi`** trên thẻ hoặc nhấn **`Ctrl+Enter`** ngay trong ô nhập của thẻ đó.
- **Gửi hàng loạt:** Nhập việc vào nhiều thẻ rồi bấm **`Gửi các ô đã nhập`** ở góc dưới phải (bộ đếm `Đã nhập X/Y agent` cập nhật theo thời gian thực). Nội dung chưa gửi được giữ nháp tạm kể cả khi bạn chuyển tab.
- **Tùy chọn chân hộp thoại:**
  - `☐ Kèm nhắc báo kết quả về @plan`: Khi tick, tự nối thêm 1 dòng ngắn yêu cầu agent tạo báo cáo `.md` về `@plan` sau khi xong.
  - `☑ Tự gửi Review khi tất cả ban Code xong`: Bật/tắt cơ chế chờ tất cả ban code xong rồi tự động gửi review.

### Tab 2: `Giao qua Plan & Rule` (Điều phối tự động theo phòng ban)
Dành cho các tính năng lớn cần agent Plan tự phân rã công việc và điều phối vòng lặp Code ↔ Review:
- **Ô `Việc cần làm`:** Mô tả yêu cầu tổng thể.
- **4 hộp phân công vai trò:**
  - `Lên kế hoạch (Plan)` *(chọn 1 agent)*
  - `Code Backend` *(chọn 1 hoặc nhiều)*
  - `Code Frontend / UI` *(chọn 1 hoặc nhiều)*
  - `Review Code / UI UX & Logic` *(chọn 1 hoặc nhiều)*
- **Ô `Rule cho cửa sổ lên kế hoạch` & `Lời nhắn gửi cửa sổ nhận việc`:**
  - Hỗ trợ biến tự động: `{agents}`, `{outbox}`, `{file}`, `{from}`.
  - Nút **`Tạo mẫu theo phân công`**: Sinh lại mẫu Rule chuẩn theo đúng danh sách phòng ban đã chọn (quy ước rõ: **Review đạt ngay lần 1 hoặc sau lần sửa đầu → cho qua và hoàn tất ngay**, chỉ lặp lại tối đa 3 lần khi chưa đạt).
- **Tùy chọn chân hộp thoại:**
  - `☑ Tự cập nhật @tên trong Rule khi đổi phân công`: Tự đồng bộ `@Tên` trong Rule mỗi khi bạn đổi chip vai trò.
  - `☑ Chỉ gửi Rule 1 lần/phiên (tiết kiệm token)`: Ở các lần giao việc tiếp theo trong cùng phiên terminal (nếu Rule không đổi và terminal Plan chưa restart), phần mềm chỉ gửi lời nhắc ngắn + nội dung việc mới thay vì lặp lại toàn bộ Rule.
  - `☑ Tự gửi Review khi tất cả ban Code xong`: Đồng bộ với tab Giao riêng.
  - **`Lưu rule`:** Lưu lại phân công và Rule mà chưa gửi việc ngay.
  - **`Giao lên kế hoạch`:** Lưu và gửi ngay công việc tới agent Plan.

### Các cơ chế tự động thông minh chạy nền
1. **Tự động chờ đủ ban Code rồi gửi Review:**
   - Khi một ban Code (Backend hoặc Frontend) làm xong, phần mềm tự kiểm tra xem còn ban Code nào khác đang chạy không.
   - Nếu **còn ban khác đang code**: hiển thị thông báo chờ và **không làm gián đoạn** ban kia.
   - Nếu **tất cả ban Code đã xong**: tự động gửi lệnh ngắn gọn sang phòng **Review** (nếu đang ở chế độ `Tự gửi`) hoặc tạo thẻ chờ duyệt trong hàng đợi `#queue` (nếu đang ở chế độ `Chờ duyệt`).
2. **Bộ giám sát 20 giây (Task Watchdog):**
   - Sau khi Plan hoặc hệ thống giao việc xuống một terminal, phần mềm theo dõi phản hồi thực tế của terminal đó.
   - Nếu sau **20 giây** terminal vẫn chưa bắt đầu chạy, phần mềm sẽ:
     - Hiện cảnh báo trên màn hình (`Toast`) + thông báo Windows.
     - Gửi cảnh báo qua **Telegram** kèm màn hình hiện tại của terminal và 2 nút bấm nhanh: **`⏎ Gửi Enter`** và **`👀 Xem màn hình`**.
3. **Thẻ Chờ duyệt (`#queue`):**
   - Ở chế độ `✋ Chờ duyệt`, mỗi việc được agent tạo ra sẽ hiện thành 1 thẻ có ô xem/sửa trực tiếp nội dung (có thể sửa dòng đầu `@Tên` để đổi người nhận), kèm nút **`Duyệt gửi`** và **`Bỏ việc này`**.

---

## 8. Khung Tệp & Xem Diff Code (Xanh / Đỏ)

Mở bằng nút **`📄 Tệp`** trên Top Bar hoặc icon thư mục ở Activity Rail (có thanh kéo chỉnh độ rộng ở mép trái khung):

- **Thanh tiêu đề tệp:** Hiển thị tên tệp đang mở, dấu chấm xanh khi có thay đổi chưa lưu, và nhãn ngôn ngữ (`JS`, `PY`, `CSS`, `HTML`...).
- **Các nút thao tác:**
  | Nút | Chức năng |
  | :--- | :--- |
  | **`Mở`** | Mở hộp thoại chọn tệp bất kỳ trên máy để xem/sửa. |
  | **`Diff`** | Bật/tắt **Chế độ Xem Diff code** (nút sáng xanh khi đang bật):<br>• Thanh thống kê hiện số dòng thêm (**`+N`** màu xanh lá), số dòng xóa (**`-M`** màu đỏ) và trạng thái (`Đã sửa`, `Tệp mới`, `Không thay đổi`).<br>• Dòng **thêm mới** tô nền **xanh lá** (`+`), dòng **bị xóa** tô nền **đỏ** (`-`), kèm số dòng cũ/mới.<br>• Tự động lấy `git diff` (kể cả tệp mới chưa track), và tự so sánh với bản gốc lúc mới mở nếu thư mục không dùng Git.<br>• Tự động cập nhật Diff mỗi khi tệp được mở lại hoặc lưu mới. |
  | **`Gắn chat`** | Đính kèm nhanh đường dẫn tệp đang mở vào khung chat. |
  | **`Lưu`** | Lưu thay đổi xuống đĩa (`Ctrl+S`). Tự phát hiện xung đột nếu tệp đã bị agent sửa trên đĩa trước đó và hỏi xác nhận trước khi ghi đè. |
- **Cây thư mục (`#tree`):**
  - Mục **`Vừa được sửa`**: Tự liệt kê các tệp mới bị thay đổi gần đây trong dự án để bạn bấm kiểm tra ngay.
  - **`↑ Lên một cấp`** và danh sách thư mục / tệp con.
- **Trình soạn thảo code:** Tô màu cú pháp kiểu VS Code Dark+ (Highlight.js) kèm cột đánh số dòng tự động.

---

## 9. Khung Trình duyệt nhúng nhiều tab (WebView2)

Mở bằng nút **`🌐 Web`** trên Top Bar hoặc icon địa cầu ở Activity Rail (có thanh kéo chỉnh độ rộng ở mép trái khung):

- **Thanh Tab trình duyệt:**
  - Hiển thị tất cả các tab web của dự án hiện tại; bấm vào tab để chuyển, bấm **`✕`** để đóng tab (khi có nhiều hơn 1 tab), bấm **`+`** để mở thêm tab trình duyệt mới.
  - Mỗi tab dự án lưu danh sách tab web riêng biệt.
- **Thanh điều hướng & Địa chỉ URL:**
  - **`←`** (Lùi), **`→`** (Tới), **`↻`** (Tải lại trang).
  - **Ô nhập URL:** Gõ địa chỉ (ví dụ `localhost:3000` hoặc `example.com`) rồi nhấn **`Enter`** để truy cập. Ngoài ra, khi terminal in ra đường dẫn `http://localhost:...` hoặc `http://127.0.0.1:...`, phần mềm **tự động bắt URL** cho tab web hiện tại.
- **Thanh công cụ hỗ trợ AI:**
  | Nút | Chức năng |
  | :--- | :--- |
  | **`Gửi ảnh vào chat`** | Chụp ảnh màn hình trang web hiện tại, lưu thành file PNG và tự đính kèm vào khung chat để gửi cho agent xem lỗi giao diện. |
  | **`Chọn phần tử`** | Bật chế độ soi phần tử trên trang web: di chuột và bấm vào bất kỳ phần tử nào trên trang, phần mềm sẽ tự trích xuất thẻ HTML, `class`, nội dung chữ và URL rồi điền sẵn vào khung chat. |
  | **`DevTools`** | Mở cửa sổ Chrome/Edge DevTools cho tab trình duyệt đang xem để kiểm tra Console, Network, Elements. |

> **Lưu ý:** Khi bạn mở bất kỳ hộp thoại nào (`Giao việc`, `Từ xa`, `Cài đặt`...), trình duyệt nhúng sẽ tự ẩn tạm thời để không che hộp thoại và tự hiện lại ngay khi đóng hộp thoại.

---

## 10. Điều khiển từ xa qua Telegram

Bấm nút **`Từ xa`** trên Top Bar hoặc icon Telegram ở Activity Rail để mở hộp thoại cấu hình:

### Cách thiết lập & ghép nối
1. Tạo bot Telegram qua **`@BotFather`** và sao chép **Bot Token**.
2. Dán token vào ô **`Token bot Telegram`** trong phần mềm rồi bấm **`Bật`**.
3. Phần mềm sẽ hiện mã ghép nối dạng: `Mở @TenBot trên điện thoại và gửi: /pair xxxxxxxx`.
4. Gửi đúng dòng `/pair ...` đó từ Telegram cá nhân của bạn — chỉ duy nhất tài khoản đã ghép nối mới có quyền điều khiển.
5. Bấm **`Tắt`** để ngắt kết nối và xóa cấu hình bot bất cứ lúc nào.

> Khi bật Telegram Remote, phần mềm giữ máy không tự rơi vào chế độ Sleep để luôn nhận lệnh từ điện thoại.

### Bảng lệnh điều khiển trên Telegram
| Lệnh Telegram | Tác dụng |
| :--- | :--- |
| `/ds` | Xem danh sách tất cả tab dự án, các agent và trạng thái (`⏳` đang chạy / `✅` rảnh) + chế độ hiện tại. |
| `/tab TênTab` | Chuyển tab dự án đang điều khiển từ xa. |
| `/plan Nội dung` | Giao việc mới lên cửa sổ **Plan** (áp dụng chế độ tiết kiệm token Rule 1 lần/phiên). |
| `@TênAgent Nội dung` | Gửi lệnh trực tiếp tới một agent cụ thể. |
| `/xem TênAgent` | Chụp nội dung văn bản mới nhất trên màn hình terminal của agent đó gửi về Telegram. |
| `/phim TênAgent <phím>` | Gửi phím điều khiển vào terminal: `enter`, `esc`, `len`, `xuong`, `tab`, `ctrlc`, `y`, `n`, hoặc số `0`–`9`. |
| `/reset TênAgent` | Khởi động lại terminal của agent đó. |
| `/auto` | Chuyển sang chế độ **`Tự gửi`**. |
| `/duyet` | Chuyển sang chế độ **`Chờ duyệt`** (khi có việc mới, Telegram sẽ gửi kèm 2 nút bấm inline **Duyệt gửi** / **Bỏ việc này**). |
| `/ok <số>` / `/no <số>` | Duyệt hoặc hủy một việc đang chờ theo mã số (hoặc bấm trực tiếp nút trên tin nhắn Telegram). |

---

## 11. Thanh trạng thái (Status Bar) & Lưu trữ dữ liệu

### Thanh trạng thái dưới cùng
- **Bên trái:** Tên tab dự án hiện tại và đường dẫn thư mục dự án.
- **Bên phải:** Số lượng terminal trong tab, trạng thái chế độ `Tự gửi: Bật` / `Tự gửi: Chờ duyệt`, và trạng thái `Tắt tiếng` (nếu đang tắt thông báo).

### Nơi lưu trữ cấu hình & dữ liệu
- **Cấu hình ứng dụng:** `%APPDATA%\AgentDeck\terminals.json` (lưu tab, danh sách terminal, vị trí/kích thước, vai trò, Rule, độ rộng các khung, tab trình duyệt).
- **Cấu hình Telegram:** `%APPDATA%\AgentDeck\telegram.json`.
- **Hồ sơ trình duyệt nhúng:** `%APPDATA%\AgentDeck\browser\`.
- **Thư mục điều phối trong từng dự án:**
  - `<Thư mục dự án>\.agentdeck\giao-viec\`: Chứa các file `.md` nhiệm vụ chờ giao (có sẵn `.gitignore` để không rác Git).
  - `<Thư mục dự án>\.agentdeck\da-gui\`: Lưu lịch sử các file `.md` đã được giao đi.
  - `<Thư mục dự án>\.agentdeck-images\`: Lưu ảnh chụp màn hình / ảnh dán vào chat (có sẵn `.gitignore`).

---

## 12. Tổng hợp phím tắt nhanh

| Phím tắt | Phạm vi | Tác dụng |
| :--- | :--- | :--- |
| **`/`** | Toàn cửa sổ (khi không ở trong ô nhập) | Đưa con trỏ nhanh xuống ô chat. |
| **`Enter`** | Ô chat | Gửi tin nhắn (hoặc chọn gợi ý `@` đang mở). |
| **`Shift + Enter`** | Ô chat | Xuống dòng trong ô chat. |
| **`↑` / `↓` / `Tab`** | Ô chat (khi hiện gợi ý `@`) | Di chuyển và chọn nhanh `@plan` hoặc `@Agent`. |
| **`Ctrl + V`** | Ô chat hoặc Terminal | Dán văn bản hoặc dán 1/nhiều ảnh thành đường dẫn đính kèm. |
| **`Ctrl + S`** | Trình soạn thảo Khung Tệp | Lưu tệp đang mở. |
| **`Ctrl + Enter`** | Thẻ agent trong *Giao riêng từng agent* | Gửi ngay việc cho đúng agent của thẻ đó. |
| **`Esc`** | Khi đang kéo-thả terminal hoặc mở hộp thoại | Hủy kéo-thả hoặc đóng hộp thoại hiện tại. |
| **Nhấp đúp** | Thanh kéo (Splitter) hoặc mép phải Terminal | Đặt lại độ rộng mặc định / mở rộng tối đa. |
