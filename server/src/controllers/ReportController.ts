import { Request, Response } from 'express';
import xlsx from 'xlsx';
import Student from '../models/Student';
import NdcRequest from '../models/NdcRequest';
import NdcClearance from '../models/NdcClearance';
import NdcCertificate from '../models/NdcCertificate';
import ClearanceDepartment from '../models/ClearanceDepartment';
import { AuthRequest } from '../middleware/auth';

export class ReportController {
  public static async getDashboardStats(req: AuthRequest, res: Response): Promise<void> {
    try {
      const totalStudents = await Student.countDocuments();
      const activeStudents = await Student.countDocuments({ isActive: true });

      const totalRequests = await NdcRequest.countDocuments();
      const pendingRequests = await NdcRequest.countDocuments({ status: 'PENDING' });
      const inProgressRequests = await NdcRequest.countDocuments({ status: 'IN_PROGRESS' });
      const blockedRequests = await NdcRequest.countDocuments({ status: 'BLOCKED' });
      const approvedRequests = await NdcRequest.countDocuments({ status: 'APPROVED' });

      const totalCertificates = await NdcCertificate.countDocuments();
      const validCertificates = await NdcCertificate.countDocuments({ status: 'VALID' });
      const revokedCertificates = await NdcCertificate.countDocuments({ status: 'REVOKED' });

      // Department wise statistics breakdown
      const departments = await ClearanceDepartment.find({ isActive: true });
      const departmentStats = [];

      for (const dept of departments) {
        const totalClearances = await NdcClearance.countDocuments({ departmentId: dept._id });
        const cleared = await NdcClearance.countDocuments({ departmentId: dept._id, status: 'CLEARED' });
        const due = await NdcClearance.countDocuments({ departmentId: dept._id, status: 'DUE' });
        const onHold = await NdcClearance.countDocuments({ departmentId: dept._id, status: 'ON_HOLD' });
        const pending = await NdcClearance.countDocuments({ departmentId: dept._id, status: 'PENDING' });
        const notApplicable = await NdcClearance.countDocuments({ departmentId: dept._id, status: 'NOT_APPLICABLE' });

        const percentage = totalClearances > 0 ? Math.round(((cleared + notApplicable) / totalClearances) * 100) : 0;

        departmentStats.push({
          departmentId: dept._id,
          name: dept.name,
          code: dept.code,
          total: totalClearances,
          cleared,
          due,
          onHold,
          pending,
          notApplicable,
          completionPercentage: percentage
        });
      }

      res.status(200).json({
        success: true,
        stats: {
          students: { total: totalStudents, active: activeStudents },
          requests: { total: totalRequests, pending: pendingRequests, inProgress: inProgressRequests, blocked: blockedRequests, approved: approvedRequests },
          certificates: { total: totalCertificates, valid: validCertificates, revoked: revokedCertificates },
          departmentStats
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async exportReport(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { type = 'NdcStatus', format = 'xlsx', departmentId, batch, status } = req.query;

      let exportData: any[] = [];
      let filename = `Report_${type}_${Date.now()}`;

      if (type === 'StudentNdcStatus') {
        const query: any = {};
        if (status) query.status = status;

        const requests = await NdcRequest.find(query)
          .populate({ path: 'studentId', populate: { path: 'departmentId' } })
          .populate('certificateId')
          .sort({ submittedAt: -1 });

        exportData = requests.map((r: any) => ({
          'Request Number': r.requestNumber,
          USN: r.studentId?.usn || 'N/A',
          'Student Name': r.studentId?.fullName || 'N/A',
          Department: r.studentId?.departmentId?.name || 'N/A',
          Batch: r.studentId?.batch || 'N/A',
          Status: r.status,
          'Submitted Date': new Date(r.submittedAt).toLocaleDateString(),
          'Certificate Number': r.certificateId?.certificateNumber || 'N/A'
        }));
      } else if (type === 'DepartmentClearance') {
        const query: any = {};
        if (departmentId) query.departmentId = departmentId;
        if (status) query.status = status;

        const clearances = await NdcClearance.find(query)
          .populate({ path: 'studentId', populate: { path: 'departmentId' } })
          .populate('departmentId')
          .populate('ndcRequestId')
          .populate('reviewedBy', 'name email');

        exportData = clearances.map((c: any) => ({
          USN: c.studentId?.usn || 'N/A',
          'Student Name': c.studentId?.fullName || 'N/A',
          Department: c.departmentId?.name || 'N/A',
          'Clearance Status': c.status,
          Remarks: c.remarks || '',
          'Due Amount (₹)': c.dueAmount || 0,
          'Due Details': c.dueDetails || '',
          'Reviewed By': c.reviewedBy?.name || 'N/A',
          'Reviewed Date': c.reviewedAt ? new Date(c.reviewedAt).toLocaleDateString() : 'N/A'
        }));
      } else if (type === 'CertificateReport') {
        const certs = await NdcCertificate.find()
          .populate({ path: 'studentId', populate: { path: 'departmentId' } })
          .populate('issuedBy', 'name email');

        exportData = certs.map((c: any) => ({
          'Certificate Number': c.certificateNumber,
          USN: c.studentId?.usn || 'N/A',
          'Student Name': c.studentId?.fullName || 'N/A',
          Department: c.studentId?.departmentId?.name || 'N/A',
          Batch: c.studentId?.batch || 'N/A',
          Status: c.status,
          'Issue Date': new Date(c.issuedAt).toLocaleDateString(),
          'Issued By': c.issuedBy?.name || 'System Auto',
          'Revocation Reason': c.revocationReason || 'N/A'
        }));
      }

      if (exportData.length === 0) {
        exportData = [{ Note: 'No records found matching specified filters.' }];
      }

      const worksheet = xlsx.utils.json_to_sheet(exportData);
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, worksheet, 'Report');

      const isCsv = String(format).toLowerCase() === 'csv';
      const fileType = isCsv ? 'csv' : 'xlsx';
      const buffer = xlsx.write(workbook, { type: 'buffer', bookType: fileType as any });

      const contentType = isCsv
        ? 'text/csv'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename=${filename}.${fileType}`);
      res.status(200).send(buffer);
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}
