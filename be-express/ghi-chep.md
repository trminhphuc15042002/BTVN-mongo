# Ghi chép BTVN tối 25/11: Express core

## Bài 1: bảng dò 5 bug

| # | File, dòng | Triệu chứng (bước nào FAIL trong `kiem-tra.js`) | Nguyên nhân | Cách sửa |
|---|---|---|---|---|
| 1 | `server/app.js` dòng 15 | POST /products luôn 400 "Body phải là một object"; POST /orders không tạo được đơn | `app.use(express.json())` đăng ký **sau** các router. Middleware chạy theo thứ tự đăng ký, nên lúc controller chạy body chưa được parse, `req.body` là `undefined` | Chuyển `app.use(express.json())` lên trước `app.use('/products', ...)` |
| 2 | `server/middlewares/error-handler.js` dòng 5 | Gửi JSON hỏng nhận về trang HTML 400 của Express, không phải JSON `{ "message": "Body không phải JSON hợp lệ" }` | `errorHandler(err, req, res)` chỉ có 3 tham số. Express nhận ra error middleware bằng **số tham số = 4**; 3 tham số thì nó coi là middleware thường và bỏ qua khi có lỗi, lỗi rơi xuống handler mặc định | Viết đủ 4 tham số `(err, req, res, next)`, kể cả khi không dùng `next` |
| 3 | `server/middlewares/require-token.js` dòng 6 | DELETE không token vẫn nhận 401 nhưng Bút bi bị xoá trong DB; server log `Cannot set headers after they are sent` | Trả 401 xong vẫn chạy tiếp xuống `next()`, controller vẫn chạy và xoá | Thêm `return;` ngay sau `res.status(401).json(...)`. Mỗi middleware chỉ làm **một** trong ba việc: `next()`, trả response, hoặc `next(err)` |
| 4 | `server/routes/order-routes.js` dòng 10 | GET /orders/<id> trả 404 "Không tìm thấy route" | Router gắn ở `app.use('/orders', ...)`, path bên trong router là **phần còn lại** sau `/orders`. Viết `'/orders/:id'` thì URL thật phải là `/orders/orders/<id>` | Đổi thành `router.get('/:id', ...)` |
| 5 | `server/routes/product-routes.js` dòng 8-9 | GET /products/count trả 404 "Không có product này" | `'/:id'` đăng ký trước `'/count'`, nên `count` bị khớp thành `req.params.id = 'count'`, đi vào `getById` | Đăng ký route cố định `'/count'` **trước** route có tham số `'/:id'` |

Thứ tự em tìm: chạy `node kiem-tra.js`, đọc bước FAIL, rồi lần theo đường request trong sơ đồ (app-level middleware, router, route-level middleware, controller). Bug 1 và 2 nằm ở `app.js`/error middleware nên làm nhiều bước FAIL cùng lúc, sửa trước.

## Bài 2: tự tìm hiểu

Version đang dùng (`npm ls`): express 5.3.0, morgan 1.12.1, multer 2.5.0, cors 2.8.6.

### Morgan

- **Là gì:** middleware log mỗi request: method, URL, status, thời gian xử lý, kích thước response. Thay `log-request.js` tự viết (chỉ in method và URL).
- **Dùng:** `app.use(morgan('dev'))` đặt đầu tiên trong `app.js`, để mọi request đều được log, kể cả request bị 401/404.
- **Khác log-request tự viết:** Morgan ghi log lúc response **đã gửi xong** (nó nghe sự kiện `finish` của `res`), nên biết status và thời gian. `log-request.js` chạy lúc request vừa tới, chưa biết status.
- **Format:** `dev` (có màu, cho lúc code), `combined` (chuẩn Apache, cho production), `tiny`, hoặc tự định nghĩa bằng token như `':method :url :status :response-time ms'`.
- Đã xoá `server/middlewares/log-request.js` vì không còn ai dùng.

### Multer: upload ảnh

