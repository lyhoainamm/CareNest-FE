# Quy tắc phát triển CareNest-FE

CareNest là ứng dụng di động dành cho Android và iOS, hỗ trợ gia đình chăm sóc người cao tuổi tại nhà bằng AI và trợ lý giọng nói. Không dùng Laravel, backend Node.js riêng, trang quản trị web riêng hoặc kiến trúc microservices.

## Trách nhiệm của CareNest-FE

- Phát triển ứng dụng Android và iOS bằng React Native, Expo và TypeScript. Dùng Expo Router để điều hướng, Expo EAS để build và triển khai.
- Dùng Expo Notifications cho thông báo, Expo Speech để đọc nội dung và Expo Audio để thu, phát âm thanh. Tích hợp màn hình quản trị ngay trong ứng dụng.
- Kết nối Supabase Cloud bằng Supabase Auth, PostgreSQL qua API dữ liệu và Supabase Storage. Gọi Supabase Edge Functions cho logic phía máy chủ và các tác vụ AI. Mọi thay đổi schema, chính sách và hàm phía máy chủ thuộc CareNest-BE.

## Bảo mật

- Chỉ hiển thị dữ liệu gia đình mà người dùng có quyền xem. Khi đổi gia đình hoặc đăng xuất, tránh hiển thị lại dữ liệu của phiên trước.
- Giao diện phản ánh quyền người dùng. CareNest-BE phải áp dụng Row Level Security (RLS) trên các bảng cần bảo vệ để cách ly dữ liệu giữa các gia đình. Admin không mặc định có quyền xem dữ liệu sức khỏe riêng tư.
- Chỉ lưu Gemini API Key ở backend. Không đưa khóa vào ứng dụng hoặc biến `EXPO_PUBLIC_*`. Không gọi trực tiếp Gemini API từ thiết bị.

## Phạm vi MVP

01. Quản lý tài khoản.
02. Quản lý gia đình và phân quyền.
03. Quản lý hồ sơ người cao tuổi.
04. Quản lý thuốc và xác nhận uống thuốc.
05. Quản lý lịch khám và lịch chăm sóc.
06. Nhật ký chăm sóc hằng ngày.
07. Nhắc nhở bằng giọng nói và thông báo.
08. Chatbot AI.
09. AI tổng hợp báo cáo chăm sóc.
10. Trợ lý điều khiển bằng giọng nói.
11. Quản trị hệ thống trên ứng dụng di động.

Không triển khai SOS, GPS, thanh toán, IoT, nhận diện đơn thuốc hoặc chẩn đoán bệnh.

## Quy tắc Git

- CareNest-FE và CareNest-BE là hai repo độc lập. Không chạy `git init` tại thư mục cha CareNest.
- Chạy `git status` trước và sau mỗi task trong từng repo liên quan. Không ghi đè thay đổi chưa commit của người dùng.
- Chỉ trong Task 01 mới được khởi tạo Base Code trực tiếp trên `develop`. Sau khi hoàn thành Base Code, mỗi task mới, kể cả từng lần sửa lỗi, phải có branch riêng. Không sửa code trực tiếp trên `main`.
- Người dùng quyết định tên branch và nội dung commit. Nếu cần tạo branch mà chưa có tên, hãy hỏi người dùng trước khi sửa code.
- Không tự động chạy `git add`, commit, push, merge, rebase hoặc xóa branch. Không dùng `git reset --hard` hoặc force push.
- Quy tắc Git của dự án được ưu tiên khi skill đề xuất tự động commit, merge hoặc thao tác Git khác.

## Quy tắc lập trình

- Chỉ thực hiện phạm vi task. Ưu tiên giải pháp đơn giản, dễ chạy và dễ triển khai. Tránh thiết kế quá mức.
- Không tự ý đổi công nghệ hoặc cài thư viện không cần thiết. Dùng TypeScript ở chế độ `strict`.
- Tách giao diện khỏi logic nghiệp vụ. Ưu tiên tái sử dụng component.
- Không ghi trực tiếp API key hoặc bí mật vào mã nguồn. Không commit `.env` hoặc `node_modules/`.
- Nếu dùng dữ liệu giả thay cho nghiệp vụ thật, phải ghi rõ phần nào đang được mô phỏng.

## Quy trình Superpowers

- Đọc `using-superpowers` và chọn skill phù hợp với nhiệm vụ. Phân tích trước khi triển khai, lập kế hoạch cho task phức tạp.
- Khi gặp lỗi, dùng `systematic-debugging`. Trước khi báo hoàn thành, dùng `verification-before-completion` để kiểm tra kết quả thực tế.

## Môi trường Windows

- Nếu PowerShell chặn `npm.ps1`, dùng `npm.cmd` và `npx.cmd`. Không thay đổi PowerShell Execution Policy.
- Nếu sandbox báo `dubious ownership`, chỉ đặt `safe.directory` tạm thời cho từng lệnh với đúng đường dẫn tuyệt đối của repo. Không thay đổi cấu hình Git global.
- Ví dụ khi đứng tại thư mục gốc repo này, chạy `git -c safe.directory=C:/Projects/CareNest/CareNest-FE status`.

## Báo cáo sau mỗi task

Nêu nội dung đã thực hiện, file tạo mới và chỉnh sửa, kết quả kiểm thử, lỗi còn tồn đọng và trạng thái Git. Ghi rõ kiểm thử chưa chạy và lý do. Khi cần, hướng dẫn người dùng chạy dự án và commit thủ công.
