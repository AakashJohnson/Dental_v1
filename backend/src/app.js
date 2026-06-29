import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';

import env from './config/env.js';
import { STORAGE_ROOT, ensureStorage } from './config/storage.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.routes.js';
import publicRoutes from './routes/public.routes.js';
import workflowRoutes from './routes/workflows.routes.js';
import collegeRoutes from './routes/colleges.routes.js';
import applicationRoutes from './routes/applications.routes.js';
import documentRoutes from './routes/documents.routes.js';
import inspectionRoutes from './routes/inspections.routes.js';
import aiInspectionRoutes from './routes/aiInspection.routes.js';
import observerRoutes from './routes/observer.routes.js';
import assessorRoutes from './routes/assessor.routes.js';
import ecRoutes from './routes/ec.routes.js';
import governmentRoutes from './routes/government.routes.js';
import complianceRoutes from './routes/compliance.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import notificationRoutes from './routes/notifications.routes.js';
import proformaRoutes from './routes/proforma.routes.js';
import adminRoutes from './routes/admin.routes.js';

ensureStorage();

const app = express();

app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin(origin, cb) {
      // allow same-origin / curl (no origin) and configured frontends
      if (!origin || env.corsOrigin.includes(origin) || env.corsOrigin.includes('*')) return cb(null, true);
      cb(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ extended: true }));
if (env.nodeEnv !== 'test') app.use(morgan('dev'));

// Global, lenient rate limit (auth/upload have their own tighter limits).
app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false }));

// Static file serving for uploaded documents/evidence/reports.
app.use('/files', express.static(STORAGE_ROOT));

app.get('/health', (req, res) => res.json({ success: true, status: 'ok', uptime: process.uptime() }));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api', publicRoutes);
app.use('/api/workflows', workflowRoutes);
app.use('/api/colleges', collegeRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/inspections', inspectionRoutes);
// AI Inspection findings → AI + Observer / Assessor / EC / Government / Compliance stage APIs.
app.use('/api/ai-inspection', aiInspectionRoutes);
app.use('/api/observer', observerRoutes);
app.use('/api/assessor', assessorRoutes);
app.use('/api/ec', ecRoutes);
app.use('/api/government', governmentRoutes);
app.use('/api', complianceRoutes); // /api/deficiency/* and /api/compliance/*
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/proforma', proformaRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
