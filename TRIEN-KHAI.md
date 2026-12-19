# Triển khai BOOMDIGITAL

Ví dụ này dùng một VPS Linux với Node.js 24 và Caddy, chạy một tiến trình Node. Thay `forum.example.com` và `mail.example.com` bằng tên miền của bạn.

## Chuẩn bị tên miền và dịch vụ

1. Trỏ bản ghi A của `forum.example.com` vào IP VPS. Chỉ thêm AAAA nếu VPS phục vụ IPv6.
2. Trong [Resend](https://resend.com/docs/dashboard/domains/introduction), thêm tên miền gửi `mail.example.com`, đặt các bản ghi DNS đúng như bảng điều khiển và đợi trạng thái Verified. Tạo API key có quyền gửi từ tên miền này. Đặt người gửi thành `BOOMDIGITAL <verify@mail.example.com>`.
3. Trong [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/get-started/), tạo widget cho hostname `forum.example.com` và lấy site key cùng secret key. Backend kiểm tra token, hostname và action `signup`. Dùng khóa thật cho website công khai.
4. Cài Node.js 24 và Caddy trên VPS, cho phép cổng 80 và 443. Node nghe nội bộ ở `127.0.0.1:8787`.

## Chuẩn bị ứng dụng

Chép các tệp ứng dụng trong thư mục outputs vào `/opt/boomdigital`. Tạo tài khoản hệ thống `boomdigital` theo công cụ quản trị của VPS. Tạo thư mục dữ liệu `/var/lib/boomdigital` với quyền chỉ cho tài khoản dịch vụ cần dùng. Nếu muốn chuyển dữ liệu hiện tại, dừng máy chủ nguồn trước khi sao chép `boom-data.json` vào thư mục này. Nếu bỏ qua bước sao chép, ứng dụng tạo dữ liệu ban đầu khi chạy.

Sao chép `production.env.example` thành `/opt/boomdigital/production.env`, đặt file ở chế độ `600` và cấp quyền đọc cho tài khoản dịch vụ. Điền đầy đủ hostname, người gửi, khóa Resend và hai khóa Turnstile. Không đưa file thật vào Git hoặc thư mục public.

Thử chạy dưới tài khoản dịch vụ:

```bash
cd /opt/boomdigital
node --env-file=production.env server.cjs
```

Để chạy liên tục, tạo `/etc/systemd/system/boomdigital.service`. Thay `/usr/bin/node` bằng đường dẫn Node trên VPS nếu khác.

```ini
[Unit]
Description=BOOMDIGITAL
After=network-online.target

[Service]
User=boomdigital
Group=boomdigital
WorkingDirectory=/opt/boomdigital
ExecStart=/usr/bin/node --env-file=/opt/boomdigital/production.env /opt/boomdigital/server.cjs
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Sau khi dừng lệnh chạy thử, chạy:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now boomdigital
sudo journalctl -u boomdigital -n 30 --no-pager
```

## Bật HTTPS

Thêm vào cấu hình [Caddy](https://caddyserver.com/docs/quick-starts/reverse-proxy):

```caddyfile
forum.example.com {
    reverse_proxy 127.0.0.1:8787
}
```

Tải lại Caddy rồi mở `https://forum.example.com`. Biến `BOOM_TRUST_PROXY=1` dành cho cấu hình Caddy nội bộ này. Chạy một phiên bản Node vì ứng dụng lưu bằng JSON và giữ phiên đăng nhập cùng mã đang chờ trong bộ nhớ.

## Kiểm tra sau khi mở site

- Đăng ký bằng Gmail bạn kiểm soát. Hoàn tất Turnstile, kiểm tra thư đến hoặc spam rồi xác minh bằng mã.
- Đăng nhập lần lượt bằng Gmail đã xác minh và username. Tài khoản cũ vẫn dùng username.
- Cấp quyền quản trị cho tài khoản vừa tạo nếu cần. Dừng dịch vụ trước khi cấp quyền để tránh ghi đè dữ liệu đang mở:

```bash
sudo systemctl stop boomdigital
cd /opt/boomdigital
sudo -u boomdigital /usr/bin/node --env-file=production.env grant-admin.cjs "Tên thành viên"
sudo systemctl start boomdigital
```

- Sao lưu định kỳ thư mục dữ liệu ra nơi lưu trữ riêng. Khởi động lại máy chủ sẽ yêu cầu đăng nhập lại và tạo lại mã xác minh đang chờ.
- VIP hiện dùng thanh toán mô phỏng. Cần tích hợp cổng thanh toán và xác nhận giao dịch trước khi thu tiền thật.
