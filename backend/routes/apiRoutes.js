import express from 'express';
import {
  predictWaterQuality,
  batchPredictWaterQuality,
  simulateWaterQuality,
  simulateBatchWaterQuality,
  getHistory,
  getRecord,
  getStationNames,
  deleteRecord
} from '../controllers/predictionController.js';
import {
  getDashboard,
  createWrittenSummary,
  getStation,
  getSummary
} from '../controllers/analyticsController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Prediction Routes (Protected via JWT Authentication Guard)
router.post('/predict', protect, predictWaterQuality);
router.post('/predict/batch', protect, batchPredictWaterQuality);
router.post('/predict/simulate', protect, simulateWaterQuality);
router.post('/predict/batch/simulate', protect, simulateBatchWaterQuality);

// History Routes (Protected)
router.get('/history', protect, getHistory);
router.get('/history/:id', protect, getRecord);
router.get('/stations', protect, getStationNames);
router.delete('/history/:id', protect, deleteRecord);

// Analytics & Aggregation Routes (Protected)
router.get('/analytics/dashboard', protect, getDashboard);
router.get('/analytics/station', protect, getStation);
router.post('/analytics/written-summary', protect, createWrittenSummary);
router.get('/analytics/summary', protect, getSummary);

export default router;
