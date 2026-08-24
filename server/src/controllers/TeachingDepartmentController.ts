import { Response } from 'express';
import fs from 'fs';
import path from 'path';
import Student from '../models/Student';
import NdcRequest from '../models/NdcRequest';
import NdcClearance from '../models/NdcClearance';
import NdcCertificate from '../models/NdcCertificate';
import ClearanceDepartment from '../models/ClearanceDepartment';
import { AuthRequest } from '../middleware/auth';
import { UserRole } from '../constants/roles';
import { CertificateStatus } from '../constants/statuses';
import { PdfService } from '../services/PdfService';

export class TeachingDepartmentController {
  /**
   * Helper to resolve the user's academic department ID.
   * Super Admin / Admin can optionally pass query departmentId,
   * but HOD / Faculty are strictly scoped to req.user.departmentId.
   */
  private static async getEffectiveAcademicDepartmentId(req: AuthRequest): Promise<any> {
    if (req.user.role === UserRole.HOD || req.user.role === UserRole.DEPARTMENT_OFFICER) {
      if (!req.user.departmentId) {
        throw new Error('No academic department assigned to your user account.');
      }
      return req.user.departmentId;
    }

    // Super Admin / Admin fallback: query departmentId or first academic department
    if (req.query.departmentId) {
      return req.query.departmentId;
    }

    if (req.user.departmentId) {
      return req.user.departmentId;
    }

    const firstAcademicDept = await ClearanceDepartment.findOne({ isAcademicBranch: true, isActive: true });
    return firstAcademicDept ? firstAcademicDept._id : null;
  }

