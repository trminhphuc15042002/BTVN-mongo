const { MongoClient } = require('mongodb');
const { MONGO_URL, DB_NAME } = require('../config');

let client;
let db;

async function connect() {
  if (db) return db;
  client = new MongoClient(MONGO_URL);
  await client.connect();
  db = client.db(DB_NAME);
  return db;
}

function collection(name) {
  if (!db) throw new Error('Chưa connect() tới MongoDB');
  return db.collection(name);
}

async function close() {
  if (client) await client.close();
  client = undefined;
  db = undefined;
}

module.exports = { connect, collection, close };
