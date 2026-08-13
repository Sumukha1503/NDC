"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SettingController = void 0;
const Setting_1 = __importDefault(require("../models/Setting"));
const AuditService_1 = require("../services/AuditService");
class SettingController {
    static async getSettings(req, res) {
        try {
            let settings = await Setting_1.default.findOne();
            if (!settings) {
                settings = await Setting_1.default.create({});
            }
            res.status(200).json({ success: true, data: settings });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async updateSettings(req, res) {
        try {
            let settings = await Setting_1.default.findOne();
            if (!settings) {
                settings = new Setting_1.default();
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
                    settings[field] = req.body[field];
                }
            });
            await settings.save();
            await AuditService_1.AuditService.log(req, 'SETTINGS_UPDATED', 'Setting', 'Updated system settings and certificate template config.', settings._id, oldData, settings.toObject());
            res.status(200).json({ success: true, message: 'Settings updated successfully.', data: settings });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
}
exports.SettingController = SettingController;
