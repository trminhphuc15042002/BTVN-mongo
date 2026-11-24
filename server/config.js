// Địa chỉ MongoDB và tên database. Đổi sang Atlas chỉ cần đặt biến môi trường MONGO_URL.
// Đọc thêm file .env ở thư mục gốc project (nếu có). Biến môi trường thật vẫn được ưu tiên.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

module.exports = {
  MONGO_URL: process.env.MONGO_URL || 'mongodb://127.0.0.1:27017',
  DB_NAME: process.env.DB_NAME || 'shop',
  PORT: Number(process.env.PORT) || 3000,
};
