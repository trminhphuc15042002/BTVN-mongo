// Bộ kiểm tra Day 32 + Day 34. Chạy server trước (npm start) rồi: npm test
// CẢNH BÁO: dùng database đang cấu hình, nên nên trỏ vào DB thử (DB_NAME=shop_test).
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

// Đọc PORT từ .env để test gọi đúng cổng server đang mở.
const BASE = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
const AUTH = { Authorization: 'Bearer demo-token', 'Content-Type': 'application/json' };

let pass = 0;
let fail = 0;

async function call(method, path, body, headers = AUTH) {
  const res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  // Bắt nhầm server: cổng bị app khác chiếm thì nó trả HTML, test sẽ PASS sai.
  if ((res.headers.get('content-type') || '').includes('text/html')) {
    throw new Error(`Cổng này đang là app khác, không phải server của mình (nhận HTML từ ${method} ${path}). Đổi PORT trong .env.`);
  }
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text || undefined;
  }
  return { status: res.status, body: json };
}

function check(name, cond, expected, actual) {
  if (cond) {
    pass++;
    console.log(`PASS  ${name}`);
  } else {
    fail++;
    console.log(`FAIL  ${name}\n      mong đợi: ${expected}\n      thực nhận: ${JSON.stringify(actual)}`);
  }
}

