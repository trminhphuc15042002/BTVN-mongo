const { ObjectId } = require('mongodb');
const dataSource = require('../data-sources/mongo-data-source');

const products = () => dataSource.collection('products');

// Trả về null nếu id không hợp lệ: new ObjectId('abc') sẽ ném lỗi.
function toObjectId(id) {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

async function findAll(limit) {
  const cursor = products().find({});
  if (limit) cursor.limit(limit);
  return cursor.toArray(); // find trả cursor, phải toArray()
}

async function findById(id) {
  const _id = toObjectId(id);
  if (!_id) return null;
  return products().findOne({ _id }); // không thấy -> null
}

// Ném lỗi E11000 nếu trùng code (unique index). Controller đổi thành 409.
async function create({ code, name, price, stock }) {
  const doc = { code, name, price, stock };
  const result = await products().insertOne(doc);
  // insertOne chỉ trả { acknowledged, insertedId }, tự ghép product để trả client
  return { _id: result.insertedId, ...doc };
}

async function replace(id, { code, name, price, stock }) {
  const _id = toObjectId(id);
  if (!_id) return null;
  const doc = { code, name, price, stock };
  const result = await products().replaceOne({ _id }, doc);
  if (result.matchedCount === 0) return null;
  return { _id, ...doc };
}

async function update(id, changes) {
  const _id = toObjectId(id);
  if (!_id) return null;
  const result = await products().updateOne({ _id }, { $set: changes }); // bắt buộc có $set
  if (result.matchedCount === 0) return null;
  return products().findOne({ _id });
}

async function remove(id) {
  const _id = toObjectId(id);
  if (!_id) return false;
  const result = await products().deleteOne({ _id });
  return result.deletedCount === 1;
}

// Trừ kho có điều kiện trong MỘT lệnh: chỉ trừ khi còn đủ hàng. _id là ObjectId.
async function decreaseStock(_id, quantity) {
  const result = await products().updateOne({ _id, stock: { $gte: quantity } }, { $inc: { stock: -quantity } });
  return result.modifiedCount === 1;
}

async function increaseStock(_id, quantity) {
  await products().updateOne({ _id }, { $inc: { stock: quantity } });
}

module.exports = { toObjectId, findAll, findById, create, replace, update, remove, decreaseStock, increaseStock };
