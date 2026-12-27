const mongoose = require('mongoose');

let memoryServerInstance = null;

const connectDB = async () => {
  const useMemory =
    process.argv.includes('--memory') || process.env.USE_MEMORY_DB === 'true';

  if (useMemory) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServerInstance = await MongoMemoryServer.create();
    const uri = memoryServerInstance.getUri();
    await mongoose.connect(uri);
    console.log(`[DB] Connected to in-memory MongoDB at ${uri}`);
    return { isMemory: true };
  }

  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/helpdesk';
  await mongoose.connect(uri);
  console.log(`[DB] Connected to MongoDB: ${mongoose.connection.host}/${mongoose.connection.name}`);
  return { isMemory: false };
};

const disconnectDB = async () => {
  await mongoose.disconnect();
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
};

module.exports = { connectDB, disconnectDB };