async function main() {
  const tag = Date.now();
  const FAKE_ID = '000000000000000000000001';

  console.log('--- Day 32: products ---');
  let r = await call('POST', '/products', { code: `SP-${tag}-1`, name: 'Bút bi', price: 5000, stock: 10 });
  check('POST /products -> 201', r.status === 201 && r.body._id && r.body.name === 'Bút bi' && r.body.code === `SP-${tag}-1`, '201 + product có _id, code', r);
  const pen = r.body;

  r = await call('POST', '/products', { code: `SP-${tag}-2`, name: 'Vở', price: 12000, stock: 2 });
  const notebook = r.body;

  r = await call('POST', '/products', { code: `SP-${tag}-1`, name: 'Trùng mã', price: 1000 });
  check('POST trùng code sản phẩm -> 409', r.status === 409, 409, r);

  r = await call('POST', '/products', { name: 'Thiếu code', price: 1000 });
  check('POST thiếu code -> 400', r.status === 400, 400, r);

  r = await call('POST', '/products', { code: `SP-${tag}-x`, name: 'x', price: -1 });
  check('POST price âm -> 400', r.status === 400, 400, r);

  r = await call('POST', '/products', { code: `SP-${tag}-y`, name: 'x', price: 1 }, { 'Content-Type': 'application/json' });
  check('POST không token -> 401', r.status === 401, 401, r);

  r = await call('GET', '/products', undefined, {});
  check('GET /products -> 200, mảng', r.status === 200 && Array.isArray(r.body) && r.body.length >= 2, '200 + mảng', r);

  r = await call('GET', '/products?limit=1', undefined, {});
  check('GET ?limit=1 -> 1 phần tử', r.status === 200 && r.body.length === 1, '1 phần tử', r);

  r = await call('GET', `/products/${pen._id}`, undefined, {});
  check('GET /products/:id -> 200', r.status === 200 && r.body._id === pen._id, 200, r);

  r = await call('GET', `/products/${FAKE_ID}`, undefined, {});
  check('GET id không có -> 404', r.status === 404, 404, r);

  r = await call('GET', '/products/abc', undefined, {});
  check('GET id sai định dạng -> 404 (không 500)', r.status === 404, 404, r);

  r = await call('PUT', `/products/${pen._id}`, { code: `SP-${tag}-1`, name: 'Bút bi xanh', price: 6000 });
  check('PUT -> 200, thay cả record', r.status === 200 && r.body.name === 'Bút bi xanh' && r.body.stock === 0, '200, stock về 0', r);

  r = await call('PATCH', `/products/${pen._id}`, { price: 7000, stock: 10 });
  check('PATCH -> 200, giữ name', r.status === 200 && r.body.price === 7000 && r.body.name === 'Bút bi xanh', '200, name giữ nguyên', r);

  r = await call('PATCH', `/products/${pen._id}`, {});
  check('PATCH body rỗng -> 400', r.status === 400, 400, r);

  r = await call('PATCH', `/products/${FAKE_ID}`, { price: 1 });
  check('PATCH id không có -> 404', r.status === 404, 404, r);

  r = await call('PUT', `/products/${FAKE_ID}`, { code: `SP-${tag}-z`, name: 'a', price: 1 });
  check('PUT id không có -> 404', r.status === 404, 404, r);

  r = await call('POST', '/products', { code: `SP-${tag}-3`, name: 'Tạm', price: 1 });
  const temp = r.body;
  r = await call('DELETE', `/products/${temp._id}`);
  check('DELETE -> 204', r.status === 204, 204, r);
  r = await call('DELETE', `/products/${temp._id}`);
  check('DELETE lần 2 -> 404', r.status === 404, 404, r);
  r = await call('GET', `/products/${temp._id}`, undefined, {});
  check('GET sau khi xoá -> 404', r.status === 404, 404, r);

  r = await call('GET', '/nope', undefined, {});
  check('route lạ -> 404', r.status === 404, 404, r);

  console.log('--- Day 34: customers, orders ---');
  r = await call('POST', '/customers', { name: 'An', email: `an${tag}@mail.com` });
  check('POST /customers -> 201', r.status === 201, 201, r);
  const an = r.body;
  r = await call('POST', '/customers', { name: 'An 2', email: `an${tag}@mail.com` });
  check('email trùng -> 409', r.status === 409, 409, r);
  r = await call('POST', '/customers', { name: 'Bình', email: `binh${tag}@mail.com` });
  const binh = r.body;

  // pen: giá 7000, kho 10. notebook: giá 12000, kho 2.
  r = await call('POST', '/orders', { code: `DH-${tag}-1`, customerId: an._id, items: [{ productId: pen._id, quantity: 3 }, { productId: notebook._id, quantity: 1 }] });
  check('POST /orders -> 201, pending', r.status === 201 && r.body.status === 'pending', '201 + pending', r);
  check('total = 3*7000 + 12000 = 33000', r.body.total === 33000, 33000, r.body);
  check('items chép name + price (snapshot)', r.body.items[0].name === 'Bút bi xanh' && r.body.items[0].price === 7000, 'name + price trong items', r.body.items);
  const order1 = r.body;

  r = await call('GET', `/products/${pen._id}`, undefined, {});
  check('kho bút bi 10 -> 7', r.body.stock === 7, 7, r.body);

  r = await call('POST', '/orders', { code: `DH-${tag}-1`, customerId: an._id, items: [{ productId: pen._id, quantity: 1 }] });
  check('trùng mã đơn -> 409', r.status === 409, 409, r);
  r = await call('GET', `/products/${pen._id}`, undefined, {});
  check('đơn trùng không trừ kho lần 2 (vẫn 7)', r.body.stock === 7, 7, r.body);

  r = await call('POST', '/orders', { code: `DH-${tag}-2`, customerId: FAKE_ID, items: [{ productId: pen._id, quantity: 1 }] });
  check('khách không tồn tại -> 404', r.status === 404, 404, r);

  r = await call('POST', '/orders', { code: `DH-${tag}-3`, customerId: an._id, items: [{ productId: FAKE_ID, quantity: 1 }] });
  check('product không tồn tại -> 404', r.status === 404, 404, r);

  r = await call('POST', '/orders', { code: `DH-${tag}-4`, customerId: an._id, items: [] });
  check('items rỗng -> 400', r.status === 400, 400, r);

  r = await call('POST', '/orders', { code: `DH-${tag}-5`, customerId: an._id, items: [{ productId: pen._id, quantity: 2 }, { productId: notebook._id, quantity: 5 }] });
  check('thiếu hàng -> 409', r.status === 409, 409, r);
  r = await call('GET', `/products/${pen._id}`, undefined, {});
  check('thiếu hàng: bút bi được trả lại (vẫn 7)', r.body.stock === 7, 7, r.body);
  r = await call('GET', '/orders?limit=100', undefined, {});
  check('thiếu hàng: đơn bị xoá', !r.body.items.some((o) => o.code === `DH-${tag}-5`), 'không còn đơn DH-5', r.body.items.map((o) => o.code));

  r = await call('PATCH', `/orders/${order1._id}/status`, { status: 'paid' });
  check('pending -> paid -> 200', r.status === 200 && r.body.status === 'paid', '200 + paid', r);
  r = await call('PATCH', `/orders/${order1._id}/status`, { status: 'cancelled' });
  check('paid -> cancelled -> 409', r.status === 409, 409, r);

  // Đơn 2 của Bình: 2 bút bi (14000), trả tiền. Đơn 3 của An: 1 bút bi rồi huỷ.
  r = await call('POST', '/orders', { code: `DH-${tag}-6`, customerId: binh._id, items: [{ productId: pen._id, quantity: 2 }] });
  const order6 = r.body;
  await call('PATCH', `/orders/${order6._id}/status`, { status: 'paid' });
  r = await call('POST', '/orders', { code: `DH-${tag}-7`, customerId: an._id, items: [{ productId: pen._id, quantity: 1 }] });
  const order7 = r.body;
  r = await call('PATCH', `/orders/${order7._id}/status`, { status: 'cancelled' });
  check('huỷ đơn -> 200', r.status === 200 && r.body.status === 'cancelled', 200, r);
  r = await call('GET', `/products/${pen._id}`, undefined, {});
  check('huỷ đơn trả kho: 7 - 2 - 1 + 1 = 5', r.body.stock === 5, 5, r.body);

  console.log('--- Day 34: aggregate ---');
  r = await call('GET', '/reports/revenue-by-customer', undefined, {});
  const an_row = Array.isArray(r.body) && r.body.find((x) => x.customerId === an._id);
  const binh_row = Array.isArray(r.body) && r.body.find((x) => x.customerId === binh._id);
  check('doanh thu An = 33000 (chỉ đơn paid)', an_row && an_row.revenue === 33000 && an_row.orders === 1 && an_row.name === 'An', '33000, 1 đơn', r.body);
  check('doanh thu Bình = 14000', binh_row && binh_row.revenue === 14000, 14000, r.body);
  check('sắp xếp doanh thu giảm dần', r.body.every((x, i, a) => i === 0 || a[i - 1].revenue >= x.revenue), 'giảm dần', r.body);

  r = await call('GET', '/reports/revenue-by-product', undefined, {});
  const penRow = Array.isArray(r.body) && r.body.find((x) => x.productId === pen._id);
  check('doanh thu bút bi = 5*7000 = 35000, 5 cái', penRow && penRow.revenue === 35000 && penRow.quantity === 5, '35000 / 5', r.body);

  console.log('--- Day 34: phân trang + báo cáo từng đơn + phân loại ---');

  // Phân trang danh sách đơn
  r = await call('GET', '/orders?page=1&limit=2', undefined, {});
  check(
    'GET /orders?page=1&limit=2 -> 2 đơn + total',
    r.status === 200 && r.body.items.length === 2 && Number.isInteger(r.body.total) && r.body.page === 1 && r.body.limit === 2,
    '{ total, page, limit, items: 2 }',
    r.body,
  );
  const page1 = r.body.items.map((o) => o._id);
  r = await call('GET', '/orders?page=2&limit=2', undefined, {});
  check(
    'trang 2 trả đơn khác trang 1',
    r.status === 200 && r.body.page === 2 && r.body.items.every((o) => !page1.includes(o._id)),
    'không trùng đơn trang 1',
    r.body.items.map((o) => o.code),
  );
  r = await call('GET', '/orders?limit=0', undefined, {});
  check('limit=0 -> 400', r.status === 400, 400, r);

  // Báo cáo từng đơn: tổng tiền + số product
  r = await call('GET', '/reports/orders-summary', undefined, {});
  const sum1 = Array.isArray(r.body) && r.body.find((x) => x.code === `DH-${tag}-1`);
  check(
    'orders-summary: đơn 1 có total 33000 và 2 product',
    sum1 && sum1.total === 33000 && sum1.soProduct === 2,
    '{ total: 33000, soProduct: 2 }',
    sum1,
  );
  const sum6 = Array.isArray(r.body) && r.body.find((x) => x.code === `DH-${tag}-6`);
  check('orders-summary: đơn 6 có 1 product', sum6 && sum6.soProduct === 1, 'soProduct: 1', sum6);

  // Tạo thêm một đơn > 100k để chạm nhóm default của $bucket
  await call('PATCH', `/products/${pen._id}`, { stock: 20 });
  r = await call('POST', '/orders', { code: `DH-${tag}-8`, customerId: an._id, items: [{ productId: pen._id, quantity: 15 }] });
  check('tạo đơn lớn -> total 105000', r.status === 201 && r.body.total === 105000, 105000, r.body);
  await call('PATCH', `/orders/${r.body._id}/status`, { status: 'paid' });

  // Đơn đúng 100.000 phải nằm ở nhóm giữa, không phải "trên 100k"
  r = await call('POST', '/products', { code: `SP-${tag}-4`, name: 'Máy tính', price: 100000, stock: 5 });
  const calculator = r.body;
  r = await call('POST', '/orders', { code: `DH-${tag}-9`, customerId: binh._id, items: [{ productId: calculator._id, quantity: 1 }] });
  check('tạo đơn đúng 100000', r.status === 201 && r.body.total === 100000, 100000, r.body);
  await call('PATCH', `/orders/${r.body._id}/status`, { status: 'paid' });

  // Phân loại đơn theo tổng tiền: [0, 50000) / [50000, 100000] / trên 100k
  r = await call('GET', '/reports/orders-by-total?status=paid', undefined, {});
  const b0 = Array.isArray(r.body) && r.body.find((b) => b.nhom === 0);
  const b50 = Array.isArray(r.body) && r.body.find((b) => b.nhom === 50000);
  const bOver = Array.isArray(r.body) && r.body.find((b) => b.nhom === 'trên 100k');
  check('bucket: có nhóm [0, 50k) tính được đơn', b0 && b0.soDon >= 2, 'nhóm 0 có đơn', r.body);
  check('bucket: đơn đúng 100.000 nằm ở nhóm 50k-100k', b50 && b50.doanhThu >= 100000, 'nhóm 50000 có đơn 100000', b50);
  check('bucket: nhóm "trên 100k" có đơn 105000', bOver && bOver.soDon >= 1 && bOver.doanhThu >= 105000, 'doanhThu >= 105000', bOver);
  const totalBuckets = Array.isArray(r.body) && r.body.reduce((s, b) => s + b.soDon, 0);
  const paidTotal = (await call('GET', '/orders?status=paid&limit=100', undefined, {})).body.total;
  check('bucket: tổng đơn 3 nhóm = tổng đơn paid', totalBuckets === paidTotal, paidTotal, { totalBuckets, paidTotal });

  console.log(`\nKết quả: ${pass} PASS, ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
}

main().catch((err) => {
  console.error('Không gọi được server. Đã chạy npm start chưa?', err.message);
  process.exitCode = 1;
});
