const productController = require('./controllers/product-controller');
const customerController = require('./controllers/customer-controller');
const orderController = require('./controllers/order-controller');
const reportController = require('./controllers/report-controller');
const logRequest = require('./middlewares/log-request');
const requireToken = require('./middlewares/require-token');
const { sendJson } = require('./http-utils');

const routes = [
  // Day 32: products
  { method: 'GET', path: '/products', middlewares: [], handler: productController.list },
  { method: 'GET', path: '/products/:id', middlewares: [], handler: productController.getById },
  { method: 'POST', path: '/products', middlewares: [requireToken], handler: productController.create },
  { method: 'PUT', path: '/products/:id', middlewares: [requireToken], handler: productController.replace },
  { method: 'PATCH', path: '/products/:id', middlewares: [requireToken], handler: productController.update },
  { method: 'DELETE', path: '/products/:id', middlewares: [requireToken], handler: productController.remove },

  // Day 34: customers, orders, reports
  { method: 'GET', path: '/customers', middlewares: [], handler: customerController.list },
  { method: 'POST', path: '/customers', middlewares: [requireToken], handler: customerController.create },
  { method: 'GET', path: '/orders', middlewares: [], handler: orderController.list },
  { method: 'GET', path: '/orders/:id', middlewares: [], handler: orderController.getById },
  { method: 'POST', path: '/orders', middlewares: [requireToken], handler: orderController.create },
  { method: 'PATCH', path: '/orders/:id/status', middlewares: [requireToken], handler: orderController.changeStatus },
  { method: 'GET', path: '/reports/revenue-by-customer', middlewares: [], handler: reportController.revenueByCustomer },
  { method: 'GET', path: '/reports/revenue-by-product', middlewares: [], handler: reportController.revenueByProduct },
  { method: 'GET', path: '/reports/orders-summary', middlewares: [], handler: reportController.ordersSummary },
  { method: 'GET', path: '/reports/orders-by-total', middlewares: [], handler: reportController.ordersByTotalBucket },
];

function matchPath(routePath, pathname) {
  const routeParts = routePath.split('/');
  const parts = pathname.split('/');
  if (routeParts.length !== parts.length) return null;

  const params = {};
  for (let i = 0; i < routeParts.length; i++) {
    if (routeParts[i].startsWith(':')) {
      params[routeParts[i].slice(1)] = parts[i];
    } else if (routeParts[i] !== parts[i]) {
      return null;
    }
  }
  return params;
}

async function handleRequest(req, res) {
  if (!logRequest(req, res)) return;

  const url = new URL(req.url, 'http://localhost');
  for (const route of routes) {
    if (route.method !== req.method) continue;
    const params = matchPath(route.path, url.pathname);
    if (!params) continue;

    try {
      for (const middleware of route.middlewares) {
        if (!middleware(req, res)) return;
      }
      await route.handler(req, res, params, url);
    } catch (err) {
      console.error(err); // stack trace chỉ đúng file và dòng
      if (!res.headersSent) sendJson(res, 500, { message: 'Lỗi server' });
    }
    return;
  }

  sendJson(res, 404, { message: 'Không tìm thấy route' });
}

module.exports = { handleRequest };
