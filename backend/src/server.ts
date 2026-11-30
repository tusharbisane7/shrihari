
import 'dotenv/config';

import express, { Request, Response } from 'express';
import cors from 'cors';
import http from 'http';
import dns from 'node:dns';
import { Server } from 'socket.io';

import { connectDB } from './config/db.js';
import { apiRouter } from './modules/index.js';

// =====================================================
// DNS CONFIGURATION
// =====================================================

try {
  dns.setServers(['8.8.8.8', '8.8.4.4']);
  console.log('Custom DNS configured: Google DNS');
} catch (error) {
  console.error('DNS configuration failed:', error);
}

// =====================================================
// APP INITIALIZATION
// =====================================================

const app = express();
const server = http.createServer(app);

const PORT = Number(process.env.PORT || 5000);

// =====================================================
// CORS CONFIGURATION
// =====================================================

const configuredOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL
      .split(',')
      .map((url) => url.trim().replace(/\/$/, ''))
  : [];

const allowedOrigins = [
  'https://shruhariqr.netlify.app',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  ...configuredOrigins,
].filter(
  (origin, index, origins) => origins.indexOf(origin) === index
);

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow requests without an Origin header
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    console.warn(`CORS blocked origin: ${origin}`);

    callback(
      new Error(`Origin ${origin} is not allowed by CORS`)
    );
  },

  credentials: true,

  methods: [
    'GET',
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
    'OPTIONS',
  ],

  // Admin JWT is sent separately from customer Authorization tokens.
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Admin-Token',
  ],
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

// =====================================================
// BODY PARSERS
// =====================================================

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// =====================================================
// ROOT ROUTE
// =====================================================

app.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to Shri Hari Satvik Aahar Kendra API',
    service: 'SHRI HARI API',
    status: 'running',
    frontend: 'https://shruhariqr.netlify.app',
    health: '/health',
    api: '/api',
    timestamp: new Date().toISOString(),
  });
});

// =====================================================
// HEALTH CHECK
// =====================================================

app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    ok: true,
    service: 'qr-dine-api',
    status: 'running',
    timestamp: new Date().toISOString(),
  });
});

// =====================================================
// API ROUTES
// =====================================================

app.use('/api', apiRouter);

// =====================================================
// SOCKET.IO
// =====================================================

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: [
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
    ],
    credentials: true,
  },
});

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on('join-order', (orderId: string) => {
    if (typeof orderId !== 'string' || !orderId.trim()) {
      return;
    }

    socket.join(`order:${orderId}`);
  });

  socket.on('leave-order', (orderId: string) => {
    if (typeof orderId !== 'string' || !orderId.trim()) {
      return;
    }

    socket.leave(`order:${orderId}`);
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

app.set('io', io);

// =====================================================
// SERVER STARTUP
// =====================================================

async function startServer() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error(
        'MONGODB_URI is missing in environment variables'
      );
    }

    console.log('Checking MongoDB DNS resolution...');

    await new Promise<void>((resolve, reject) => {
      dns.resolveSrv(
        '_mongodb._tcp.cluster0.jofdndd.mongodb.net',
        (error, addresses) => {
          if (error) {
            reject(error);
            return;
          }

          console.log(
            'MongoDB SRV records resolved:',
            addresses
          );

          resolve();
        }
      );
    });

    console.log('Connecting to MongoDB...');

    await connectDB();

    server.listen(PORT, '0.0.0.0', () => {
      console.log('====================================');
      console.log('SHRI HARI BACKEND STARTED');
      console.log('====================================');

      console.log(`Port: ${PORT}`);
      console.log('Frontend: https://shruhariqr.netlify.app');
      console.log('Root: https://shrihari-q74s.onrender.com/');
      console.log('Health: https://shrihari-q74s.onrender.com/health');
      console.log('API: https://shrihari-q74s.onrender.com/api');

      console.log('Allowed Origins:');

      allowedOrigins.forEach((origin) => {
        console.log(`- ${origin}`);
      });

      console.log('CORS: Enabled');
      console.log('DNS: Connected');
      console.log('MongoDB: Connected');
      console.log('Socket.IO: Enabled');

      console.log('Admin authentication: Configure via environment variables');

      console.log('====================================');
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : String(error);

    console.error('====================================');
    console.error('SHRI HARI DATABASE CONNECTION FAILED');
    console.error('====================================');

    console.error(message);
    console.error(
      'Check DNS, MongoDB URI and Atlas Network Access.'
    );
    console.error(
      'Backend will NOT start without the database.'
    );

    console.error('====================================');

    process.exit(1);
  }
}

startServer();

// =====================================================
// GRACEFUL SHUTDOWN
// =====================================================

async function shutdown(signal: string) {
  console.log(
    `${signal} received. Shutting down SHRI HARI...`
  );

  io.close(() => {
    console.log('SHRI HARI server stopped.');
    process.exit(0);
  });

  setTimeout(() => {
    console.error('Forced shutdown.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
