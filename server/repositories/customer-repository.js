const { ObjectId } = require('mongodb');
const dataSource = require('../data-sources/mongo-data-source');

const customers = () => dataSource.collection('customers');

async function findAll() {
  return customers().find({}).toArray();
}

async function findById(id) {
  if (!ObjectId.isValid(id)) return null;
  return customers().findOne({ _id: new ObjectId(id) });
}

async function create({ name, email }) {
  const doc = { name, email };
  const result = await customers().insertOne(doc);
  return { _id: result.insertedId, ...doc };
}

module.exports = { findAll, findById, create };
