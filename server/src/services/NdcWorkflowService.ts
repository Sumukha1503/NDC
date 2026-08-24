import mongoose from 'mongoose';
import NdcRequest from '../models/NdcRequest';
import NdcClearance from '../models/NdcClearance';
import ClearanceDepartment from '../models/ClearanceDepartment';
import Student from '../models/Student';
import { DepartmentClearanceStatus, NdcRequestStatus } from '../constants/statuses';
import { CertificateService } from './CertificateService';
import { AuditService } from './AuditService';

export class NdcWorkflowService {
  /**
   * Ensure an NDC Request and all departmental clearance records exist for a student.
   * Institutional-Driven Workflow: Automatically called on student creation, import, or status check.
   */
  public static async ensureStudentNdcRequest(studentId: string | mongoose.Types.ObjectId, reqObj?: any): Promise<any> {
    const student = await Student.findById(studentId);
    if (!student || !student.isActive) {
      return null;
    }

    let ndcRequest = await NdcRequest.findOne({ studentId: student._id });

    if (!ndcRequest) {
      const currentYear = new Date().getFullYear();
      const count = await NdcRequest.countDocuments();
      const requestNumber = `NDC-${currentYear}-${String(count + 1).padStart(6, '0')}`;

      ndcRequest = await NdcRequest.create({
        requestNumber,
        studentId: student._id,
        status: NdcRequestStatus.IN_PROGRESS,
        submittedAt: new Date()
      });
    }

    // Identify all required clearance departments
    const generalDepartments = await ClearanceDepartment.find({
      isActive: true,
      requiresClearance: true,
      isAcademicBranch: { $ne: true }
    }).sort({ displayOrder: 1 });

    const targetDeptMap = new Map<string, any>();
    generalDepartments.forEach((d) => targetDeptMap.set(String(d._id), d));

    if (student.departmentId) {
      const studentBranchDept = await ClearanceDepartment.findById(student.departmentId);
      if (studentBranchDept && studentBranchDept.isActive && studentBranchDept.requiresClearance) {
        targetDeptMap.set(String(studentBranchDept._id), studentBranchDept);
      }
    }

    // Ensure clearance task exists for each required department
    const existingClearances = await NdcClearance.find({ ndcRequestId: ndcRequest._id });
    const existingDeptIds = new Set(existingClearances.map((c) => String(c.departmentId)));

    const newTasksToInsert: any[] = [];
    for (const dept of targetDeptMap.values()) {
      if (!existingDeptIds.has(String(dept._id))) {
        newTasksToInsert.push({
          ndcRequestId: ndcRequest._id,
          studentId: student._id,
          departmentId: dept._id,
          status: DepartmentClearanceStatus.PENDING
        });
      }
    }

    if (newTasksToInsert.length > 0) {
      await NdcClearance.insertMany(newTasksToInsert);
    }

    // Recalculate status to keep request state synchronized
    await this.checkAndUpdateNdcStatus(ndcRequest._id, undefined, reqObj);

    return ndcRequest;
  }

  /**
   * Create an NDC Request for an eligible student.
   * Enforces ONE ACTIVE REQUEST RULE.
   * Auto-spawns clearance records for all active required departments.
   */
  public static async createNdcRequest(studentId: string | mongoose.Types.ObjectId, reqObj?: any): Promise<any> {
    return this.ensureStudentNdcRequest(studentId, reqObj);
  }

