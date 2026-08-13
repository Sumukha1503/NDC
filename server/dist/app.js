"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
const errorHandler_1 = require("./middleware/errorHandler");
const authRoutes_1 = __importDefault(require("./routes/authRoutes"));
const studentRoutes_1 = __importDefault(require("./routes/studentRoutes"));
const departmentRoutes_1 = __importDefault(require("./routes/departmentRoutes"));
const officerRoutes_1 = __importDefault(require("./routes/officerRoutes"));
const ndcRoutes_1 = __importDefault(require("./routes/ndcRoutes"));
const certificateRoutes_1 = __importDefault(require("./routes/certificateRoutes"));
const verifyRoutes_1 = __importDefault(require("./routes/verifyRoutes"));
const reportRoutes_1 = __importDefault(require("./routes/reportRoutes"));
const auditRoutes_1 = __importDefault(require("./routes/auditRoutes"));
const settingRoutes_1 = __importDefault(require("./routes/settingRoutes"));
dotenv_1.default.config();
const app = (0, express_1.default)();
// Security and middleware
app.use((0, helmet_1.default)({ contentSecurityPolicy: false }));
app.use((0, cors_1.default)({ origin: '*', credentials: true }));
app.use(express_1.default.json({ limit: '15mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '15mb' }));
// Static directory for generated PDF certificates
app.use('/uploads', express_1.default.static(path_1.default.join(__dirname, '../uploads')));
// API v1 Router Registration
app.use('/api/v1/auth', authRoutes_1.default);
app.use('/api/v1/students', studentRoutes_1.default);
app.use('/api/v1/departments', departmentRoutes_1.default);
app.use('/api/v1/officers', officerRoutes_1.default);
app.use('/api/v1/ndc', ndcRoutes_1.default);
app.use('/api/v1/certificates', certificateRoutes_1.default);
app.use('/api/v1/verify', verifyRoutes_1.default);
app.use('/api/v1/reports', reportRoutes_1.default);
app.use('/api/v1/audit-logs', auditRoutes_1.default);
app.use('/api/v1/settings', settingRoutes_1.default);
// Health check endpoint
app.get('/api/v1/health', (req, res) => {
    res.status(200).json({ status: 'OK', system: 'No Due Certificate Management System', time: new Date() });
});
// Global Error Handler
app.use(errorHandler_1.errorHandler);
exports.default = app;