- **Là gì:** middleware đọc body `multipart/form-data` (form có file). `express.json()` chỉ đọc JSON, không đọc được file.
- **Code:** `server/middlewares/upload-image.js`
  - `diskStorage`: lưu file vào `server/uploads/`, tên file `<thời gian>-<số ngẫu nhiên>.<đuôi>`. Không dùng tên file client gửi lên (có thể trùng, hoặc chứa `../`).
  - Đuôi file lấy theo `mimetype` (`image/png` thành `.png`), vì `express.static` đoán `Content-Type` theo đuôi.
  - `fileFilter`: chỉ nhận png, jpg, webp, gif; file khác thì `cb(err)` với `err.status = 400`.
  - `limits: { fileSize: 1MB }`: file to hơn thì Multer ném `MulterError` mã `LIMIT_FILE_SIZE`.
  - `.single('image')`: đọc một file ở field tên `image`, kết quả nằm ở `req.file`.
- **Route:** `router.post('/:id/image', requireToken, uploadImage, productController.uploadImage)`. `requireToken` đứng trước để request không có token bị chặn **trước khi** file được ghi xuống đĩa.
- **Controller `uploadImage`:** lưu `imageUrl = /uploads/<tên file>` vào product (`productRepository.setImage`). Product không có (hoặc đã xoá mềm) thì **xoá file vừa ghi** rồi trả 404, vì Multer ghi file xong rồi controller mới chạy.
- **Lỗi:** `error-handler.js` bắt `MulterError` và lỗi có `status: 400` để trả 400 JSON `{ message }`, thay vì 500.

### express.static

- **Là gì:** middleware có sẵn trong Express, trả file tĩnh trong một thư mục theo URL. Tự đặt `Content-Type` theo đuôi file, hỗ trợ cache (`ETag`, `Last-Modified`).
- **Dùng:** `app.use('/uploads', express.static(path.join(__dirname, 'uploads')))`. URL `/uploads/abc.png` trả file `server/uploads/abc.png`.
- Dùng `path.join(__dirname, ...)` chứ không ghi `'uploads'`, vì đường dẫn tương đối tính theo thư mục đang đứng khi chạy `node`, không theo vị trí file `app.js`.
- Không tìm thấy file thì nó gọi `next()`, request đi tiếp xuống `notFound` và nhận 404 JSON.

### CORS

- **Là gì:** trình duyệt chặn JavaScript ở origin A (ví dụ frontend Vite `http://localhost:5173`) đọc response từ origin B (`http://localhost:3000`), trừ khi server B trả header `Access-Control-Allow-Origin` cho phép A. Đây là luật của **trình duyệt**; Postman, curl hay server gọi server không bị CORS.
- **Dùng:** `app.use(cors({ origin: ['http://localhost:5173'] }))`.
  - Ghi `origin` là **mảng**: cors chỉ gửi header khi `Origin` của request khớp, origin khác (`http://localhost:4000`) không nhận header nên bị trình duyệt chặn.
  - Ghi `origin: 'http://localhost:5173'` dạng chuỗi thì cors gửi header đó cho **mọi** request, kể cả origin khác. Trình duyệt vẫn chặn origin khác, nhưng `kiem-tra-btvn.js` bước 8 FAIL.
  - Không ghi `origin` (`cors()`) thì trả `*`, cho mọi trang web gọi.
- **Preflight:** request "không đơn giản" (có header `Authorization`, `Content-Type: application/json`, method PATCH/DELETE...) thì trình duyệt gửi trước một request `OPTIONS` để hỏi. `cors` tự trả 204 kèm `Access-Control-Allow-Methods` và `Access-Control-Allow-Headers` (mặc định lặp lại header mà trình duyệt xin). Middleware cors phải đặt **trước** router để OPTIONS không rơi xuống `notFound`.

## Kết quả chấm

