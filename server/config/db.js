const mongoose = require('mongoose');

let cached = global.mongoose;
if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

const LOCAL_URI = 'mongodb://127.0.0.1:27017/maa_durga_automobile';

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }
  
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const targetUri = process.env.MONGODB_URI || (isServerless ? null : LOCAL_URI);

  if (!targetUri) {
    console.error('[Database Error] MONGODB_URI is not configured.');
    return null;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      maxPoolSize: isServerless ? 3 : 50,
      minPoolSize: 0,
      serverSelectionTimeoutMS: isServerless ? 20000 : 10000,
      connectTimeoutMS: isServerless ? 20000 : 10000,
      socketTimeoutMS: 30000,
    };

    const connectWithRetry = async () => {
      try {
        const m = await mongoose.connect(targetUri, opts);
        console.log(`MongoDB Connected: ${m.connection.host}`);
        return m;
      } catch (err) {
        if (isServerless) {
          console.warn(`MongoDB cold-start retry after error: ${err.message}`);
          await new Promise(r => setTimeout(r, 800));
          const m2 = await mongoose.connect(targetUri, opts);
          console.log(`MongoDB Connected (retry): ${m2.connection.host}`);
          return m2;
        }
        throw err;
      }
    };

    cached.promise = connectWithRetry().catch(err => {
      console.error(`MongoDB connection error: ${err.message}`);
      cached.promise = null;
      throw err;
    });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (err) {
    cached.promise = null;
    cached.conn = null;
    return null;
  }
};

module.exports = connectDB;
