// Day 34: gắn $jsonSchema vào collection và tạo unique index. Chạy: npm run setup
// Chạy lại nhiều lần cũng an toàn (collection có rồi thì dùng collMod).
const dataSource = require('./data-sources/mongo-data-source');

const schemas = {
  products: {
    bsonType: 'object',
    required: ['name', 'price', 'stock'],
    properties: {
      code: { bsonType: 'string', minLength: 1 },
      name: { bsonType: 'string', minLength: 1 },
      price: { bsonType: 'int', minimum: 0 },
      stock: { bsonType: 'int', minimum: 0 },
    },
  },
  customers: {
    bsonType: 'object',
    required: ['name', 'email'],
    properties: {
      name: { bsonType: 'string', minLength: 1 },
      email: { bsonType: 'string' },
    },
  },
  orders: {
    bsonType: 'object',
    required: ['code', 'customerId', 'items', 'total', 'status', 'createdAt'],
    properties: {
      code: { bsonType: 'string', minLength: 1 },
      customerId: { bsonType: 'objectId' },
      items: {
        bsonType: 'array',
        minItems: 1,
        items: {
          bsonType: 'object',
          required: ['productId', 'name', 'price', 'quantity'],
          properties: {
            productId: { bsonType: 'objectId' },
            name: { bsonType: 'string' },
            price: { bsonType: 'int', minimum: 0 },
            quantity: { bsonType: 'int', minimum: 1 },
          },
        },
      },
      total: { bsonType: 'int', minimum: 0 },
      status: { enum: ['pending', 'paid', 'cancelled'] },
      createdAt: { bsonType: 'date' },
    },
  },
};

async function setupDb() {
  const db = await dataSource.connect();
  const existing = (await db.listCollections().toArray()).map((c) => c.name);

  for (const [name, $jsonSchema] of Object.entries(schemas)) {
    if (existing.includes(name)) {
      await db.command({ collMod: name, validator: { $jsonSchema } });
    } else {
      await db.createCollection(name, { validator: { $jsonSchema } });
    }
  }

  await db.collection('orders').createIndex({ code: 1 }, { unique: true });
  await db.collection('customers').createIndex({ email: 1 }, { unique: true });
  // Mã sản phẩm (SKU) không được trùng. sparse: document cũ chưa có code vẫn hợp lệ.
  await db.collection('products').createIndex({ code: 1 }, { unique: true, sparse: true });
  // Danh sách đơn lọc theo status và sắp theo createdAt.
  await db.collection('orders').createIndex({ status: 1, createdAt: -1 });
}

module.exports = { setupDb };

if (require.main === module) {
  setupDb()
    .then(() => console.log('Đã gắn schema và index'))
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => dataSource.close());
}
