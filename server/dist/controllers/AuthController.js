"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_1 = __importDefault(require("../models/User"));
const Student_1 = __importDefault(require("../models/Student"));
const ClearanceOfficer_1 = __importDefault(require("../models/ClearanceOfficer"));
const AuditService_1 = require("../services/AuditService");
class AuthController {
    static async login(req, res) {
        try {
            const { email, password } = req.body;
            if (!email || !password) {
                res.status(400).json({ success: false, message: 'Email and password are required.' });
                return;
            }
            const user = await User_1.default.findOne({ email: email.toLowerCase().trim() });
            if (!user) {
                res.status(401).json({ success: false, message: 'Invalid credentials.' });
                return;
            }
            if (!user.isActive) {
                res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact an administrator.' });
                return;
            }
            const isMatch = await bcryptjs_1.default.compare(password, user.passwordHash);
            if (!isMatch) {
                res.status(401).json({ success: false, message: 'Invalid credentials.' });
                return;
            }
            const secret = process.env.JWT_SECRET || 'super_secret_ndc_jwt_key_2026_mce_auth_token_string';
            const token = jsonwebtoken_1.default.sign({ userId: user._id, role: user.role, email: user.email }, secret, { expiresIn: '7d' });
            user.lastLogin = new Date();
            await user.save();
            // Fetch linked profile details if applicable
            let studentProfile = null;
            let officerProfile = null;
            if (user.associatedStudentId) {
                studentProfile = await Student_1.default.findById(user.associatedStudentId).populate('departmentId');
            }
            if (user.associatedOfficerId) {
                officerProfile = await ClearanceOfficer_1.default.findById(user.associatedOfficerId).populate('departmentIds');
            }
            await AuditService_1.AuditService.log(req, 'USER_LOGIN', 'User', `User [${user.email}] logged in successfully.`, user._id);
            res.status(200).json({
                success: true,
                message: 'Login successful.',
                token,
                user: {
                    id: user._id,
                    email: user.email,
                    name: user.name,
                    role: user.role,
                    associatedStudentId: user.associatedStudentId,
                    associatedOfficerId: user.associatedOfficerId,
                    departmentId: user.departmentId,
                    studentProfile,
                    officerProfile
                }
            });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message || 'Server login error.' });
        }
    }
    static async getMe(req, res) {
        try {
            const user = await User_1.default.findById(req.user._id).select('-passwordHash');
            if (!user) {
                res.status(44).json({ success: false, message: 'User not found.' });
                return;
            }
            let studentProfile = null;
            let officerProfile = null;
            if (user.associatedStudentId) {
                studentProfile = await Student_1.default.findById(user.associatedStudentId).populate('departmentId');
            }
            if (user.associatedOfficerId) {
                officerProfile = await ClearanceOfficer_1.default.findById(user.associatedOfficerId).populate('departmentIds');
            }
            res.status(200).json({
                success: true,
                user: {
                    ...user.toObject(),
                    studentProfile,
                    officerProfile
                }
            });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async resetPassword(req, res) {
        try {
            const { oldPassword, newPassword } = req.body;
            const user = await User_1.default.findById(req.user._id);
            if (!user) {
                res.status(404).json({ success: false, message: 'User not found.' });
                return;
            }
            const isMatch = await bcryptjs_1.default.compare(oldPassword, user.passwordHash);
            if (!isMatch) {
                res.status(400).json({ success: false, message: 'Incorrect old password.' });
                return;
            }
            if (!newPassword || newPassword.length < 6) {
                res.status(400).json({ success: false, message: 'New password must be at least 6 characters long.' });
                return;
            }
            user.passwordHash = await bcryptjs_1.default.hash(newPassword, 10);
            await user.save();
            await AuditService_1.AuditService.log(req, 'PASSWORD_RESET', 'User', `User [${user.email}] updated password.`, user._id);
            res.status(200).json({ success: true, message: 'Password updated successfully.' });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
}
exports.AuthController = AuthController;