  /**
   * GET /api/v1/teaching-department/dashboard
   * Returns academic department info and aggregated 5 summary metrics:
   * Total Students, NDC Approved, NDC Pending, Students With Dues, Certificates Available.
   */
  public static async getDashboard(req: AuthRequest, res: Response): Promise<void> {
    try {
      const deptId = await TeachingDepartmentController.getEffectiveAcademicDepartmentId(req);
      if (!deptId) {
        res.status(400).json({ success: false, message: 'Academic department not resolved.' });
        return;
      }

      const department = await ClearanceDepartment.findById(deptId);
      if (!department) {
        res.status(404).json({ success: false, message: 'Academic department record not found.' });
        return;
      }

      const departmentStudents = await Student.find({ departmentId: deptId }).select('_id usn');
      const studentIds = departmentStudents.map((s) => s._id);

      const totalStudents = studentIds.length;

      if (totalStudents === 0) {
        res.status(200).json({
          success: true,
          data: {
            department,
            statistics: {
              totalStudents: 0,
              approved: 0,
              pending: 0,
              due: 0,
              certificatesAvailable: 0
            }
          }
        });
        return;
      }

      const requests = await NdcRequest.find({ studentId: { $in: studentIds } });

      let approved = 0;
      let pending = 0;
      let due = 0;

      for (const r of requests) {
        if (r.status === 'APPROVED') {
          approved++;
        } else if (r.status === 'BLOCKED') {
          due++;
        } else {
          pending++;
        }
      }

      // Count students with active valid certificates
      const certificatesAvailable = await NdcCertificate.countDocuments({
        studentId: { $in: studentIds },
        status: CertificateStatus.VALID
      });

      res.status(200).json({
        success: true,
        data: {
          department,
          statistics: {
            totalStudents,
            approved,
            pending,
            due,
            certificatesAvailable
          }
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * GET /api/v1/teaching-department/students
   * Supports pagination, search, status filter, batch filter, dueDepartment filter.
   * Returns enriched student list with inline clearance & due summaries.
   */
  public static async getStudents(req: AuthRequest, res: Response): Promise<void> {
    try {
      const deptId = await TeachingDepartmentController.getEffectiveAcademicDepartmentId(req);
      if (!deptId) {
        res.status(400).json({ success: false, message: 'Academic department not resolved.' });
        return;
      }

      const { search, status, batch, dueDepartment, page = '1', limit = '20' } = req.query;

      const studentQuery: any = { departmentId: deptId };

      if (batch) {
        studentQuery.batch = batch;
      }

      if (search) {
        const searchRegex = new RegExp(String(search), 'i');
        studentQuery.$or = [{ fullName: searchRegex }, { usn: searchRegex }, { email: searchRegex }];
      }

      const pageNum = parseInt(String(page), 10);
      const limitNum = parseInt(String(limit), 10);
      const skip = (pageNum - 1) * limitNum;

      const allDeptStudents = await Student.find(studentQuery)
        .populate('departmentId')
        .sort({ usn: 1 });

      const studentIds = allDeptStudents.map((s) => s._id);

      // Fetch NDC requests & clearance tasks for all department students
      const requests = await NdcRequest.find({ studentId: { $in: studentIds } }).populate('certificateId');
      const requestMap = new Map<string, any>(requests.map((r) => [String(r.studentId), r]));

      const requestIds = requests.map((r) => r._id);
      const clearances = await NdcClearance.find({ ndcRequestId: { $in: requestIds } }).populate('departmentId');

      const clearancesByReqMap = new Map<string, any[]>();
      for (const c of clearances) {
        const key = String(c.ndcRequestId);
        if (!clearancesByReqMap.has(key)) {
          clearancesByReqMap.set(key, []);
        }
        clearancesByReqMap.get(key)!.push(c);
      }

      // Enrich each student with clearance metrics & due details
      let enrichedStudents = allDeptStudents.map((student: any, index: number) => {
        const reqItem = requestMap.get(String(student._id));
        const reqClearances = reqItem ? clearancesByReqMap.get(String(reqItem._id)) || [] : [];

        const totalTasks = reqClearances.length;
        const clearedTasks = reqClearances.filter((c) => c.status === 'CLEARED' || c.status === 'NOT_APPLICABLE').length;
        const dueTasks = reqClearances.filter((c) => c.status === 'DUE');

        let ndcStatus = 'PENDING';
        if (reqItem) {
          if (reqItem.status === 'APPROVED') ndcStatus = 'APPROVED';
          else if (dueTasks.length > 0 || reqItem.status === 'BLOCKED') ndcStatus = 'DUE';
          else ndcStatus = 'PENDING';
        }

        const totalDueAmount = dueTasks.reduce((sum, c) => sum + (c.dueAmount || 0), 0);
        const dueDeptNames = Array.from(new Set(dueTasks.map((c) => (c.departmentId as any)?.name || 'Department'))).join(', ');
        const primaryDueReason = dueTasks.length > 0 ? dueTasks[0].dueDetails || dueTasks[0].remarks || 'Outstanding Dues' : '';

        const certNo = reqItem?.certificateId?.certificateNumber || (ndcStatus === 'APPROVED' ? 'Generated' : '-');

        return {
          slNo: index + 1,
          _id: student._id,
          studentId: student.studentId,
          usn: student.usn,
          fullName: student.fullName,
          email: student.email,
          phone: student.phone,
          batch: student.batch,
          academicYear: student.academicYear,
          section: student.section,
          departmentName: student.departmentId?.name || 'Academic Dept',
          ndcStatus,
          progress: {
            cleared: clearedTasks,
            total: totalTasks,
            percentage: totalTasks > 0 ? Math.round((clearedTasks / totalTasks) * 100) : 0
          },
          duesCount: dueTasks.length,
          dueDepartment: dueDeptNames || '-',
          dueReason: primaryDueReason || '-',
          dueAmount: totalDueAmount,
          certificateNumber: certNo,
          certificateId: reqItem?.certificateId?._id || reqItem?.certificateId || null,
          requestId: reqItem?._id || null
        };
      });

      // Filter by NDC Status if provided
      if (status) {
        const targetStatus = String(status).toUpperCase();
        if (targetStatus === 'WITH_DUES' || targetStatus === 'DUE') {
          enrichedStudents = enrichedStudents.filter((s) => s.ndcStatus === 'DUE' || s.duesCount > 0);
        } else if (targetStatus === 'CERTIFICATES_AVAILABLE' || targetStatus === 'APPROVED') {
          enrichedStudents = enrichedStudents.filter((s) => s.ndcStatus === 'APPROVED');
        } else if (targetStatus === 'PENDING') {
          enrichedStudents = enrichedStudents.filter((s) => s.ndcStatus === 'PENDING');
        }
      }

      // Filter by Due Department name if provided
      if (dueDepartment) {
        const searchDept = String(dueDepartment).toLowerCase();
        enrichedStudents = enrichedStudents.filter((s) => s.dueDepartment.toLowerCase().includes(searchDept));
      }

      const totalRecords = enrichedStudents.length;
      const paginatedRows = enrichedStudents.slice(skip, skip + limitNum).map((s, idx) => ({
        ...s,
        slNo: skip + idx + 1
      }));

      res.status(200).json({
        success: true,
        data: paginatedRows,
        pagination: {
          total: totalRecords,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(totalRecords / limitNum)
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * GET /api/v1/teaching-department/students/:studentId
   * Verified student details & full clearance task overview for teaching faculty.
   */
  public static async getStudentById(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { studentId } = req.params;
      const deptId = await TeachingDepartmentController.getEffectiveAcademicDepartmentId(req);

      const student = await Student.findById(studentId).populate('departmentId');
      if (!student) {
        res.status(404).json({ success: false, message: 'Student record not found.' });
        return;
      }

      // Backend Security Enforcement: Check academic department match
      if (req.user.role === UserRole.HOD && String(student.departmentId?._id || student.departmentId) !== String(deptId)) {
        res.status(403).json({ success: false, message: 'Forbidden: You can only access students from your academic department.' });
        return;
      }

      const ndcRequest = await NdcRequest.findOne({ studentId: student._id }).populate('certificateId');
      const clearances = ndcRequest
        ? await NdcClearance.find({ ndcRequestId: ndcRequest._id }).populate('departmentId').populate('reviewedBy', 'name email role')
        : [];

      res.status(200).json({
        success: true,
        data: {
          student,
          ndcRequest,
          clearances
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * GET /api/v1/teaching-department/students/:studentId/dues
   * Transparent due breakdown showing: Department, Reason, Remarks, Due Amount, Date Reported, Status.
   */
  public static async getStudentDues(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { studentId } = req.params;
      const deptId = await TeachingDepartmentController.getEffectiveAcademicDepartmentId(req);

      const student = await Student.findById(studentId);
      if (!student) {
        res.status(404).json({ success: false, message: 'Student record not found.' });
        return;
      }

      if (req.user.role === UserRole.HOD && String(student.departmentId) !== String(deptId)) {
        res.status(403).json({ success: false, message: 'Forbidden: Access restricted to your academic department.' });
        return;
      }

      const ndcRequest = await NdcRequest.findOne({ studentId: student._id });
      if (!ndcRequest) {
        res.status(200).json({ success: true, student, dues: [], totalDueAmount: 0 });
        return;
      }

      const dueClearances = await NdcClearance.find({
        ndcRequestId: ndcRequest._id,
        status: 'DUE'
      }).populate('departmentId').populate('reviewedBy', 'name email role');

      const formattedDues = dueClearances.map((c: any) => ({
        clearanceId: c._id,
        departmentName: c.departmentId?.name || 'Clearance Department',
        departmentCode: c.departmentId?.code || 'DEPT',
        dueDetails: c.dueDetails || c.remarks || 'Outstanding departmental due',
        remarks: c.remarks || 'N/A',
        dueAmount: c.dueAmount || 0,
        reportedBy: (c.reviewedBy as any)?.name || 'Department Officer',
        reportedAt: c.reviewedAt || c.updatedAt,
        status: c.status
      }));

      const totalDueAmount = formattedDues.reduce((sum, d) => sum + d.dueAmount, 0);

      res.status(200).json({
        success: true,
        student: {
          fullName: student.fullName,
          usn: student.usn,
          batch: student.batch
        },
        dues: formattedDues,
        totalDueAmount
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * GET /api/v1/teaching-department/certificates/:certificateId/download
   * Streams PDF certificate to authorized academic faculty after verifying department match & eligibility.
   */
  public static async downloadCertificate(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { certificateId } = req.params;
      const deptId = await TeachingDepartmentController.getEffectiveAcademicDepartmentId(req);

      const certificate = await NdcCertificate.findById(certificateId).populate('studentId');
      if (!certificate) {
        res.status(404).json({ success: false, message: 'Certificate record not found.' });
        return;
      }

      if (certificate.status === CertificateStatus.REVOKED) {
        res.status(400).json({ success: false, message: 'Cannot download a revoked certificate.' });
        return;
      }

      const student = await Student.findById(certificate.studentId?._id || certificate.studentId);
      if (!student) {
        res.status(404).json({ success: false, message: 'Associated student record not found.' });
        return;
      }

      // Academic Department Verification
      if (req.user.role === UserRole.HOD && String(student.departmentId) !== String(deptId)) {
        res.status(403).json({
          success: false,
          message: 'Forbidden: You can only download certificates for students in your academic department.'
        });
        return;
      }

      const pdfPathStr = certificate.pdfPath || `uploads/certificates/NDC_${certificate.certificateNumber.replace(/[\/\\:]/g, '_')}.pdf`;

      let fullPath = path.isAbsolute(pdfPathStr)
        ? pdfPathStr
        : path.resolve(process.cwd(), pdfPathStr.replace(/^\//, ''));

      // Always verify clearance tasks & ensure ZERO dues or holds
      const studentDoc = await Student.findById(certificate.studentId?._id || certificate.studentId).populate('departmentId');
      const NdcClearance = (await import('../models/NdcClearance')).default;
      const clearanceDocs = await NdcClearance.find({ ndcRequestId: certificate.ndcRequestId })
        .populate('departmentId')
        .populate('reviewedBy', 'name role')
        .sort({ createdAt: 1 });

      const hasUnresolved = clearanceDocs.some((c: any) => 
        c.status === 'DUE' || 
        c.status === 'ON_HOLD' || 
        c.status === 'PENDING' || 
        (c.dueAmount && c.dueAmount > 0)
      );

      if (hasUnresolved || clearanceDocs.length === 0) {
        res.status(400).json({
          success: false,
          message: 'Cannot download certificate: Student has pending departmental dues, unresolved holds, or incomplete clearance tasks.'
        });
        return;
      }

      const clearanceItems = clearanceDocs.map((c: any) => ({
        departmentName: c.departmentId?.name || 'Department Desk',
        departmentCode: c.departmentId?.code || 'DEPT',
        status: c.status || 'CLEARED',
        approvalTimestamp: c.reviewedAt || c.updatedAt || certificate.issuedAt || new Date(),
        reviewedByName: c.reviewedBy?.name || 'Clearance Officer'
      }));

      await PdfService.generateCertificatePdf(
        {
          certificateNumber: certificate.certificateNumber,
          studentName: studentDoc?.fullName || certificate.studentName || 'Student Name',
          usn: studentDoc?.usn || certificate.studentUsn || 'USN',
          departmentName: (studentDoc?.departmentId as any)?.name || certificate.departmentName || 'General',
          batch: studentDoc?.batch || '2022-2026',
          academicYear: studentDoc?.academicYear || '2025-2026',
          issuedAt: certificate.issuedAt || new Date(),
          hodName: (studentDoc?.departmentId as any)?.hodName,
          clearances: clearanceItems
        },
        fullPath
      );

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="NDC_${certificate.certificateNumber.replace(/[\/\\:]/g, '_')}.pdf"`);

      const fileStream = fs.createReadStream(fullPath);
      fileStream.pipe(res);
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}
