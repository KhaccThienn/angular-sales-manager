# StoreFlow Angular

Bài quản lý bán hàng viết bằng Angular 22. Dữ liệu được lưu trong `localStorage`, vì vậy ứng dụng chạy độc lập và không cần backend.

[Tài liệu Word về nghiệp vụ, kiến trúc và luồng lưu trữ của cả hai ứng dụng](kien-truc-va-nghiep-vu-quan-ly-ban-hang.docx)

## Chức năng

- Dashboard thống kê tồn kho, đơn đang xử lý và doanh thu mẫu
- Quản lý danh mục, xem chi tiết, tìm kiếm, lọc, thêm, sửa và xóa sản phẩm
- Reactive Form và validation tiếng Việt
- Lập đơn từ giỏ hàng, kiểm tra tồn, cập nhật trạng thái và hoàn tồn khi hủy
- Khôi phục bộ dữ liệu mẫu
- Giao diện kính mờ responsive cho máy tính và điện thoại

## Chạy project

```powershell
npm install
npm start
```

Mở `http://localhost:4200`.

## Kiểm tra

```powershell
npm test -- --watch=false
npm run build
```
