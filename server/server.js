const http = require('http');
const { handleRequest } = require('./router');
const dataSource = require('./data-sources/mongo-data-source');
const { setupDb } = require('./setup-db');
const { PORT } = require('./config');

async function main() {
  await dataSource.connect(); // nối MongoDB xong mới mở port
  await setupDb(); // gắn schema + index (chạy lại an toàn)
  http.createServer(handleRequest).listen(PORT, () => {
    console.log(`Server đang chạy ở http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error('Không khởi động được server:', err.message);
  process.exit(1);
});
