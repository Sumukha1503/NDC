import { Request, Response } from 'express';
import Setting from '../models/Setting';
import { AuditService } from '../services/AuditService';
import { AuthRequest } from '../middleware/auth';

export class SettingController {
  public static async getSettings(req: Request, res: Response): Promise<void> {
    try {
      let settings = await Setting.findOne();
      if (!settings) {
        settings = await Setting.create({});
      }
      res.status(200).json({ success: true, data: settings });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async updateSettings(req: AuthRequest, res: Response): Promise<void> {
    try {
      let settings = await Setting.findOne();
      if (!settings) {
        settings = new Setting();
      }

      const oldData = { ...settings.toObject() };
      const fields = [
        'collegeName',
        'collegeAddress',
        'collegeLogoUrl',
        'certificateTitle',
        'certificateStatement',
        'certificatePrefix',
        'signatoryName',
        'signatoryDesignation',
        'footerText',
        'eligibleBatches',
        'eligibleYears'
      ];

      fields.forEach((field) => {
        if (req.body[field] !== undefined) {
          (settings as any)[field] = req.body[field];
        }
      });

      await settings.save();

      await AuditService.log(req, 'SETTINGS_UPDATED', 'Setting', 'Updated system settings and certificate template config.', settings._id, oldData, settings.toObject());

      res.status(200).json({ success: true, message: 'Settings updated successfully.', data: settings });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}
