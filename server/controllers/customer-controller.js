const customerRepository = require('../repositories/customer-repository');
const { sendJson, readBody } = require('../http-utils');

async function list(req, res) {
  sendJson(res, 200, await customerRepository.findAll());
}

async function create(req, res) {
  const body = await readBody(req);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return sendJson(res, 400, { message: 'Body không phải JSON object hợp lệ' });
  }
  if (typeof body.name !== 'string' || body.name.trim() === '') return sendJson(res, 400, { message: 'name là chuỗi không rỗng' });
  if (typeof body.email !== 'string' || !body.email.includes('@')) return sendJson(res, 400, { message: 'email không hợp lệ' });
  try {
    sendJson(res, 201, await customerRepository.create({ name: body.name.trim(), email: body.email.trim() }));
  } catch (err) {
    if (err.code === 11000) return sendJson(res, 409, { message: 'Email đã tồn tại' });
    throw err;
  }
}

module.exports = { list, create };
