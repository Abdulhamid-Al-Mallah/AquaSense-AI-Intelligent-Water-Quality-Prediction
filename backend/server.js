import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import connectDB from './config/db.js';
import errorHandler from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import apiRoutes from './routes/apiRoutes.js';
import { startPythonPredictor } from './utils/pythonPredictor.js';

// Setup current directory path for ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config({ path: path.join(__dirname, '.env') });

// Initialize Express application
const application = express();

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters in backend/.env.');
}

// Connect to MongoDB Database
connectDB();

// Load the models now, so the first analysis does not wait for Python to start
startPythonPredictor();

// Configure CORS policy (Restricted to authorized client origins)
const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  process.env.FRONTEND_URL
].filter(Boolean);

application.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server) or from allowed list
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS Policy: Access denied from origin ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);
application.use(express.json({ limit: '5mb' }));

// Health Check Endpoint
application.get('/api/health', (request, response) => {
  response.status(200).json({
    success: true,
    message: 'AquaSense AI Backend API is online and operational',
    timestamp: new Date().toISOString()
  });
});

// Mount modular API routes
application.use('/api/auth', authRoutes);
application.use('/api', apiRoutes);

// Catch-all 404 Route Handler
application.use('*', (request, response) => {
  response.status(404).json({
    success: false,
    error: `Cannot find route: ${request.originalUrl}`
  });
});

// Central Error Handling Middleware
application.use(errorHandler);

// Server Listening
const SERVER_PORT = process.env.PORT || 5000;
const serverInstance = application.listen(SERVER_PORT, () => {
  console.log(
    `[AquaSense AI] Backend running in ${process.env.NODE_ENV || 'development'} mode on port ${SERVER_PORT}`
  );
});

// Catch unhandled promise rejections
process.on('unhandledRejection', (unhandledError) => {
  console.error(`[AquaSense AI] Unhandled Rejection: ${unhandledError.message}`);
  serverInstance.close(() => process.exit(1));
});
