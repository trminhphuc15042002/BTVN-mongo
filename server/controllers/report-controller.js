const orderRepository = require('../repositories/order-repository');
const { sendJson } = require('../http-utils');

// Lọc theo status nếu có ?status=paid (dùng chung cho 2 báo cáo dưới).
function statusFilter(url) {
  const status = url.searchParams.get('status');
  return status ? { status } : {};
}

async function revenueByCustomer(req, res) {
  sendJson(res, 200, await orderRepository.revenueByCustomer());
}

async function revenueByProduct(req, res) {
  sendJson(res, 200, await orderRepository.revenueByProduct());
}

// Từng đơn: tổng tiền + số product trong đơn.
async function ordersSummary(req, res, params, url) {
  sendJson(res, 200, await orderRepository.ordersSummary(statusFilter(url)));
}

// Phân loại đơn theo tổng tiền: <50k, 50k-100k, trên 100k.
async function ordersByTotalBucket(req, res, params, url) {
  sendJson(res, 200, await orderRepository.ordersByTotalBucket(statusFilter(url)));
}

module.exports = { revenueByCustomer, revenueByProduct, ordersSummary, ordersByTotalBucket };
