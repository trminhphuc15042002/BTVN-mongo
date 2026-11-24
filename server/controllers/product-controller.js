const productRepository = require('../repositories/product-repository');
const { sendJson, readBody } = require('../http-utils');

const isInt = (v) => Number.isInteger(v) && v >= 0;
const isCode = (v) => typeof v === 'string' && v.trim() !== '';

// Kiểm body. requireAll = true cho POST/PUT (đủ code, name, price), false cho PATCH.
function bodyError(body, requireAll) {
  if (body === undefined) return 'Body không phải JSON hợp lệ';
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return 'Body phải là một object';
  if ((requireAll || 'code' in body) && !isCode(body.code)) return 'code (mã sản phẩm) là chuỗi không rỗng';
  if ((requireAll || 'name' in body) && (typeof body.name !== 'string' || body.name.trim() === '')) return 'name là chuỗi không rỗng';
  if ((requireAll || 'price' in body) && !isInt(body.price)) return 'price phải là số nguyên >= 0';
  if ('stock' in body && !isInt(body.stock)) return 'stock phải là số nguyên >= 0';
}

const notFound = (res) => sendJson(res, 404, { message: 'Không có product này' });

// Trùng code thì unique index ném E11000 -> 409, không để rơi xuống 500.
async function save(res, run) {
  try {
    return await run();
  } catch (err) {
    if (err.code === 11000) {
      sendJson(res, 409, { message: 'Mã sản phẩm (code) đã tồn tại' });
      return undefined;
    }
    throw err;
  }
}

async function list(req, res, params, url) {
  const limit = Number(url.searchParams.get('limit'));
  sendJson(res, 200, await productRepository.findAll(limit > 0 ? limit : undefined));
}

async function getById(req, res, params) {
  const product = await productRepository.findById(params.id); // id giữ nguyên là string
  if (!product) return notFound(res);
  sendJson(res, 200, product);
}

async function create(req, res) {
  const body = await readBody(req);
  const error = bodyError(body, true);
  if (error) return sendJson(res, 400, { message: error });
  const product = await save(res, () =>
    productRepository.create({
      code: body.code.trim(),
      name: body.name.trim(),
      price: body.price,
      stock: body.stock ?? 0,
    }),
  );
  if (!product) return; // save() đã trả 409
  sendJson(res, 201, product);
}

async function replace(req, res, params) {
  const body = await readBody(req);
  const error = bodyError(body, true);
  if (error) return sendJson(res, 400, { message: error });
  const product = await save(res, () =>
    productRepository.replace(params.id, {
      code: body.code.trim(),
      name: body.name.trim(),
      price: body.price,
      stock: body.stock ?? 0,
    }),
  );
  if (product === undefined) return; // 409
  if (!product) return notFound(res);
  sendJson(res, 200, product);
}

async function update(req, res, params) {
  const body = await readBody(req);
  const error = bodyError(body, false);
  if (error) return sendJson(res, 400, { message: error });
  // Chỉ nhận field cho phép; _id không bao giờ đổi
  const changes = {};
  for (const key of ['code', 'name', 'price', 'stock']) if (key in body) changes[key] = body[key];
  if (Object.keys(changes).length === 0) return sendJson(res, 400, { message: 'Không có field nào để sửa' });
  const product = await save(res, () => productRepository.update(params.id, changes));
  if (product === undefined) return; // 409
  if (!product) return notFound(res);
  sendJson(res, 200, product);
}

async function remove(req, res, params) {
  const removed = await productRepository.remove(params.id);
  if (!removed) return notFound(res);
  res.writeHead(204);
  res.end();
}

module.exports = { list, getById, create, replace, update, remove };
