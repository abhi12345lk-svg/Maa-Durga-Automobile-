const dns = require('dns');
const mongoose = require('mongoose');

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {}

let cached = global.mongoose;
if (!cached) {
  cached = global.mongoose = { conn: null, promise: null, lastError: '' };
}

const LOCAL_URI = 'mongodb://127.0.0.1:27017/maa_durga_automobile';

const isLive = () => mongoose.connection.readyState === 1;

const safeError = (err) => String(err?.message || err || 'MongoDB is not ready')
  .replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb://')
  .slice(0, 300);

const connectDB = async () => {
  if (isLive()) {
    cached.conn = mongoose.connection;
    cached.lastError = '';
    return cached.conn;
  }

  // A frozen serverless instance keeps the old resolved promise after Atlas
  // has already dropped the socket. Reuse only a connection that is still opening.
  const state = mongoose.connection.readyState;
  if (state !== 2) {
    cached.conn = null;
    cached.promise = null;
  }

  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const rawUri = (process.env.MONGODB_URI || '').trim().replace(/^['"]|['"]$/g, '');
  const targetUri = rawUri || (isServerless ? null : LOCAL_URI);

  if (!targetUri) {
    cached.lastError = 'MONGODB_URI is not configured.';
    console.error('[Database Error] MONGODB_URI is not configured.');
    return null;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      maxPoolSize: isServerless ? 5 : 50,
      minPoolSize: 0,
      serverSelectionTimeoutMS: isServerless ? 8000 : 10000,
      connectTimeoutMS: isServerless ? 8000 : 10000,
      socketTimeoutMS: 45000,
      family: 4,
    };

    cached.promise = mongoose.connect(targetUri, opts).then((m) => {
      cached.lastError = '';
      console.log(`MongoDB Connected: ${m.connection.host}`);
      return m;
    }).catch((err) => {
      cached.lastError = safeError(err);
      cached.promise = null;
      cached.conn = null;
      console.error(`MongoDB connection error: ${cached.lastError}`);
      throw err;
    });
  }

  try {
    cached.conn = await cached.promise;
    if (!isLive()) {
      cached.lastError = cached.lastError || 'MongoDB socket is not ready.';
      cached.promise = null;
      cached.conn = null;
      return null;
    }
    return cached.conn;
  } catch (err) {
    cached.lastError = safeError(err);
    cached.promise = null;
    cached.conn = null;
    return null;
  }
};

connectDB.getLastError = () => cached.lastError || '';

module.exports = connectDB;
