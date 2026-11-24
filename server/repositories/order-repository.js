const { ObjectId } = require('mongodb');
const dataSource = require('../data-sources/mongo-data-source');

const orders = () => dataSource.collection('orders');

// Danh sách có phân trang: trả kèm tổng số đơn để client biết còn bao nhiêu trang.
async function findPage(filter, page, limit) {
  const total = await orders().countDocuments(filter);
  const items = await orders()
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .toArray();
  return { total, page, limit, totalPages: Math.ceil(total / limit), items };
}

async function findById(id) {
  if (!ObjectId.isValid(id)) return null;
  return orders().findOne({ _id: new ObjectId(id) });
}

// Ném lỗi E11000 nếu trùng code (unique index). Controller đổi thành 409.
async function insert(order) {
  const result = await orders().insertOne(order);
  return { _id: result.insertedId, ...order };
}

async function deleteById(_id) {
  await orders().deleteOne({ _id });
}

// Chỉ đổi khi đơn đang ở trạng thái `from`. Trả true nếu đổi được.
async function changeStatus(_id, from, to) {
  const result = await orders().updateOne({ _id, status: from }, { $set: { status: to } });
  return result.modifiedCount === 1;
}

// Báo cáo từng đơn: tổng tiền và đơn đó có bao nhiêu product.
function ordersSummary(filter = {}) {
  return orders()
    .aggregate([
      { $match: filter },
      { $addFields: { soProduct: { $size: '$items' } } },
      { $project: { _id: 0, code: 1, customerId: 1, status: 1, total: 1, soProduct: 1, createdAt: 1 } },
      { $sort: { createdAt: -1 } },
    ])
    .toArray();
}

// Phân loại đơn theo tổng tiền: <50k, 50k-100k, trên 100k.
// $bucket lấy cận dưới, loại cận trên ([a, b)), nên muốn 100.000 nằm ở nhóm giữa
// thì cận trên phải là 100.001 (total là số nguyên).
function ordersByTotalBucket(filter = {}) {
  return orders()
    .aggregate([
      { $match: filter },
      {
        $bucket: {
          groupBy: '$total',
          boundaries: [0, 50000, 100001],
          default: 'trên 100k',
          output: { soDon: { $sum: 1 }, doanhThu: { $sum: '$total' } },
        },
      },
      { $project: { _id: 0, nhom: '$_id', soDon: 1, doanhThu: 1 } },
      { $sort: { nhom: 1 } },
    ])
    .toArray();
}

// Báo cáo doanh thu từng khách, chỉ tính đơn đã trả tiền.
function revenueByCustomer() {
  return orders()
    .aggregate([
      { $match: { status: 'paid' } },
      { $group: { _id: '$customerId', revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
      { $sort: { revenue: -1 } },
      { $lookup: { from: 'customers', localField: '_id', foreignField: '_id', as: 'customer' } },
      { $unwind: '$customer' },
      { $project: { _id: 0, customerId: '$_id', name: '$customer.name', email: '$customer.email', revenue: 1, orders: 1 } },
    ])
    .toArray();
}

// Báo cáo doanh thu từng sản phẩm: $unwind tách mỗi món thành một document.
function revenueByProduct() {
  return orders()
    .aggregate([
      { $match: { status: 'paid' } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productId',
          name: { $first: '$items.name' },
          quantity: { $sum: '$items.quantity' },
          revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        },
      },
      { $sort: { revenue: -1 } },
      { $project: { _id: 0, productId: '$_id', name: 1, quantity: 1, revenue: 1 } },
    ])
    .toArray();
}

module.exports = {
  findPage,
  findById,
  insert,
  deleteById,
  changeStatus,
  ordersSummary,
  ordersByTotalBucket,
  revenueByCustomer,
  revenueByProduct,
};
