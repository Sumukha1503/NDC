"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DepartmentController = void 0;
const ClearanceDepartment_1 = __importDefault(require("../models/ClearanceDepartment"));
const AuditService_1 = require("../services/AuditService");
class DepartmentController {
    static async getAllDepartments(req, res) {
        try {
            const departments = await ClearanceDepartment_1.default.find().sort({ displayOrder: 1, name: 1 });
            res.status(200).json({ success: true, data: departments });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async getDepartmentById(req, res) {
        try {
            const department = await ClearanceDepartment_1.default.findById(req.params.id);
            if (!department) {
                res.status(404).json({ success: false, message: 'Department not found.' });
                return;
            }
            res.status(200).json({ success: true, data: department });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async createDepartment(req, res) {
        try {
            const { name, code, description, requiresClearance, displayOrder } = req.body;
            const formattedCode = String(code).toUpperCase().trim();
            const existing = await ClearanceDepartment_1.default.findOne({
                $or: [{ name: name.trim() }, { code: formattedCode }]
            });
            if (existing) {
                res.status(400).json({ success: false, message: `Department with name [${name}] or code [${formattedCode}] already exists.` });
                return;
            }
            const department = await ClearanceDepartment_1.default.create({
                name: name.trim(),
                code: formattedCode,
                description: description || '',
                requiresClearance: requiresClearance !== undefined ? requiresClearance : true,
                displayOrder: displayOrder !== undefined ? parseInt(displayOrder, 10) : 0,
                isActive: true
            });
            await AuditService_1.AuditService.log(req, 'DEPARTMENT_CREATED', 'ClearanceDepartment', `Created department [${department.code}] - ${department.name}.`, department._id);
            res.status(201).json({ success: true, message: 'Department created successfully.', data: department });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async updateDepartment(req, res) {
        try {
            const { name, code, description, requiresClearance, displayOrder, isActive } = req.body;
            const department = await ClearanceDepartment_1.default.findById(req.params.id);
            if (!department) {
                res.status(404).json({ success: false, message: 'Department not found.' });
                return;
            }
            const oldData = { ...department.toObject() };
            if (name)
                department.name = name.trim();
            if (code)
                department.code = String(code).toUpperCase().trim();
            if (description !== undefined)
                department.description = description;
            if (requiresClearance !== undefined)
                department.requiresClearance = requiresClearance;
            if (displayOrder !== undefined)
                department.displayOrder = parseInt(displayOrder, 10);
            if (isActive !== undefined)
                department.isActive = isActive;
            await department.save();
            await AuditService_1.AuditService.log(req, 'DEPARTMENT_UPDATED', 'ClearanceDepartment', `Updated department [${department.code}].`, department._id, oldData, department.toObject());
            res.status(200).json({ success: true, message: 'Department updated successfully.', data: department });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async toggleDepartmentStatus(req, res) {
        try {
            const department = await ClearanceDepartment_1.default.findById(req.params.id);
            if (!department) {
                res.status(404).json({ success: false, message: 'Department not found.' });
                return;
            }
            department.isActive = !department.isActive;
            await department.save();
            await AuditService_1.AuditService.log(req, 'DEPARTMENT_STATUS_TOGGLED', 'ClearanceDepartment', `Toggled department [${department.code}] active state to ${department.isActive}.`, department._id);
            res.status(200).json({ success: true, message: `Department status updated to ${department.isActive ? 'Active' : 'Inactive'}.`, data: department });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
}
exports.DepartmentController = DepartmentController;
