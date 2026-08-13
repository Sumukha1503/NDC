"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OfficerController = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const ClearanceOfficer_1 = __importDefault(require("../models/ClearanceOfficer"));
const User_1 = __importDefault(require("../models/User"));
const roles_1 = require("../constants/roles");
const AuditService_1 = require("../services/AuditService");
class OfficerController {
    static async getAllOfficers(req, res) {
        try {
            const officers = await ClearanceOfficer_1.default.find().populate('departmentIds').sort({ name: 1 });
            res.status(200).json({ success: true, data: officers });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async getOfficerById(req, res) {
        try {
            const officer = await ClearanceOfficer_1.default.findById(req.params.id).populate('departmentIds');
            if (!officer) {
                res.status(404).json({ success: false, message: 'Clearance officer not found.' });
                return;
            }
            res.status(200).json({ success: true, data: officer });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async createOfficer(req, res) {
        try {
            const { employeeId, name, email, departmentIds, role } = req.body;
            const formattedEmpId = String(employeeId).toUpperCase().trim();
            const formattedEmail = String(email).toLowerCase().trim();
            const existingOfficer = await ClearanceOfficer_1.default.findOne({
                $or: [{ employeeId: formattedEmpId }, { email: formattedEmail }]
            });
            if (existingOfficer) {
                res.status(400).json({ success: false, message: `Officer with Employee ID [${formattedEmpId}] or Email [${formattedEmail}] already exists.` });
                return;
            }
            const defaultHash = await bcryptjs_1.default.hash('Officer@123', 10);
            const userRole = role === 'HOD' ? roles_1.UserRole.HOD : roles_1.UserRole.DEPARTMENT_OFFICER;
            // Create associated User account first
            const user = await User_1.default.create({
                email: formattedEmail,
                passwordHash: defaultHash,
                role: userRole,
                name,
                departmentId: Array.isArray(departmentIds) && departmentIds.length > 0 ? departmentIds[0] : undefined,
                isActive: true
            });
            const officer = await ClearanceOfficer_1.default.create({
                userId: user._id,
                employeeId: formattedEmpId,
                name,
                email: formattedEmail,
                departmentIds: departmentIds || [],
                isActive: true
            });
            user.associatedOfficerId = officer._id;
            await user.save();
            await AuditService_1.AuditService.log(req, 'OFFICER_CREATED', 'ClearanceOfficer', `Created officer [${officer.employeeId}] - ${officer.name}.`, officer._id);
            res.status(201).json({ success: true, message: 'Officer created successfully.', data: officer });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async updateOfficer(req, res) {
        try {
            const { name, email, departmentIds, isActive, role } = req.body;
            const officer = await ClearanceOfficer_1.default.findById(req.params.id);
            if (!officer) {
                res.status(404).json({ success: false, message: 'Officer not found.' });
                return;
            }
            const oldData = { ...officer.toObject() };
            if (name)
                officer.name = name;
            if (email)
                officer.email = email.toLowerCase().trim();
            if (departmentIds)
                officer.departmentIds = departmentIds;
            if (isActive !== undefined)
                officer.isActive = isActive;
            await officer.save();
            // Sync User record
            const user = await User_1.default.findById(officer.userId);
            if (user) {
                if (name)
                    user.name = name;
                if (email)
                    user.email = email.toLowerCase().trim();
                if (role)
                    user.role = role === 'HOD' ? roles_1.UserRole.HOD : roles_1.UserRole.DEPARTMENT_OFFICER;
                if (isActive !== undefined)
                    user.isActive = isActive;
                if (Array.isArray(departmentIds) && departmentIds.length > 0) {
                    user.departmentId = departmentIds[0];
                }
                await user.save();
            }
            await AuditService_1.AuditService.log(req, 'OFFICER_UPDATED', 'ClearanceOfficer', `Updated officer details for [${officer.employeeId}].`, officer._id, oldData, officer.toObject());
            res.status(200).json({ success: true, message: 'Officer updated successfully.', data: officer });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async deleteOfficer(req, res) {
        try {
            const officer = await ClearanceOfficer_1.default.findByIdAndDelete(req.params.id);
            if (!officer) {
                res.status(404).json({ success: false, message: 'Officer not found.' });
                return;
            }
            await User_1.default.deleteOne({ _id: officer.userId });
            await AuditService_1.AuditService.log(req, 'OFFICER_DELETED', 'ClearanceOfficer', `Deleted officer [${officer.employeeId}].`, officer._id);
            res.status(200).json({ success: true, message: 'Officer deleted successfully.' });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
}
exports.OfficerController = OfficerController;