Server chạy ở port 3210 (theo `PORT` trong `.env`). Script chấm mặc định gọi `http://localhost:<PORT>` lấy từ `server/config.js`, muốn chạy port khác thì đặt `BASE_URL`.

- `node kiem-tra.js` (bài 1): PASS 18, FAIL 0.
- `node kiem-tra-btvn.js` (bài 2): PASS 9, FAIL 0.

![Chạy node kiem-tra.js: PASS 18, FAIL 0](docs/pass-bai1.png)

![Chạy node kiem-tra-btvn.js: PASS 9, FAIL 0](docs/pass-bai2.png)

Lúc đầu server không nối được Atlas (`SSL alert number 80`): IP máy chưa có trong Atlas > Security > Database & Network Access > IP Access List. Thêm IP hiện tại vào là nối được. Đổi wifi thì IP đổi, phải thêm lại.

## Output của script chấm

Chạy lúc 13:18 ngày 09/12/2026, Node v24.18.0, server chạy bằng `node server/server.js`, database `express-phuc` trên Atlas.

### `node kiem-tra.js` (bài 1)

```text
Kiểm tra http://localhost:3210, database "express-phuc"

PASS  1. GET /products: 11 product, không lộ cost  -> 200
PASS  2. GET /products/count: count 11  -> 200
PASS  3. GET /products/<id 3>: "Bìa hồ sơ"  -> 200
PASS  4. GET /products/<id 99>: 404 "Không có product này"  -> 404
PASS  5. GET /products?limit=2&page=2&sort=price: Bút bi, Hồ dán  -> 200
PASS  6. GET /products?page=0: 400  -> 400
PASS  7. POST /products đủ name, price, stock: 201 và DB có product mới  -> 201
PASS  8. POST /products thiếu stock: 400 "Cần đủ name, price và stock"  -> 400
PASS  9. POST /products body JSON hỏng: 400, JSON "Body không phải JSON hợp lệ"  -> 400
PASS  10. DELETE /products/<id 1> không có token: 401 và Bút bi vẫn còn trong DB  -> 401
PASS  11. DELETE /products/<id 1> có token: 204 và DB đánh dấu deleted true  -> 204
PASS  12. PATCH /products/<id 11>/stock change -100 (kho còn 10): 409  -> 409
PASS  13. POST /orders DH-900 mua 2 Bút bi: 201 và Bút bi còn 98  -> 201
PASS  14. POST /orders trùng mã DH-201 (đã có): 409  -> 409
PASS  15. GET /orders/<id 201> có token: 200, đơn DH-201  -> 200
PASS  16. GET /orders/<id 201> không có token: 401  -> 401
PASS  17. GET /reports/revenue: An 104000, Bình 34000  -> 200
PASS  18. GET /khong-co: 404, JSON "Không tìm thấy route"  -> 404

PASS 18, FAIL 0.
```

### `node kiem-tra-btvn.js` (bài 2)

```text
Kiểm tra bài về nhà trên http://localhost:3210, database "express-phuc"

PASS  1. POST /products/<id 3>/image gửi ảnh PNG, có token: 200, imageUrl /uploads/..., DB lưu imageUrl  -> 200
PASS  2. GET imageUrl vừa nhận: trả đúng file đã gửi, Content-Type image/png  -> 200
PASS  3. POST ảnh 2MB: 400, JSON có message  -> 400
PASS  4. POST file text thay vì ảnh: 400, JSON có message  -> 400
PASS  5. POST ảnh không có token: 401  -> 401
PASS  6. POST ảnh cho product <id 99> (không có): 404, không để lại file trong uploads/  -> 404
PASS  7. GET /products với Origin http://localhost:5173: có Access-Control-Allow-Origin http://localhost:5173  -> 200
PASS  8. GET /products với Origin http://localhost:4000: không có Access-Control-Allow-Origin  -> 200
PASS  9. OPTIONS /products (preflight của POST có authorization, content-type): 204 và đủ header cho phép  -> 204

PASS 9, FAIL 0.
```