  /**
   * Process a departmental clearance update (Clear, Mark Due, Hold, Not Applicable).
   * After updating, automatically recalculates overall NDC status.
   */
  public static async processClearanceChange(
    clearanceId: string,
    status: DepartmentClearanceStatus,
    officerUserId: string,
    remarks?: string,
    dueAmount?: number,
    dueDetails?: string,
    reqObj?: any
  ): Promise<any> {
    const clearance = await NdcClearance.findById(clearanceId);
    if (!clearance) {
      throw new Error('Clearance task not found.');
    }

    // Validation rules
    if (status === DepartmentClearanceStatus.DUE) {
      if (!dueDetails || dueDetails.trim() === '') {
        throw new Error('Due details/reason are mandatory when marking a clearance as DUE.');
      }
    }

    if (status === DepartmentClearanceStatus.ON_HOLD) {
      if (!remarks || remarks.trim() === '') {
        throw new Error('Remarks explaining the hold reason are mandatory when putting a clearance ON_HOLD.');
      }
    }

    const oldStatus = clearance.status;
    clearance.status = status;
    clearance.remarks = remarks || '';
    clearance.dueAmount = status === DepartmentClearanceStatus.DUE ? (dueAmount || 0) : 0;
    clearance.dueDetails = status === DepartmentClearanceStatus.DUE ? dueDetails : '';
    clearance.reviewedBy = new mongoose.Types.ObjectId(officerUserId);
    clearance.reviewedAt = new Date();
    await clearance.save();

    await AuditService.log(
      reqObj || null,
      `CLEARANCE_${status}`,
      'NdcClearance',
      `Updated departmental clearance status from [${oldStatus}] to [${status}]. Remarks: ${remarks || 'N/A'}`,
      clearance._id,
      { status: oldStatus },
      { status, remarks, dueAmount, dueDetails }
    );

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
  public static async checkAndUpdateNdcStatus(
    ndcRequestId: string | mongoose.Types.ObjectId,
    updatedByUserId?: string | mongoose.Types.ObjectId,
    reqObj?: any
  ): Promise<NdcRequestStatus> {
    const request = await NdcRequest.findById(ndcRequestId);
    if (!request) {
      throw new Error('NDC Request not found.');
    }

    const clearances = await NdcClearance.find({ ndcRequestId: request._id });

    let hasDue = false;
    let hasPendingOrHold = false;
    let allClearedOrNa = true;

    for (const c of clearances) {
      if (c.status === DepartmentClearanceStatus.DUE) {
        hasDue = true;
        allClearedOrNa = false;
      } else if (c.status === DepartmentClearanceStatus.PENDING || c.status === DepartmentClearanceStatus.ON_HOLD) {
        hasPendingOrHold = true;
        allClearedOrNa = false;
      }
    }

    let newStatus: NdcRequestStatus = NdcRequestStatus.IN_PROGRESS;

    if (hasDue) {
      newStatus = NdcRequestStatus.BLOCKED;
    } else if (allClearedOrNa && clearances.length > 0) {
      newStatus = NdcRequestStatus.APPROVED;
    } else if (hasPendingOrHold) {
      newStatus = NdcRequestStatus.IN_PROGRESS;
    }

    if (request.status !== newStatus) {
      const oldStatus = request.status;
      request.status = newStatus;
      if (newStatus === NdcRequestStatus.APPROVED) {
        request.completedAt = new Date();
      }
      await request.save();

      await AuditService.log(
        reqObj || null,
        'NDC_STATUS_CHANGED',
        'NdcRequest',
        `NDC Request [${request.requestNumber}] status updated to [${newStatus}].`,
        request._id,
        { status: oldStatus },
        { status: newStatus }
      );

      // If not approved (due or hold), automatically revoke any existing certificate
      if (newStatus !== NdcRequestStatus.APPROVED) {
        const NdcCertificate = (await import('../models/NdcCertificate')).default;
        const existingCert = await NdcCertificate.findOne({ ndcRequestId: request._id, status: 'VALID' });
        if (existingCert) {
          existingCert.status = 'REVOKED' as any;
          existingCert.revocationReason = hasDue ? 'Department marked student with outstanding dues.' : 'Department clearance put on hold.';
          existingCert.revokedAt = new Date();
          await existingCert.save();
          request.certificateId = undefined as any;
          await request.save();
        }
      }

      // If approved, trigger Certificate Generation automatically
      if (newStatus === NdcRequestStatus.APPROVED) {
        await CertificateService.generateCertificate(request._id, updatedByUserId, reqObj);
      }
    }

    return newStatus;
  }

  /**
   * Super Admin Override function for a clearance record.
   */
  public static async adminOverrideClearance(
    clearanceId: string,
    newStatus: DepartmentClearanceStatus,
    overrideReason: string,
    adminUserId: string,
    reqObj?: any
  ): Promise<any> {
    if (!overrideReason || overrideReason.trim() === '') {
      throw new Error('Override reason is strictly required for Super Admin overrides.');
    }

    const clearance = await NdcClearance.findById(clearanceId);
    if (!clearance) {
      throw new Error('Clearance record not found.');
    }

    const oldStatus = clearance.status;
    clearance.status = newStatus;
    clearance.remarks = `[ADMIN OVERRIDE]: ${overrideReason}`;
    clearance.reviewedBy = new mongoose.Types.ObjectId(adminUserId);
    clearance.reviewedAt = new Date();
    await clearance.save();

    await AuditService.log(
      reqObj || null,
      'ADMIN_OVERRIDE',
      'NdcClearance',
      `Super Admin overridden clearance status from [${oldStatus}] to [${newStatus}]. Reason: ${overrideReason}`,
      clearance._id,
      { status: oldStatus },
      { status: newStatus, overrideReason }
    );

    // Recalculate NDC overall status
    await this.checkAndUpdateNdcStatus(clearance.ndcRequestId, adminUserId, reqObj);

    return clearance;
  }
}
