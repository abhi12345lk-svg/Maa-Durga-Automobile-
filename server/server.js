const express = require('express');
const cors = require('cors');
const path = require('path');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.join(__dirname, '.env') });
require('dotenv').config(); // Fallback to root .env if present
const connectDB = require('./config/db');

// Initialize MongoDB Connection & Startup Services (only for traditional standalone server, not serverless cold start)
const isServerlessRuntime = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
if (!isServerlessRuntime) {
  connectDB().then(async () => {
    const { seedInitialActivityLogs } = require('./services/activityLogger');
    seedInitialActivityLogs().catch(() => {});

    const { runStartupRecoveryCheck } = require('./services/restoreRecoveryService');
    const { MODEL_REGISTRY } = require('./controllers/backupController');
    try {
      await runStartupRecoveryCheck(MODEL_REGISTRY);
    } catch (recErr) {
      console.error('Startup recovery check error:', recErr.message);
    }
  }).catch(err => {
    console.warn('Initial MongoDB connection deferred:', err.message);
  });
}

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

    const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
    const reqPath = req.path || '';
    const isHealth = reqPath === '/health' || reqPath.endsWith('/health');
    if (isServerless && mongoose.connection.readyState !== 1 && !isHealth) {
      const uri = (process.env.MONGODB_URI || '').trim();
      if (!uri || uri.includes('127.0.0.1') || uri.includes('localhost')) {
        return res.status(503).json({
          error: 'Database not connected: MONGODB_URI is missing in Vercel Environment Variables. Please add your MongoDB Atlas connection string in Vercel Project Settings > Environment Variables, then redeploy.'
        });
      }
      const reason = connectDB.getLastError();
      const blockedByAtlas = /whitelist|ip address|not allowed to connect/i.test(reason);
      return res.status(503).json({
        error: blockedByAtlas
          ? 'Database connection failed: this server is blocked by MongoDB Atlas Network Access. Add 0.0.0.0/0 in Atlas, then retry.'
          : `Database connection failed: ${reason || 'MongoDB socket dropped. Retry the connection.'}`
      });
    }

    next();
  } catch (err) {
    console.error('Database connection middleware error:', err.message);
    next(err);
  }
});

// ============================================================================
// SECURITY GUARD: Prevent path traversal, backup leaks & sensitive file access
// ============================================================================
app.use((req, res, next) => {
  const rawUrl = req.url || '';
  const rawPath = req.path || '';

  // 1. Detect and reject path traversal attempts (e.g. .., %2e%2e, %2f, %5c)
  if (
    rawUrl.includes('..') ||
    /%2e%2e/i.test(rawUrl) ||
    /(\.\.[\/\\])/.test(rawUrl)
  ) {
    return res.status(403).json({ error: 'Access Forbidden: Invalid path traversal attempt.' });
  }

  // 2. Reject any attempt to directly access backups, safeguards, journals, or server storage
  const decodedPath = decodeURIComponent(rawPath).toLowerCase();
  if (
    decodedPath.startsWith('/data/backups') ||
    decodedPath.startsWith('/backups') ||
    decodedPath.startsWith('/storage') ||
    decodedPath.includes('safeguard') ||
    decodedPath.includes('restore_journal') ||
    (decodedPath.startsWith('/data/') && decodedPath.endsWith('.json'))
  ) {
    return res.status(403).json({
      error: 'Access Forbidden: Direct static access to backup and safeguard storage is prohibited.'
    });
  }

  next();
});

// Explicit Static File Routes (Only public uploads and vehicle documents, never private storage)
const fs = require('fs');
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const documentsPath = isServerless ? path.join('/tmp', 'documents') : path.join(__dirname, 'data', 'documents');
const uploadsPath = isServerless ? path.join('/tmp', 'uploads') : path.join(__dirname, 'data', 'uploads');
try {
  if (!fs.existsSync(documentsPath)) fs.mkdirSync(documentsPath, { recursive: true });
} catch (e) {}
try {
  if (!fs.existsSync(uploadsPath)) fs.mkdirSync(uploadsPath, { recursive: true });
} catch (e) {}

app.use('/data/documents', express.static(documentsPath));
app.use('/data/uploads', express.static(uploadsPath));

// Root greeting & status
const statusHandler = (req, res) => {
  res.json({
    name: 'Maa Durga Automobile Dealership API',
    status: 'online',
    version: '2.0.0',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'connecting',
    documentation: '/api/health'
  });
};

// Mount central API router for all modules
app.use('/api', apiRouter);

// Serve static client build if present (Desktop ERP / Standalone Offline mode)
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistPath) && !process.env.VERCEL) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/data')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  // Fallback root greeting & status if client build is absent
  app.get('/', statusHandler);
  app.get('/api', statusHandler);
  app.use('/', apiRouter);
}

// Central JSON Error Handler
app.use((err, req, res, next) => {
  console.error('API Error:', err.message || err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

if (require.main === module && !process.env.VERCEL) {
  const HOST = '127.0.0.1';
  const server = app.listen(PORT, HOST, () => {
    console.log(`🚗 Maa Durga Automobile Server running on http://${HOST}:${PORT} [MongoDB Atlas Connected]`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[Fatal] Port ${PORT} is already in use on ${HOST}. Exiting to prevent conflict.`);
      process.exit(2);
    } else {
      console.error('[Fatal] Server listen error:', err);
      process.exit(1);
    }
  });
}

module.exports = app;
