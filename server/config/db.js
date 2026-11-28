const mongoose = require('mongoose');

let isConnected = false;

const LOCAL_URI = 'mongodb://127.0.0.1:27017/maa_durga_automobile';

const connectDB = async () => {
  if (isConnected || mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const targetUri = process.env.MONGODB_URI || (isServerless ? null : LOCAL_URI);

  if (!targetUri) {
    console.error('[Serverless Database Error] MONGODB_URI is not set in Vercel environment variables.');
    return null;
  }

  try {
    const conn = await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    isConnected = true;
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`Error connecting to primary MongoDB (${targetUri}): ${error.message}`);
    
    // Fallback: If primary failed, try alternative (e.g. local if remote, or vice-versa)
    const fallbackUri = targetUri !== LOCAL_URI ? LOCAL_URI : process.env.MONGODB_URI;
    if (fallbackUri && fallbackUri !== targetUri) {
      try {
        console.log(`Attempting fallback MongoDB connection to ${fallbackUri.includes('mongodb+srv') ? 'Atlas Cloud' : 'Local MongoDB'}...`);
        const conn = await mongoose.connect(fallbackUri, {
          serverSelectionTimeoutMS: 5000,
          connectTimeoutMS: 5000,
        });
        isConnected = true;
        console.log(`Fallback MongoDB Connected: ${conn.connection.host}`);
        return conn;
      } catch (fallbackError) {
        console.error(`Fallback MongoDB connection also failed: ${fallbackError.message}`);
      }
    }
    if (!process.env.VERCEL) {
      console.warn('Continuing without active DB connection (will retry on next request)');
    }
  }
};

module.exports = connectDB;
