import mongoose from 'mongoose';
import { Response } from 'express';
import NdcRequest from '../models/NdcRequest';
import NdcClearance from '../models/NdcClearance';
import NdcCertificate from '../models/NdcCertificate';
import Student from '../models/Student';
import ClearanceOfficer from '../models/ClearanceOfficer';
import { NdcWorkflowService } from '../services/NdcWorkflowService';
import { AuthRequest } from '../middleware/auth';
import { UserRole } from '../constants/roles';

export class NdcController {
  /**
   * Student applies for a No Due Certificate (Deprecated / Blocked).
   */
  public static async applyForNdc(req: AuthRequest, res: Response): Promise<void> {
    res.status(400).json({
      success: false,
      message: 'The NDC system is institution-driven. No manual NDC application is required. Clearance tasks are automatically initialized by the institution.'
    });
  }

  /**
   * Get student's active or recent NDC request and clearance breakdown.
   */
  public static async getStudentNdcStatus(req: AuthRequest, res: Response): Promise<void> {
    try {
      let studentId = req.params.studentId || req.user?.associatedStudentId;
      if (!studentId || !mongoose.Types.ObjectId.isValid(String(studentId))) {
        res.status(200).json({
          success: true,
          hasActiveRequest: false,
          student: null,
          clearances: [],
          progress: { total: 0, cleared: 0, percentage: 0 },
          message: 'No student profile associated with this user account.'
        });
        return;
      }

      // Backend RBAC Scoping for Student/HOD reading student NDC status
      if (req.user) {
        if (req.user.role === UserRole.STUDENT && req.user.associatedStudentId) {
          if (String(studentId) !== String(req.user.associatedStudentId)) {
            res.status(403).json({ success: false, message: 'Forbidden: You can only view your own clearance status.' });
            return;
          }
        }
      }

      let student = await Student.findById(studentId).populate('departmentId');
      if (!student) {
        res.status(200).json({
          success: true,
          hasActiveRequest: false,
          student: null,
          clearances: [],
          progress: { total: 0, cleared: 0, percentage: 0 },
          message: 'Student profile not found.'
        });
        return;
      }

      // Auto-ensure NDC request and clearances exist for institution-driven workflow
      let ndcRequest = await NdcWorkflowService.ensureStudentNdcRequest(student._id, req);

      if (!ndcRequest) {
        ndcRequest = await NdcRequest.findOne({ studentId: student._id }).sort({ createdAt: -1 });
      }

      if (!ndcRequest) {
        res.status(200).json({
          success: true,
          hasActiveRequest: false,
          student,
          clearances: [],
          progress: { total: 0, cleared: 0, percentage: 0 },
          message: 'No NDC request found for this student.'
        });
        return;
      }

      const rawClearances = await NdcClearance.find({ ndcRequestId: ndcRequest._id })
        .populate('departmentId')
        .populate('reviewedBy', 'name email role');

      const clearances = rawClearances.filter((c) => c.departmentId != null);

      const totalDepartments = clearances.length;
      const clearedCount = clearances.filter(
        (c) => c.status === 'CLEARED' || c.status === 'NOT_APPLICABLE'
      ).length;

      // Auto-heal / Auto-generate certificate if all departments are cleared
      if (totalDepartments > 0 && clearedCount === totalDepartments) {
        try {
          if (ndcRequest.status !== 'APPROVED') {
            ndcRequest.status = 'APPROVED' as any;
            ndcRequest.completedAt = new Date();
            await ndcRequest.save();
          }
          let cert = await NdcCertificate.findOne({ ndcRequestId: ndcRequest._id, status: 'VALID' });
          if (!cert) {
            const { CertificateService } = await import('../services/CertificateService');
            cert = await CertificateService.generateCertificate(ndcRequest._id, req.user?._id, req);
          }
          if (cert && (!ndcRequest.certificateId || String(ndcRequest.certificateId._id || ndcRequest.certificateId) !== String(cert._id))) {
            ndcRequest.certificateId = cert._id as any;
            await ndcRequest.save();
          }
        } catch (certErr) {
          console.error('[AutoCertGen Error]:', certErr);
        }
      }

      const refreshedRequest = await NdcRequest.findById(ndcRequest._id).populate('certificateId');

      res.status(200).json({
        success: true,
        hasActiveRequest: true,
        student,
        ndcRequest: refreshedRequest || ndcRequest,
        clearances,
        progress: {
          total: totalDepartments,
          cleared: clearedCount,
          percentage: totalDepartments > 0 ? Math.round((clearedCount / totalDepartments) * 100) : 0
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * Get all NDC requests (Admin / Overview / HOD).
   */
  public static async getAllNdcRequests(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { status, search, page = '1', limit = '20' } = req.query;
      const query: any = {};

      if (status) query.status = status;

      // HOD Scope: Only students of HOD's academic department
      if (req.user.role === UserRole.HOD && req.user.departmentId) {
        const hodStudents = await Student.find({ departmentId: req.user.departmentId }).select('_id');
        query.studentId = { $in: hodStudents.map((s) => s._id) };
      }

      if (search) {
        const searchStudentQuery: any = {
          $or: [
            { usn: new RegExp(String(search), 'i') },
            { fullName: new RegExp(String(search), 'i') }
          ]
        };
        if (req.user.role === UserRole.HOD && req.user.departmentId) {
          searchStudentQuery.departmentId = req.user.departmentId;
        }

        const matchingStudents = await Student.find(searchStudentQuery).select('_id');
        const studentIds = matchingStudents.map((s) => s._id);

        if (query.studentId) {
          // Intersect studentId list with search matching studentIds
          query.studentId = { $in: studentIds };
        } else {
          query.$or = [
            { requestNumber: new RegExp(String(search), 'i') },
            { studentId: { $in: studentIds } }
          ];
        }
      }

      const pageNum = parseInt(String(page), 10);
      const limitNum = parseInt(String(limit), 10);
      const skip = (pageNum - 1) * limitNum;

      const total = await NdcRequest.countDocuments(query);
      const requests = await NdcRequest.find(query)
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
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * Get Department Officer Clearance Queue.
   * Scoped by Role:
   * - HOD: Academic branch scope (sees only students in their academic department across all clearance tasks).
   * - DEPARTMENT_OFFICER: Central clearance scope (sees all students, but ONLY for their assigned clearance department).
   */
  public static async getOfficerClearances(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { status, search, departmentId } = req.query;
      const query: any = {};

      if (status) {
        query.status = status;
      }

      if (req.user.role === UserRole.DEPARTMENT_OFFICER) {
        let assignedDeptIds: any[] = [];
        const officer = await ClearanceOfficer.findOne({ userId: req.user._id });
        if (officer && officer.departmentIds.length > 0) {
          assignedDeptIds = officer.departmentIds;
        } else if (req.user.departmentId) {
          assignedDeptIds = [req.user.departmentId];
        }

        if (departmentId) {
          query.departmentId = departmentId;
        } else if (assignedDeptIds.length > 0) {
          query.departmentId = { $in: assignedDeptIds };
        }
      } else if (req.user.role === UserRole.HOD && req.user.departmentId) {
        // Faculty / HOD sees clearance tasks for their academic department desk (1 per student = 140)
        query.departmentId = req.user.departmentId;
      } else if (departmentId) {
        query.departmentId = departmentId;
      }

      let clearances = await NdcClearance.find(query)
        .populate({ path: 'studentId', populate: { path: 'departmentId' } })
        .populate('ndcRequestId')
        .populate('departmentId')
        .populate('reviewedBy', 'name email role')
        .sort({ createdAt: -1 });

      if (search) {
        const searchRegex = new RegExp(String(search), 'i');
        clearances = clearances.filter((c: any) => {
          const student = c.studentId;
          const reqNum = c.ndcRequestId?.requestNumber || '';
          return (
            searchRegex.test(student?.fullName || '') ||
            searchRegex.test(student?.usn || '') ||
            searchRegex.test(reqNum)
          );
        });
      }

      res.status(200).json({ success: true, data: clearances });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * Process Department Clearance (CLEAR, MARK DUE, ON_HOLD, NOT_APPLICABLE).
   */
  public static async processClearance(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { clearanceId } = req.params;
      const { status, remarks, dueAmount, dueDetails } = req.body;

      const updatedClearance = await NdcWorkflowService.processClearanceChange(
        clearanceId,
        status,
        req.user._id,
        remarks,
        dueAmount ? parseFloat(dueAmount) : 0,
        dueDetails,
        req
      );

      res.status(200).json({
        success: true,
        message: `Department clearance status updated to ${status}.`,
        data: updatedClearance
      });
    } catch (err: any) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  /**
   * Super Admin Override clearance decision.
   */
  public static async adminOverride(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { clearanceId } = req.params;
      const { newStatus, overrideReason } = req.body;

      const updatedClearance = await NdcWorkflowService.adminOverrideClearance(
        clearanceId,
        newStatus,
        overrideReason,
        req.user._id,
        req
      );

      res.status(200).json({
        success: true,
        message: `Clearance overridden successfully to ${newStatus}.`,
        data: updatedClearance
      });
    } catch (err: any) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  /**
   * One-Click Instant Approval & Certificate Generation for an NDC Request.
   */
  public static async approveAllAndIssueCertificate(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { requestId } = req.params;
      const { reason } = req.body;

      const ndcRequest = await NdcRequest.findById(requestId);
      if (!ndcRequest) {
        res.status(404).json({ success: false, message: 'NDC request not found.' });
        return;
      }

      // Mark all clearance tasks as CLEARED
      const clearances = await NdcClearance.find({ ndcRequestId: ndcRequest._id });
      for (const c of clearances) {
        if (c.status !== 'CLEARED' && c.status !== 'NOT_APPLICABLE') {
          c.status = 'CLEARED' as any;
          c.remarks = `[INSTANT APPROVAL]: ${reason || 'Approved by System Administrator'}`;
          c.reviewedBy = req.user._id;
          c.reviewedAt = new Date();
          await c.save();
        }
      }

      ndcRequest.status = 'APPROVED' as any;
      ndcRequest.completedAt = new Date();
      await ndcRequest.save();

      const { CertificateService } = await import('../services/CertificateService');
      const certificate = await CertificateService.generateCertificate(ndcRequest._id, req.user._id, req);

      ndcRequest.certificateId = certificate._id;
      await ndcRequest.save();

      res.status(200).json({
        success: true,
        message: `Request [${ndcRequest.requestNumber}] fully approved and Certificate [${certificate.certificateNumber}] generated!`,
        certificate
      });
    } catch (err: any) {
      res.status(400).json({ success: false, message: err.message });
    }
  }
}
