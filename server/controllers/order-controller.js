const orderRepository = require('../repositories/order-repository');
const productRepository = require('../repositories/product-repository');
const customerRepository = require('../repositories/customer-repository');
const { sendJson, readBody } = require('../http-utils');

const notFound = (res) => sendJson(res, 404, { message: 'Không có đơn này' });

function bodyError(body) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return 'Body không phải JSON object hợp lệ';
  if (typeof body.code !== 'string' || body.code.trim() === '') return 'code (mã đơn) là chuỗi không rỗng';
  if (typeof body.customerId !== 'string') return 'customerId là chuỗi';
  if (!Array.isArray(body.items) || body.items.length === 0) return 'items phải là mảng có ít nhất 1 món';
  const seen = new Set();
  for (const item of body.items) {
    if (typeof item !== 'object' || item === null) return 'Mỗi món phải là object';
    if (typeof item.productId !== 'string' || !productRepository.toObjectId(item.productId)) return 'productId không hợp lệ';
    if (!Number.isInteger(item.quantity) || item.quantity < 1) return 'quantity phải là số nguyên >= 1';
    if (seen.has(item.productId)) return 'Mỗi product chỉ xuất hiện một lần trong items';
    seen.add(item.productId);
  }
}

async function list(req, res, params, url) {
  const page = Number(url.searchParams.get('page') ?? 1);
  const limit = Number(url.searchParams.get('limit') ?? 10);
  if (!Number.isInteger(page) || page < 1) return sendJson(res, 400, { message: 'page phải là số nguyên >= 1' });
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return sendJson(res, 400, { message: 'limit phải là số nguyên 1..100' });
  const status = url.searchParams.get('status');
  const filter = status ? { status } : {};
  sendJson(res, 200, await orderRepository.findPage(filter, page, limit));
}

async function getById(req, res, params) {
  const order = await orderRepository.findById(params.id);
  if (!order) return notFound(res);
  sendJson(res, 200, order);
}

// Thứ tự: kiểm body -> tìm khách -> đọc product (chép name, price) -> lưu đơn pending -> trừ kho.
async function create(req, res) {
  const body = await readBody(req);
  const error = bodyError(body);
  if (error) return sendJson(res, 400, { message: error });

  const customer = await customerRepository.findById(body.customerId);
  if (!customer) return sendJson(res, 404, { message: 'Không có khách hàng này' }); // MongoDB không có khoá ngoại

  // Giá lấy từ DB, bỏ qua mọi giá client gửi kèm.
  const items = [];
  for (const { productId, quantity } of body.items) {
    const product = await productRepository.findById(productId);
    if (!product) return sendJson(res, 404, { message: `Không có product ${productId}` });
    items.push({ productId: product._id, name: product.name, price: product.price, quantity });
  }
  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  let order;
  try {
    order = await orderRepository.insert({
      code: body.code.trim(),
      customerId: customer._id,
      items,
      total,
      status: 'pending',
      createdAt: new Date(),
    });
  } catch (err) {
    if (err.code === 11000) return sendJson(res, 409, { message: 'Mã đơn đã tồn tại' }); // bấm đặt hàng 2 lần
    throw err;
  }

  // Trừ kho từng món. Thiếu hàng thì trả lại các món đã trừ, xoá đơn, trả 409.
  const deducted = [];
  for (const item of items) {
    if (await productRepository.decreaseStock(item.productId, item.quantity)) {
      deducted.push(item);
      continue;
    }
    for (const d of deducted) await productRepository.increaseStock(d.productId, d.quantity);
    await orderRepository.deleteById(order._id);
    return sendJson(res, 409, { message: `Không đủ hàng: ${item.name}` });
  }

  sendJson(res, 201, order);
}

// PATCH /orders/:id/status { "status": "paid" | "cancelled" } — chỉ đổi được từ pending.
async function changeStatus(req, res, params) {
  const body = await readBody(req);
  const status = body && body.status;
  if (status !== 'paid' && status !== 'cancelled') {
    return sendJson(res, 400, { message: 'status phải là paid hoặc cancelled' });
  }
  const order = await orderRepository.findById(params.id);
  if (!order) return notFound(res);

  if (!(await orderRepository.changeStatus(order._id, 'pending', status))) {
    return sendJson(res, 409, { message: `Đơn đang ở trạng thái ${order.status}, không đổi được` });
  }
  if (status === 'cancelled') {
    for (const item of order.items) await productRepository.increaseStock(item.productId, item.quantity);
  }
  sendJson(res, 200, await orderRepository.findById(params.id));
}

module.exports = { list, getById, create, changeStatus };
