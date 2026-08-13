import { Response } from 'express';
import fs from 'fs';
import path from 'path';
import NdcCertificate from '../models/NdcCertificate';
import Student from '../models/Student';
import ClearanceDepartment from '../models/ClearanceDepartment';
import { CertificateService } from '../services/CertificateService';
import { PdfService } from '../services/PdfService';
import { AuditService } from '../services/AuditService';
import { CertificateStatus } from '../constants/statuses';
import { AuthRequest } from '../middleware/auth';
import { UserRole } from '../constants/roles';

export class CertificateController {
  public static async getAllCertificates(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { search, status, page = '1', limit = '20' } = req.query;
      const query: any = {};

      if (status) query.status = status;

      if (search) {
        const matchingStudents = await Student.find({
          $or: [
            { usn: new RegExp(String(search), 'i') },
            { fullName: new RegExp(String(search), 'i') }
          ]
        }).select('_id');

        const studentIds = matchingStudents.map((s) => s._id);
        query.$or = [
          { certificateNumber: new RegExp(String(search), 'i') },
          { studentId: { $in: studentIds } }
        ];
      }

      const pageNum = parseInt(String(page), 10);
      const limitNum = parseInt(String(limit), 10);
      const skip = (pageNum - 1) * limitNum;

      const total = await NdcCertificate.countDocuments(query);
      const certificates = await NdcCertificate.find(query)
        .populate({ path: 'studentId', populate: { path: 'departmentId' } })
        .populate('ndcRequestId')
        .populate('issuedBy', 'name email role')
        .populate('revokedBy', 'name email role')
        .sort({ issuedAt: -1 })
        .skip(skip)
        .limit(limitNum);

      res.status(200).json({
        success: true,
        data: certificates,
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

  public static async getStudentCertificates(req: AuthRequest, res: Response): Promise<void> {
    try {
      const studentId = req.params.studentId || req.user.associatedStudentId;
      if (!studentId) {
        res.status(400).json({ success: false, message: 'Student ID required.' });
        return;
      }

      // Auto-generate missing certificates for fully cleared requests
      const { default: NdcRequest } = await import('../models/NdcRequest');
      const { default: NdcClearance } = await import('../models/NdcClearance');

      const requests = await NdcRequest.find({ studentId });
      for (const r of requests) {
        const clearances = await NdcClearance.find({ ndcRequestId: r._id });
        const allCleared = clearances.length > 0 && clearances.every((c) => c.status === 'CLEARED' || c.status === 'NOT_APPLICABLE');
        if (allCleared) {
          const existingCert = await NdcCertificate.findOne({ ndcRequestId: r._id, status: 'VALID' });
          if (!existingCert) {
            await CertificateService.generateCertificate(r._id, req.user._id, req);
          }
        }
      }

      const certificates = await NdcCertificate.find({ studentId })
        .populate({ path: 'studentId', populate: { path: 'departmentId' } })
        .populate('ndcRequestId')
        .sort({ issuedAt: -1 });

      res.status(200).json({ success: true, data: certificates });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async downloadPdf(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const certificate = await NdcCertificate.findById(id).populate('studentId');
      if (!certificate) {
        res.status(404).json({ success: false, message: 'Certificate not found.' });
        return;
      }

      // Authorization check: Students can only download their own certificate
      const targetStudentId = certificate.studentId?._id || certificate.studentId;
      if (req.user.role === UserRole.STUDENT) {
        const student = await Student.findById(req.user.associatedStudentId);
        const certUsn = certificate.studentUsn || (certificate.studentId as any)?.usn;
        const certStudentIdStr = String(targetStudentId || '');
        const userStudentIdStr = String(req.user.associatedStudentId || '');

        const isIdMatch = userStudentIdStr && certStudentIdStr === userStudentIdStr;
        const isUsnMatch = student && certUsn && student.usn.toUpperCase() === certUsn.toUpperCase();

        if (!isIdMatch && !isUsnMatch) {
          res.status(403).json({ success: false, message: 'Unauthorized to download this certificate.' });
          return;
        }
      }

      if (!certificate.pdfPath) {
        res.status(404).json({ success: false, message: 'PDF file path not recorded.' });
        return;
      }

      let fullPath = path.isAbsolute(certificate.pdfPath)
        ? certificate.pdfPath
        : path.resolve(process.cwd(), certificate.pdfPath.replace(/^\//, ''));

      if (!fs.existsSync(fullPath)) {
        // Re-render PDF on the fly if missing from storage
        const updatedCert = await CertificateService.generateCertificate(certificate.ndcRequestId, req.user._id, req);
        if (updatedCert && updatedCert.pdfPath) {
          fullPath = path.isAbsolute(updatedCert.pdfPath)
            ? updatedCert.pdfPath
            : path.resolve(process.cwd(), updatedCert.pdfPath.replace(/^\//, ''));
        }
      }

      if (!fs.existsSync(fullPath)) {
        res.status(404).json({ success: false, message: `PDF file not found at: ${fullPath}` });
        return;
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="NDC_${certificate.certificateNumber.replace(/[\/\\:]/g, '_')}.pdf"`);

      const fileStream = fs.createReadStream(fullPath);
      fileStream.on('error', (streamErr) => {
        if (!res.headersSent) {
          res.status(500).json({ success: false, message: 'Error streaming PDF file.' });
        }
      });
      fileStream.pipe(res);
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async revokeCertificate(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { revocationReason } = req.body;

      if (!revocationReason || revocationReason.trim() === '') {
        res.status(400).json({ success: false, message: 'Revocation reason is mandatory.' });
        return;
      }

      const revokedCert = await CertificateService.revokeCertificate(id, revocationReason, req.user._id, req);
      res.status(200).json({
        success: true,
        message: `Certificate [${revokedCert.certificateNumber}] has been revoked. Number permanently retired.`,
        data: revokedCert
      });
    } catch (err: any) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  public static async reissueCertificate(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { ndcRequestId } = req.body;
      const newCert = await CertificateService.reissueCertificate(ndcRequestId, req.user._id, req);
      res.status(200).json({
        success: true,
        message: `New certificate reissued with number [${newCert.certificateNumber}].`,
        data: newCert
      });
    } catch (err: any) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  /**
   * Admin Option: Force Regenerate Certificate PDF file & refresh metadata.
   */
  public static async regenerateCertificate(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const certificate = await NdcCertificate.findById(id).populate('studentId');
      if (!certificate) {
        res.status(404).json({ success: false, message: 'Certificate record not found.' });
        return;
      }

      const student = await Student.findById(certificate.studentId?._id || certificate.studentId);
      const department = student ? await ClearanceDepartment.findById(student.departmentId) : null;

      const pdfPathStr = certificate.pdfPath || `uploads/certificates/NDC_${certificate.certificateNumber.replace(/[\/\\:]/g, '_')}.pdf`;
      let fullPath = path.isAbsolute(pdfPathStr)
        ? pdfPathStr
        : path.resolve(process.cwd(), pdfPathStr.replace(/^\//, ''));

      // Force PDF re-rendering using latest template
      await PdfService.generateCertificatePdf(
        {
          certificateNumber: certificate.certificateNumber,
          studentName: student?.fullName || certificate.studentName || 'Student Name',
          usn: student?.usn || certificate.studentUsn || 'USN',
          departmentName: department ? department.name : certificate.departmentName || 'General',
          batch: student?.batch || '2022-2026',
          academicYear: student?.academicYear || '2025-2026',
          issuedAt: certificate.issuedAt || new Date()
        },
        fullPath
      );

      // Update certificate record
      certificate.updatedAt = new Date();
      await certificate.save();

      await AuditService.log(
        req,
        'CERTIFICATE_REGENERATED',
        'NdcCertificate',
        `Admin regenerated certificate PDF for student [${certificate.studentUsn}].`
      );

      res.status(200).json({
        success: true,
        message: `Certificate [${certificate.certificateNumber}] regenerated successfully.`,
        data: certificate
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async regenerateByStudentId(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { studentId } = req.params;
      const certificate = await NdcCertificate.findOne({ studentId, status: CertificateStatus.VALID }).populate('studentId');
      if (!certificate) {
        res.status(404).json({ success: false, message: 'No valid certificate found for this student.' });
        return;
      }

      req.params.id = String(certificate._id);
      return CertificateController.regenerateCertificate(req, res);
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}
