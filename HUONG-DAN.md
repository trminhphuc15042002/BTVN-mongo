# BTVN Day 32 + Day 34: CRUD products + đơn hàng trên MongoDB

## Chạy

1. Cài dependencies: `npm install`
2. Copy `.env.example` thành `.env`, điền `MONGO_URL` bằng chuỗi kết nối MongoDB của bạn (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/shop_test`, hoặc `mongodb://127.0.0.1:27017` nếu dùng MongoDB local).
3. `npm start` (terminal 1) — server ở **port 3210**.
4. `npm test` (terminal 2) — 52 bước PASS/FAIL, tự gọi đúng port trong `.env`.

```powershell
cd <thư mục đã giải nén>\BTVN-mongo
npm install
npm start      # terminal 1
npm test       # terminal 2
```

Đổi port thì sửa `PORT` trong `.env` (giữ `.env.example` cùng số để khỏi lệch).

**Không nộp file `.env`** (đã có trong `.gitignore`). Nộp thì chỉ gửi `.env.example`.

## Cấu trúc (tách tầng như buổi 14/10)

| File | Việc |
| --- | --- |
| `server/router.js`, `middlewares/` | không đổi so với bản file JSON (chỉ thêm route) |
| `server/controllers/` | thêm `await`, id giữ string, kiểm body, chọn status |
| `server/repositories/` | viết bằng 6 lệnh MongoDB, `ObjectId.isValid` + `new ObjectId` |
| `server/data-sources/mongo-data-source.js` | `connect()`, `collection(name)` thay `load()/save()` |
| `server/config.js` | `MONGO_URL`, `DB_NAME` |
| `server/setup-db.js` | Day 34: `$jsonSchema` + unique index (`orders.code`, `customers.email`, `products.code`) |

## Route

- Day 32: `GET/POST /products`, `GET/PUT/PATCH/DELETE /products/:id`
- Day 34: `GET/POST /customers`, `GET/POST /orders`, `GET /orders/:id`, `PATCH /orders/:id/status`,
  `GET /reports/revenue-by-customer`, `GET /reports/revenue-by-product`,
  `GET /reports/orders-summary`, `GET /reports/orders-by-total`
- Route ghi cần header `Authorization: Bearer demo-token`.

## Bốn yêu cầu riêng của Day 34

| Yêu cầu | Cài ở đâu |
| --- | --- |
| Báo cáo từng đơn: tổng tiền + số product | `GET /reports/orders-summary` — `$addFields: { soProduct: { $size: '$items' } }` |
| Phân loại đơn theo tổng tiền (<50k / 50k–100k / >100k) | `GET /reports/orders-by-total` — `$bucket` boundaries `[0, 50000, 100001]`, default `'trên 100k'`. Cận trên là 100001 vì `$bucket` loại cận trên, để đơn đúng 100.000 nằm ở nhóm giữa |
| Phân trang danh sách đơn, kèm tổng số đơn | `GET /orders?page=1&limit=10` → `{ total, page, limit, totalPages, items }` (`countDocuments` + `skip` + `limit`) |
| Unique index cho mã sản phẩm | `products.code`, unique + sparse, tạo trong `setup-db.js`; trùng mã trả 409 |

Thêm `?status=paid` cho 2 báo cáo mới nếu muốn lọc theo trạng thái.

Sản phẩm có thêm field `code` (mã/SKU) bắt buộc khi tạo mới:

```json
{ "code": "SP-001", "name": "Bút bi", "price": 5000, "stock": 10 }
```

## Ví dụ body tạo đơn

```json
{ "code": "DH-001", "customerId": "<_id khách>", "items": [{ "productId": "<_id sản phẩm>", "quantity": 2 }] }
```

Giá lấy từ DB, client gửi kèm giá thì bị bỏ qua.
