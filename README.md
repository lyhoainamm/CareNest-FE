# CareNest-FE

CareNest hỗ trợ gia đình chăm sóc người cao tuổi tại nhà. Ứng dụng Android và iOS dùng React Native, Expo Router và TypeScript strict. Màn hình Home hiện kiểm tra độc lập Edge Function `health-check` và dữ liệu công khai trong `app_metadata` qua Supabase JS.

## Cài đặt

Cần Git, Node.js, npm và Expo Go hỗ trợ SDK 58. Môi trường đã kiểm thử trên Windows dùng Node.js 22.16.0, npm 10.9.2, Expo 58.1.5, React Native 0.88.2, React 19.3.0 và TypeScript 6.0.3.

Chạy trong PowerShell từ thư mục chứa các repo. Trên macOS/Linux, dùng `npm`, `npx` và `cp -n .env.example .env` thay cho các lệnh tương ứng.

```powershell
git clone --branch develop https://github.com/lyhoainamm/CareNest-FE.git
Set-Location CareNest-FE
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Điền hai biến trong `CareNest-FE/.env` từ cùng dự án Supabase.

- `EXPO_PUBLIC_SUPABASE_URL` là Project URL dạng HTTPS, không kèm đường dẫn API.
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` là Publishable Key của dự án.

Biến `EXPO_PUBLIC_*` được đóng gói cùng ứng dụng. Không dùng Secret Key, Service Role Key, mật khẩu database hoặc khóa Gemini. Không commit `.env`.

## Chạy trên điện thoại

Trên iPhone, chạy `npx.cmd expo login` nếu chưa đăng nhập và dùng cùng tài khoản trong Expo Go. Chọn một trong hai cách chạy Metro.

| Kết nối | Lệnh PowerShell |
| --- | --- |
| Máy tính và điện thoại cùng Wi-Fi | `npx.cmd expo start --go --lan` |
| Khác Wi-Fi, dùng 4G/5G hoặc mạng chặn LAN | `npx.cmd expo start --go --tunnel` |

Trên iPhone, quét QR bằng Camera rồi mở Expo Go. Trên Android, mở Expo Go và chọn quét mã QR. Dừng Metro bằng `Ctrl+C`.

Hai chấm xanh cho biết máy chủ đã trả lời và ứng dụng đọc được metadata. Phiên bản hiển thị lấy từ Edge Function. Nút **Thử lại** chỉ kiểm tra lại phần lỗi.

## Mã nguồn và kiểm tra

- `app/` chứa layout và màn hình Home. `src/components/`, `src/hooks/` và `src/theme/` quản lý giao diện, trạng thái và kiểu hiển thị.
- `src/constants/env.ts` kiểm tra cấu hình. `src/services/` chứa Supabase Client và hai phép kiểm tra. `src/types/` chứa kiểu dữ liệu.
- `src/features/` dành cho nghiệp vụ, `src/utils/` cho tiện ích chung và `assets/` cho tài nguyên.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npx.cmd expo install --check
```

## Xử lý lỗi

- **Chưa cấu hình môi trường** — kiểm tra tên biến, vị trí file và đuôi `.env`. Khởi động lại Metro với `--clear` thêm vào lệnh đã chọn.
- **QR không mở được** — kiểm tra phiên bản Expo Go, tài khoản, quyền mạng cục bộ và thử Tunnel. Tunnel cần Internet trên cả hai thiết bị.
- **Chỉ một kết nối lỗi** — kiểm tra function đã deploy hoặc migration đã áp dụng trên đúng dự án theo [README Backend](https://github.com/lyhoainamm/CareNest-BE/blob/develop/README.md).
- **PowerShell chặn npm.ps1** — dùng `npm.cmd` và `npx.cmd`. Nếu cài đặt lỗi, đối chiếu phiên bản Node và dùng `npm.cmd ci` với lockfile của repo.
