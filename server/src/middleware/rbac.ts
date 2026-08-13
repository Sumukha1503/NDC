import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import { UserRole } from '../constants/roles';

export const authorizeRoles = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    if (!allowedRoles.includes(req.user.role as UserRole)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Access restricted for role [${req.user.role}]. Required: [${allowedRoles.join(', ')}].`
      });
    }

    next();
  };
};
