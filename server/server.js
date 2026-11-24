const express = require('express');
const cors = require('cors');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '.env') });
require('dotenv').config(); // Fallback to root .env if present
const connectDB = require('./config/db');

// Initialize MongoDB Connection
connectDB().then(() => {
  const { seedInitialActivityLogs } = require('./services/activityLogger');
  seedInitialActivityLogs().catch(() => {});
});

const apiRouter = require('./routes/apiRouter');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Ensure MongoDB is connected on each request in serverless
app.use(async (req, res, next) => {
  try {
    await connectDB();
  } catch (err) {
    console.error('Database connection middleware error:', err.message);
  }
  next();
});

// Static files for uploaded documents and assets
app.use('/data', express.static(path.join(__dirname, 'data')));

// Root greeting & status
const statusHandler = (req, res) => {
  res.json({
    name: 'Maa Durga Automobile Dealership API',
    status: 'online',
    version: '2.0.0',
    database: require('mongoose').connection.readyState === 1 ? 'connected' : 'connecting',
    documentation: '/api/health'
  });
};

app.get('/', statusHandler);
app.get('/api', statusHandler);

// Mount central API router for all modules
app.use('/api', apiRouter);
app.use('/', apiRouter);

// Central JSON Error Handler
app.use((err, req, res, next) => {
  console.error('API Error:', err.message || err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

if (require.main === module && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚗 Maa Durga Automobile Server running on port ${PORT} [MongoDB Atlas Connected]`);
  });
}

module.exports = app;
