import AuditLog from '../models/AuditLog';
import { Request } from 'express';

export class AuditService {
  public static async log(
    req: Request | null,
    action: string,
    entityType: string,
    description: string,
    entityId?: any,
    oldValue?: any,
    newValue?: any
  ): Promise<void> {
    try {
      const user = (req as any)?.user;
      const ipAddress = req?.ip || req?.headers['x-forwarded-for']?.toString() || '127.0.0.1';
      const userAgent = req?.headers['user-agent'] || 'API Client';

      await AuditLog.create({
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
    } catch (err) {
      console.error('[AuditService Log Error]:', err);
    }
  }
}
