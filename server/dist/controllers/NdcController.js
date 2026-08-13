"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NdcController = void 0;
const NdcRequest_1 = __importDefault(require("../models/NdcRequest"));
const NdcClearance_1 = __importDefault(require("../models/NdcClearance"));
const Student_1 = __importDefault(require("../models/Student"));
const ClearanceOfficer_1 = __importDefault(require("../models/ClearanceOfficer"));
const NdcWorkflowService_1 = require("../services/NdcWorkflowService");
const roles_1 = require("../constants/roles");
class NdcController {
    /**
     * Student applies for a No Due Certificate.
     */
    static async applyForNdc(req, res) {
        try {
            let studentId = req.user.associatedStudentId;
            // Admin applying on behalf of student
            if (!studentId && (req.user.role === roles_1.UserRole.SUPER_ADMIN || req.user.role === roles_1.UserRole.ADMIN)) {
                studentId = req.body.studentId;
            }
            if (!studentId) {
                res.status(400).json({ success: false, message: 'Student ID is required to apply for NDC.' });
                return;
            }
            const ndcRequest = await NdcWorkflowService_1.NdcWorkflowService.createNdcRequest(studentId, req);
            res.status(201).json({
                success: true,
                message: 'No Due Certificate application submitted successfully.',
                data: ndcRequest
            });
        }
        catch (err) {
            res.status(400).json({ success: false, message: err.message });
        }
    }
    /**
     * Get student's active or recent NDC request and clearance breakdown.
     */
    static async getStudentNdcStatus(req, res) {
        try {
            let studentId = req.params.studentId || req.user.associatedStudentId;
            if (!studentId) {
                res.status(400).json({ success: false, message: 'Student ID required.' });
                return;
            }
            const student = await Student_1.default.findById(studentId).populate('departmentId');
            if (!student) {
                res.status(404).json({ success: false, message: 'Student profile not found.' });
                return;
            }
            const ndcRequest = await NdcRequest_1.default.findOne({ studentId })
                .sort({ createdAt: -1 })
                .populate('certificateId');
            if (!ndcRequest) {
                res.status(200).json({
                    success: true,
                    hasActiveRequest: false,
                    student,
                    message: 'No NDC request found for this student.'
                });
                return;
            }
            const clearances = await NdcClearance_1.default.find({ ndcRequestId: ndcRequest._id })
                .populate('departmentId')
                .populate('reviewedBy', 'name email role');
            const totalDepartments = clearances.length;
            const clearedCount = clearances.filter((c) => c.status === 'CLEARED' || c.status === 'NOT_APPLICABLE').length;
            res.status(200).json({
                success: true,
                hasActiveRequest: true,
                student,
                ndcRequest,
                clearances,
                progress: {
                    total: totalDepartments,
                    cleared: clearedCount,
                    percentage: totalDepartments > 0 ? Math.round((clearedCount / totalDepartments) * 100) : 0
                }
            });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    /**
     * Get all NDC requests (Admin / Overview).
     */
    static async getAllNdcRequests(req, res) {
        try {
            const { status, search, page = '1', limit = '20' } = req.query;
            const query = {};
            if (status)
                query.status = status;
            if (search) {
                const matchingStudents = await Student_1.default.find({
                    $or: [
                        { usn: new RegExp(String(search), 'i') },
                        { fullName: new RegExp(String(search), 'i') }
                    ]
                }).select('_id');
                const studentIds = matchingStudents.map((s) => s._id);
                query.$or = [
                    { requestNumber: new RegExp(String(search), 'i') },
                    { studentId: { $in: studentIds } }
                ];
            }
            const pageNum = parseInt(String(page), 10);
            const limitNum = parseInt(String(limit), 10);
            const skip = (pageNum - 1) * limitNum;
            const total = await NdcRequest_1.default.countDocuments(query);
            const requests = await NdcRequest_1.default.find(query)
                .populate({ path: 'studentId', populate: { path: 'departmentId' } })
                .populate('certificateId')
                .sort({ submittedAt: -1 })
                .skip(skip)
                .limit(limitNum);
            res.status(200).json({
                success: true,
                data: requests,
                pagination: {
                    total,
                    page: pageNum,
                    limit: limitNum,
                    totalPages: Math.ceil(total / limitNum)
                }
            });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    /**
     * Get Department Officer Clearance Queue.
     */
    static async getOfficerClearances(req, res) {
        try {
            let departmentIds = [];
            if (req.user.role === roles_1.UserRole.DEPARTMENT_OFFICER || req.user.role === roles_1.UserRole.HOD) {
                const officer = await ClearanceOfficer_1.default.findOne({ userId: req.user._id });
                if (officer && officer.departmentIds.length > 0) {
                    departmentIds = officer.departmentIds;
                }
                else if (req.user.departmentId) {
                    departmentIds = [req.user.departmentId];
                }
            }
            const { status, search, departmentId } = req.query;
            const query = {};
            if (departmentId) {
                query.departmentId = departmentId;
            }
            else if (departmentIds.length > 0) {
                query.departmentId = { $in: departmentIds };
            }
            if (status) {
                query.status = status;
            }
            let clearances = await NdcClearance_1.default.find(query)
                .populate({ path: 'studentId', populate: { path: 'departmentId' } })
                .populate('ndcRequestId')
                .populate('departmentId')
                .populate('reviewedBy', 'name email role')
                .sort({ createdAt: -1 });
            if (search) {
                const searchRegex = new RegExp(String(search), 'i');
                clearances = clearances.filter((c) => {
                    const student = c.studentId;
                    const reqNum = c.ndcRequestId?.requestNumber || '';
                    return (searchRegex.test(student?.fullName || '') ||
                        searchRegex.test(student?.usn || '') ||
                        searchRegex.test(reqNum));
                });
            }
            res.status(200).json({ success: true, data: clearances });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    /**
     * Process Department Clearance (CLEAR, MARK DUE, ON_HOLD, NOT_APPLICABLE).
     */
    static async processClearance(req, res) {
        try {
            const { clearanceId } = req.params;
            const { status, remarks, dueAmount, dueDetails } = req.body;
            const updatedClearance = await NdcWorkflowService_1.NdcWorkflowService.processClearanceChange(clearanceId, status, req.user._id, remarks, dueAmount ? parseFloat(dueAmount) : 0, dueDetails, req);
            res.status(200).json({
                success: true,
                message: `Department clearance status updated to ${status}.`,
                data: updatedClearance
            });
        }
        catch (err) {
            res.status(400).json({ success: false, message: err.message });
        }
    }
    /**
     * Super Admin Override clearance decision.
     */
    static async adminOverride(req, res) {
        try {
            const { clearanceId } = req.params;
            const { newStatus, overrideReason } = req.body;
            const updatedClearance = await NdcWorkflowService_1.NdcWorkflowService.adminOverrideClearance(clearanceId, newStatus, overrideReason, req.user._id, req);
            res.status(200).json({
                success: true,
                message: `Clearance overridden successfully to ${newStatus}.`,
                data: updatedClearance
            });
        }
        catch (err) {
            res.status(400).json({ success: false, message: err.message });
        }
    }
}
exports.NdcController = NdcController;
