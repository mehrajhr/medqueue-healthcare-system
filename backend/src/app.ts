import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import authRoutes from './modules/auth/auth.route';
import branchRoutes from './modules/branches/branches.route';
import doctorRoutes from './modules/doctors/doctors.route';
import { errorHandler } from './middlewares/errorHandler';

export const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.get('/health', (_request, response) => response.status(200).json({ status: 'ok', service: 'medqueue-api' }));
app.use('/api/auth', authRoutes);
app.use('/api/branches', branchRoutes);
app.use('/api/doctors', doctorRoutes);
app.use((_req, res) => res.status(404).json({ success: false, message: 'Route not found.' }));
app.use(errorHandler);
