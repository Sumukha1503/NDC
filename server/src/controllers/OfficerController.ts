import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import ClearanceOfficer from '../models/ClearanceOfficer';
import User from '../models/User';
import { UserRole } from '../constants/roles';
import { AuditService } from '../services/AuditService';
import { AuthRequest } from '../middleware/auth';

export class OfficerController {
  public static async getAllOfficers(req: Request, res: Response): Promise<void> {
    try {
      const officers = await ClearanceOfficer.find().populate('departmentIds').sort({ name: 1 });
      res.status(200).json({ success: true, data: officers });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async getOfficerById(req: Request, res: Response): Promise<void> {
    try {
      const officer = await ClearanceOfficer.findById(req.params.id).populate('departmentIds');
      if (!officer) {
        res.status(404).json({ success: false, message: 'Clearance officer not found.' });
        return;
      }
      res.status(200).json({ success: true, data: officer });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async createOfficer(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { employeeId, name, email, departmentIds, role } = req.body;
      const formattedEmpId = String(employeeId).toUpperCase().trim();
      const formattedEmail = String(email).toLowerCase().trim();

      const existingOfficer = await ClearanceOfficer.findOne({
        $or: [{ employeeId: formattedEmpId }, { email: formattedEmail }]
      });

      if (existingOfficer) {
        res.status(400).json({ success: false, message: `Officer with Employee ID [${formattedEmpId}] or Email [${formattedEmail}] already exists.` });
        return;
      }

      const defaultHash = await bcrypt.hash('Officer@123', 10);
      const userRole = role === 'HOD' ? UserRole.HOD : UserRole.DEPARTMENT_OFFICER;

      // Create associated User account first
      const user = await User.create({
        email: formattedEmail,
        passwordHash: defaultHash,
        role: userRole,
        name,
        departmentId: Array.isArray(departmentIds) && departmentIds.length > 0 ? departmentIds[0] : undefined,
        isActive: true,
        mustChangePassword: true
      });

      const officer = await ClearanceOfficer.create({
        userId: user._id,
        employeeId: formattedEmpId,
        name,
        email: formattedEmail,
        departmentIds: departmentIds || [],
        isActive: true
      });

      user.associatedOfficerId = officer._id as any;
      await user.save();

      await AuditService.log(req, 'OFFICER_CREATED', 'ClearanceOfficer', `Created officer [${officer.employeeId}] - ${officer.name}.`, officer._id);

      res.status(201).json({ success: true, message: 'Officer created successfully.', data: officer });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async updateOfficer(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { name, email, departmentIds, isActive, role } = req.body;
      const officer = await ClearanceOfficer.findById(req.params.id);
      if (!officer) {
        res.status(404).json({ success: false, message: 'Officer not found.' });
        return;
      }

      const oldData = { ...officer.toObject() };

      if (name) officer.name = name;
      if (email) officer.email = email.toLowerCase().trim();
      if (departmentIds) officer.departmentIds = departmentIds;
      if (isActive !== undefined) officer.isActive = isActive;

      await officer.save();

      // Sync User record
      const user = await User.findById(officer.userId);
      if (user) {
        if (name) user.name = name;
        if (email) user.email = email.toLowerCase().trim();
        if (role) user.role = role === 'HOD' ? UserRole.HOD : UserRole.DEPARTMENT_OFFICER;
        if (isActive !== undefined) user.isActive = isActive;
        if (Array.isArray(departmentIds) && departmentIds.length > 0) {
          user.departmentId = departmentIds[0];
        }
        await user.save();
      }

      await AuditService.log(req, 'OFFICER_UPDATED', 'ClearanceOfficer', `Updated officer details for [${officer.employeeId}].`, officer._id, oldData, officer.toObject());

      res.status(200).json({ success: true, message: 'Officer updated successfully.', data: officer });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async deleteOfficer(req: AuthRequest, res: Response): Promise<void> {
    try {
      const officer = await ClearanceOfficer.findByIdAndDelete(req.params.id);
      if (!officer) {
        res.status(404).json({ success: false, message: 'Officer not found.' });
        return;
      }

      await User.deleteOne({ _id: officer.userId });
      await AuditService.log(req, 'OFFICER_DELETED', 'ClearanceOfficer', `Deleted officer [${officer.employeeId}].`, officer._id);

      res.status(200).json({ success: true, message: 'Officer deleted successfully.' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}
