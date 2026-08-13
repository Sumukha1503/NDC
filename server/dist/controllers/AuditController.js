"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditController = void 0;
const AuditLog_1 = __importDefault(require("../models/AuditLog"));
class AuditController {
    static async getAuditLogs(req, res) {
        try {
            const { action, entityType, search, page = '1', limit = '25' } = req.query;
            const query = {};
            if (action)
                query.action = action;
            if (entityType)
                query.entityType = entityType;
            if (search) {
                const searchRegex = new RegExp(String(search), 'i');
                query.$or = [{ userName: searchRegex }, { description: searchRegex }, { action: searchRegex }];
            }
            const pageNum = parseInt(String(page), 10);
            const limitNum = parseInt(String(limit), 10);
            const skip = (pageNum - 1) * limitNum;
            const total = await AuditLog_1.default.countDocuments(query);
            const logs = await AuditLog_1.default.find(query)
                .populate('userId', 'name email role')
                .sort({ timestamp: -1 })
                .skip(skip)
                .limit(limitNum);
            res.status(200).json({
                success: true,
                data: logs,
                pagination: {
                    total,
                    page: pageNum,
                    limit: limitNum,
                    totalPages: Math.ceil(total / limitNum)
                }
            });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
}
exports.AuditController = AuditController;
