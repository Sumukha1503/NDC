"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditService = void 0;
const AuditLog_1 = __importDefault(require("../models/AuditLog"));
class AuditService {
    static async log(req, action, entityType, description, entityId, oldValue, newValue) {
        try {
            const user = req?.user;
            const ipAddress = req?.ip || req?.headers['x-forwarded-for']?.toString() || '127.0.0.1';
            const userAgent = req?.headers['user-agent'] || 'API Client';
            await AuditLog_1.default.create({
                userId: user ? user._id : undefined,
                userName: user ? user.name : 'SYSTEM',
                role: user ? user.role : 'SYSTEM',
                action,
                entityType,
                entityId,
                oldValue,
                newValue,
                description,
                ipAddress,
                userAgent,
                timestamp: new Date()
            });
        }
        catch (err) {
            console.error('[AuditService Log Error]:', err);
        }
    }
}
exports.AuditService = AuditService;
