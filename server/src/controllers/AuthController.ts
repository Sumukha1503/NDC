import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import Student from '../models/Student';
import ClearanceOfficer from '../models/ClearanceOfficer';
import { AuthRequest } from '../middleware/auth';
import { AuditService } from '../services/AuditService';

export class AuthController {
  public static async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        res.status(400).json({ success: false, message: 'Email and password are required.' });
        return;
      }

      const user = await User.findOne({ email: email.toLowerCase().trim() });
      if (!user) {
        res.status(401).json({ success: false, message: 'Invalid credentials.' });
        return;
      }

      if (!user.isActive) {
        res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact an administrator.' });
        return;
      }

      const trimmedPassword = String(password).trim();
      let isMatch = await bcrypt.compare(trimmedPassword, user.passwordHash);
      if (!isMatch && user.role === 'STUDENT') {
        isMatch = (await bcrypt.compare(trimmedPassword.toUpperCase(), user.passwordHash)) ||
                  (await bcrypt.compare(trimmedPassword.toLowerCase(), user.passwordHash));
      }
      if (!isMatch) {
        res.status(401).json({ success: false, message: 'Invalid credentials.' });
        return;
      }

      const secret = process.env.JWT_SECRET || 'super_secret_ndc_jwt_key_2026_mce_auth_token_string';
      const token = jwt.sign(
        { userId: user._id, role: user.role, email: user.email },
        secret,
        { expiresIn: '7d' }
      );

      user.lastLogin = new Date();
      await user.save();

      // Fetch linked profile details if applicable
      let studentProfile = null;
      let officerProfile = null;

      if (user.associatedStudentId) {
        studentProfile = await Student.findById(user.associatedStudentId).populate('departmentId');
      }

      if (user.associatedOfficerId) {
        officerProfile = await ClearanceOfficer.findById(user.associatedOfficerId).populate('departmentIds');
      }

      await AuditService.log(req, 'USER_LOGIN', 'User', `User [${user.email}] logged in successfully.`, user._id);

      res.status(200).json({
        success: true,
        message: 'Login successful.',
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
          mustChangePassword: !!user.mustChangePassword,
          associatedStudentId: user.associatedStudentId,
          associatedOfficerId: user.associatedOfficerId,
          departmentId: user.departmentId,
          studentProfile,
          officerProfile
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message || 'Server login error.' });
    }
  }

  public static async getMe(req: AuthRequest, res: Response): Promise<void> {
    try {
      const user = await User.findById(req.user._id).select('-passwordHash');
      if (!user) {
        res.status(404).json({ success: false, message: 'User not found.' });
        return;
      }

      let studentProfile = null;
      let officerProfile = null;

      if (user.associatedStudentId) {
        studentProfile = await Student.findById(user.associatedStudentId).populate('departmentId');
      }

      if (user.associatedOfficerId) {
        officerProfile = await ClearanceOfficer.findById(user.associatedOfficerId).populate('departmentIds');
      }

      res.status(200).json({
        success: true,
        user: {
          ...user.toObject(),
          mustChangePassword: !!user.mustChangePassword,
          studentProfile,
          officerProfile
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async resetPassword(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { oldPassword, newPassword } = req.body;
      const user = await User.findById(req.user._id);
      if (!user) {
        res.status(404).json({ success: false, message: 'User not found.' });
        return;
      }

      const isMatch = await bcrypt.compare(oldPassword, user.passwordHash);
      if (!isMatch) {
        res.status(400).json({ success: false, message: 'Incorrect old password.' });
        return;
      }

      if (!newPassword || newPassword.length < 6) {
        res.status(400).json({ success: false, message: 'New password must be at least 6 characters long.' });
        return;
      }

      user.passwordHash = await bcrypt.hash(newPassword, 10);
      user.mustChangePassword = false;
      await user.save();

      await AuditService.log(req, 'PASSWORD_RESET', 'User', `User [${user.email}] updated password.`, user._id);

      res.status(200).json({ success: true, message: 'Password updated successfully.' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}
