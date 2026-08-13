import { Request, Response } from 'express';
import AuditLog from '../models/AuditLog';

export class AuditController {
  public static async getAuditLogs(req: Request, res: Response): Promise<void> {
    try {
      const { action, entityType, search, page = '1', limit = '25' } = req.query;
      const query: any = {};

      if (action) query.action = action;
      if (entityType) query.entityType = entityType;

      if (search) {
        const searchRegex = new RegExp(String(search), 'i');
        query.$or = [{ userName: searchRegex }, { description: searchRegex }, { action: searchRegex }];
      }

      const pageNum = parseInt(String(page), 10);
      const limitNum = parseInt(String(limit), 10);
      const skip = (pageNum - 1) * limitNum;

      const total = await AuditLog.countDocuments(query);
      const logs = await AuditLog.find(query)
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
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}
