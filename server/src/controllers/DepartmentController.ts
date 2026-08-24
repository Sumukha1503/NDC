import { Request, Response } from 'express';
import ClearanceDepartment from '../models/ClearanceDepartment';
import { AuditService } from '../services/AuditService';
import { AuthRequest } from '../middleware/auth';

export class DepartmentController {
  public static async getAllDepartments(req: Request, res: Response): Promise<void> {
    try {
      const departments = await ClearanceDepartment.find().sort({ displayOrder: 1, name: 1 });
      res.status(200).json({ success: true, data: departments });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async getDepartmentById(req: Request, res: Response): Promise<void> {
    try {
      const department = await ClearanceDepartment.findById(req.params.id);
      if (!department) {
        res.status(404).json({ success: false, message: 'Department not found.' });
        return;
      }
      res.status(200).json({ success: true, data: department });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async createDepartment(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { name, code, description, requiresClearance, displayOrder } = req.body;
      const formattedCode = String(code).toUpperCase().trim();

      const existing = await ClearanceDepartment.findOne({
        $or: [{ name: name.trim() }, { code: formattedCode }]
      });

      if (existing) {
        res.status(400).json({ success: false, message: `Department with name [${name}] or code [${formattedCode}] already exists.` });
        return;
      }

      const department = await ClearanceDepartment.create({
        name: name.trim(),
        code: formattedCode,
        description: description || '',
        requiresClearance: requiresClearance !== undefined ? requiresClearance : true,
        displayOrder: displayOrder !== undefined ? parseInt(displayOrder, 10) : 0,
        isActive: true
      });

      await AuditService.log(req, 'DEPARTMENT_CREATED', 'ClearanceDepartment', `Created department [${department.code}] - ${department.name}.`, department._id);

      res.status(201).json({ success: true, message: 'Department created successfully.', data: department });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async updateDepartment(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { name, code, description, requiresClearance, displayOrder, isActive, hodName, hodDesignation } = req.body;
      const department = await ClearanceDepartment.findById(req.params.id);
      if (!department) {
        res.status(404).json({ success: false, message: 'Department not found.' });
        return;
      }

      const oldData = { ...department.toObject() };

      if (name) department.name = name.trim();
      if (code) department.code = String(code).toUpperCase().trim();
      if (description !== undefined) department.description = description;
      if (requiresClearance !== undefined) department.requiresClearance = requiresClearance;
      if (displayOrder !== undefined) department.displayOrder = parseInt(displayOrder, 10);
      if (isActive !== undefined) department.isActive = isActive;
      if (hodName !== undefined) department.hodName = String(hodName).trim();
      if (hodDesignation !== undefined) department.hodDesignation = String(hodDesignation).trim();

      await department.save();

      await AuditService.log(req, 'DEPARTMENT_UPDATED', 'ClearanceDepartment', `Updated department [${department.code}].`, department._id, oldData, department.toObject());

      res.status(200).json({ success: true, message: 'Department updated successfully.', data: department });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async toggleDepartmentStatus(req: AuthRequest, res: Response): Promise<void> {
    try {
      const department = await ClearanceDepartment.findById(req.params.id);
      if (!department) {
        res.status(404).json({ success: false, message: 'Department not found.' });
        return;
      }

      department.isActive = !department.isActive;
      await department.save();

      await AuditService.log(req, 'DEPARTMENT_STATUS_TOGGLED', 'ClearanceDepartment', `Toggled department [${department.code}] active state to ${department.isActive}.`, department._id);

      res.status(200).json({ success: true, message: `Department status updated to ${department.isActive ? 'Active' : 'Inactive'}.`, data: department });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}
