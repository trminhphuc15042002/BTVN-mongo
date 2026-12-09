const fs = require('fs');
const path = require('path');
const multer = require('multer');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const MAX_SIZE = 1024 * 1024; // 1MB
// Đuôi file lấy theo mimetype, không lấy theo tên file client gửi: express.static đoán Content-Type theo đuôi.
const EXTENSIONS = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${EXTENSIONS[file.mimetype]}`);
  },
});

function fileFilter(req, file, cb) {
  if (!EXTENSIONS[file.mimetype]) {
    const err = new Error('Chỉ nhận ảnh png, jpg, webp hoặc gif');
    err.status = 400;
    cb(err);
    return;
  }
  cb(null, true);
}

const uploadImage = multer({ storage, fileFilter, limits: { fileSize: MAX_SIZE } }).single('image');

module.exports = { uploadImage, UPLOAD_DIR };
