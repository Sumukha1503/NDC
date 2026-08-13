"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NdcWorkflowService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const NdcRequest_1 = __importDefault(require("../models/NdcRequest"));
const NdcClearance_1 = __importDefault(require("../models/NdcClearance"));
const ClearanceDepartment_1 = __importDefault(require("../models/ClearanceDepartment"));
const Student_1 = __importDefault(require("../models/Student"));
const statuses_1 = require("../constants/statuses");
const CertificateService_1 = require("./CertificateService");
const AuditService_1 = require("./AuditService");
class NdcWorkflowService {
    /**
     * Create an NDC Request for an eligible student.
     * Enforces ONE ACTIVE REQUEST RULE.
     * Auto-spawns clearance records for all active required departments.
     */
    static async createNdcRequest(studentId, reqObj) {
        const student = await Student_1.default.findById(studentId);
        if (!student || !student.isActive) {
            throw new Error('Student record not found or student is inactive.');
        }
        // Check ONE ACTIVE REQUEST RULE
        const activeRequest = await NdcRequest_1.default.findOne({
            studentId: student._id,
            status: { $in: [statuses_1.NdcRequestStatus.PENDING, statuses_1.NdcRequestStatus.IN_PROGRESS, statuses_1.NdcRequestStatus.BLOCKED] }
        });
        if (activeRequest) {
            throw new Error(`You already have an active No Due Certificate request (${activeRequest.requestNumber}) with status [${activeRequest.status}].`);
        }
        // Generate Request Number (e.g. NDC-2026-000001)
        const currentYear = new Date().getFullYear();
        const count = await NdcRequest_1.default.countDocuments();
        const requestNumber = `NDC-${currentYear}-${String(count + 1).padStart(6, '0')}`;
        // Create NDC Request
        const ndcRequest = await NdcRequest_1.default.create({
            requestNumber,
            studentId: student._id,
            status: statuses_1.NdcRequestStatus.IN_PROGRESS,
            submittedAt: new Date()
        });
        // Auto-create clearance tasks for all active departments where requiresClearance = true
        const requiredDepartments = await ClearanceDepartment_1.default.find({
            isActive: true,
            requiresClearance: true
        }).sort({ displayOrder: 1 });
        const clearanceTasks = requiredDepartments.map((dept) => ({
            ndcRequestId: ndcRequest._id,
            studentId: student._id,
            departmentId: dept._id,
            status: statuses_1.DepartmentClearanceStatus.PENDING
        }));
        if (clearanceTasks.length > 0) {
            await NdcClearance_1.default.insertMany(clearanceTasks);
        }
        await AuditService_1.AuditService.log(reqObj || null, 'NDC_CREATED', 'NdcRequest', `Applied for No Due Certificate [${requestNumber}] for student [${student.usn}]. Created ${clearanceTasks.length} clearance tasks.`, ndcRequest._id);
        return ndcRequest;
    }
    /**
     * Process a departmental clearance update (Clear, Mark Due, Hold, Not Applicable).
     * After updating, automatically recalculates overall NDC status.
     */
    static async processClearanceChange(clearanceId, status, officerUserId, remarks, dueAmount, dueDetails, reqObj) {
        const clearance = await NdcClearance_1.default.findById(clearanceId);
        if (!clearance) {
            throw new Error('Clearance task not found.');
        }
        // Validation rules
        if (status === statuses_1.DepartmentClearanceStatus.DUE) {
            if (!dueDetails || dueDetails.trim() === '') {
                throw new Error('Due details/reason are mandatory when marking a clearance as DUE.');
            }
        }
        if (status === statuses_1.DepartmentClearanceStatus.ON_HOLD) {
            if (!remarks || remarks.trim() === '') {
                throw new Error('Remarks explaining the hold reason are mandatory when putting a clearance ON_HOLD.');
            }
        }
        const oldStatus = clearance.status;
        clearance.status = status;
        clearance.remarks = remarks || '';
        clearance.dueAmount = status === statuses_1.DepartmentClearanceStatus.DUE ? (dueAmount || 0) : 0;
        clearance.dueDetails = status === statuses_1.DepartmentClearanceStatus.DUE ? dueDetails : '';
        clearance.reviewedBy = new mongoose_1.default.Types.ObjectId(officerUserId);
        clearance.reviewedAt = new Date();
        await clearance.save();
        await AuditService_1.AuditService.log(reqObj || null, `CLEARANCE_${status}`, 'NdcClearance', `Updated departmental clearance status from [${oldStatus}] to [${status}]. Remarks: ${remarks || 'N/A'}`, clearance._id, { status: oldStatus }, { status, remarks, dueAmount, dueDetails });
        // Recalculate NDC overall status
        await this.checkAndUpdateNdcStatus(clearance.ndcRequestId, officerUserId, reqObj);
        return clearance;
    }
    /**
     * Evaluate all clearances for an NDC request and update request status.
     * Rules:
     * - If all required clearances are CLEARED or NOT_APPLICABLE -> NDC = APPROVED & Auto Generate Certificate
     * - If any clearance is DUE -> NDC = BLOCKED
     * - Otherwise (PENDING or ON_HOLD) -> NDC = IN_PROGRESS
     */
    static async checkAndUpdateNdcStatus(ndcRequestId, updatedByUserId, reqObj) {
        const request = await NdcRequest_1.default.findById(ndcRequestId);
        if (!request) {
            throw new Error('NDC Request not found.');
        }
        const clearances = await NdcClearance_1.default.find({ ndcRequestId: request._id });
        let hasDue = false;
        let hasPendingOrHold = false;
        let allClearedOrNa = true;
        for (const c of clearances) {
            if (c.status === statuses_1.DepartmentClearanceStatus.DUE) {
                hasDue = true;
                allClearedOrNa = false;
            }
            else if (c.status === statuses_1.DepartmentClearanceStatus.PENDING || c.status === statuses_1.DepartmentClearanceStatus.ON_HOLD) {
                hasPendingOrHold = true;
                allClearedOrNa = false;
            }
        }
        let newStatus = statuses_1.NdcRequestStatus.IN_PROGRESS;
        if (hasDue) {
            newStatus = statuses_1.NdcRequestStatus.BLOCKED;
        }
        else if (allClearedOrNa && clearances.length > 0) {
            newStatus = statuses_1.NdcRequestStatus.APPROVED;
        }
        else if (hasPendingOrHold) {
            newStatus = statuses_1.NdcRequestStatus.IN_PROGRESS;
        }
        if (request.status !== newStatus) {
            const oldStatus = request.status;
            request.status = newStatus;
            if (newStatus === statuses_1.NdcRequestStatus.APPROVED) {
                request.completedAt = new Date();
            }
            await request.save();
            await AuditService_1.AuditService.log(reqObj || null, 'NDC_STATUS_CHANGED', 'NdcRequest', `NDC Request [${request.requestNumber}] status updated to [${newStatus}].`, request._id, { status: oldStatus }, { status: newStatus });
            // If approved, trigger Certificate Generation automatically
            if (newStatus === statuses_1.NdcRequestStatus.APPROVED) {
                await CertificateService_1.CertificateService.generateCertificate(request._id, updatedByUserId, reqObj);
            }
        }
        return newStatus;
    }
    /**
     * Super Admin Override function for a clearance record.
     */
    static async adminOverrideClearance(clearanceId, newStatus, overrideReason, adminUserId, reqObj) {
        if (!overrideReason || overrideReason.trim() === '') {
            throw new Error('Override reason is strictly required for Super Admin overrides.');
        }
        const clearance = await NdcClearance_1.default.findById(clearanceId);
        if (!clearance) {
            throw new Error('Clearance record not found.');
        }
        const oldStatus = clearance.status;
        clearance.status = newStatus;
        clearance.remarks = `[ADMIN OVERRIDE]: ${overrideReason}`;
        clearance.reviewedBy = new mongoose_1.default.Types.ObjectId(adminUserId);
        clearance.reviewedAt = new Date();
        await clearance.save();
        await AuditService_1.AuditService.log(reqObj || null, 'ADMIN_OVERRIDE', 'NdcClearance', `Super Admin overridden clearance status from [${oldStatus}] to [${newStatus}]. Reason: ${overrideReason}`, clearance._id, { status: oldStatus }, { status: newStatus, overrideReason });
        // Recalculate NDC overall status
        await this.checkAndUpdateNdcStatus(clearance.ndcRequestId, adminUserId, reqObj);
        return clearance;
    }
}
exports.NdcWorkflowService = NdcWorkflowService;
