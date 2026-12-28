# StoreFlow Angular + Node.js

Bài quản lý bán hàng gồm frontend Angular 22 và REST API Node.js thuần. Backend dùng `node:http` và `node:sqlite`; SQLite chạy trong tiến trình Node.js.

[Tài liệu Word về nghiệp vụ và kiến trúc ban đầu](kien-truc-va-nghiep-vu-quan-ly-ban-hang.docx)

## Chức năng

- Dashboard thống kê tồn kho, đơn đang xử lý và doanh thu mẫu
- Quản lý danh mục, xem chi tiết, tìm kiếm, lọc, thêm, sửa và xóa sản phẩm
- Reactive Form và validation tiếng Việt
- Lập đơn từ giỏ hàng, kiểm tra tồn, cập nhật trạng thái và hoàn tồn khi hủy
- Khôi phục bộ dữ liệu mẫu
- REST API quản lý danh mục, sản phẩm, giỏ hàng và đơn hàng
- Checkout trừ tồn và hủy đơn hoàn tồn trong transaction SQLite
- Giao diện kính mờ responsive cho máy tính và điện thoại

## Chạy project

Dùng Node.js 24 LTS hoặc mới hơn.

```powershell
npm install
npm start
```

Lệnh trên chạy đồng thời API ở `http://localhost:3000` và Angular ở `http://localhost:4200`. Angular dev server chuyển tiếp `/api` sang backend qua `proxy.conf.json`.

Chạy từng phần khi cần:

```powershell
npm run start:api
npm run start:web
```

Build frontend và phục vụ cả frontend lẫn API từ Node.js:

```powershell
npm run serve
```

Sau đó mở `http://localhost:3000`.

## Backend

Luồng xử lý theo cấu trúc [Vegetable_BackEnd](https://github.com/KhaccThienn/Vegetable_BackEnd).

| Vị trí                      | Vai trò                                           |
| --------------------------- | ------------------------------------------------- |
| `server/server.mjs`         | Khởi tạo HTTP server và phục vụ bản build Angular |
| `server/routes/`            | Khai báo endpoint theo nghiệp vụ                  |
| `server/controller/`        | Gọi model và trả dữ liệu theo định dạng API       |
| `server/models/`            | Kiểm tra nghiệp vụ và truy vấn SQLite             |
| `server/config/connect.mjs` | Mở SQLite và quản lý transaction                  |
| `server/database/`          | Schema, dữ liệu mẫu và tệp SQLite                 |

SQLite tự tạo tại `server/database/store.sqlite`. Có thể đặt biến môi trường `SQLITE_DB_PATH` để đổi đường dẫn. Khi khởi tạo DB, backend nhập `server/data/store.json` nếu tệp cũ tồn tại và giữ nguyên tệp này. Nếu chưa có dữ liệu cũ, backend nạp dữ liệu mẫu từ `server/database/seed.json`.

## Kiểm tra

```powershell
npm run test:all
npm run build
```

Kiểm tra nhanh backend: `GET http://localhost:3000/api/health`.
