import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import dotenv from 'dotenv';
import { errorHandler } from './middleware/errorHandler';

import authRoutes from './routes/authRoutes';
import studentRoutes from './routes/studentRoutes';
import departmentRoutes from './routes/departmentRoutes';
import officerRoutes from './routes/officerRoutes';
import ndcRoutes from './routes/ndcRoutes';
import certificateRoutes from './routes/certificateRoutes';
import verifyRoutes from './routes/verifyRoutes';
import reportRoutes from './routes/reportRoutes';
import auditRoutes from './routes/auditRoutes';
import settingRoutes from './routes/settingRoutes';
import teachingDepartmentRoutes from './routes/teachingDepartmentRoutes';

dotenv.config();

const app: Application = express();

// Security and middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Static directory for generated PDF certificates
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// API v1 Router Registration
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/students', studentRoutes);
app.use('/api/v1/departments', departmentRoutes);
app.use('/api/v1/officers', officerRoutes);
app.use('/api/v1/ndc', ndcRoutes);
app.use('/api/v1/certificates', certificateRoutes);
app.use('/api/v1/verify', verifyRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/audit-logs', auditRoutes);
app.use('/api/v1/settings', settingRoutes);
app.use('/api/v1/teaching-department', teachingDepartmentRoutes);

// Health check endpoint
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({ status: 'OK', system: 'No Due Certificate Management System', time: new Date() });
});

// Global Error Handler
app.use(errorHandler);

export default app;
