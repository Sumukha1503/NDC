import path from 'path';
import fs from 'fs';
import mongoose from 'mongoose';
import CertificateSequence from '../models/CertificateSequence';
import NdcCertificate from '../models/NdcCertificate';
import NdcRequest from '../models/NdcRequest';
import Student from '../models/Student';
import ClearanceDepartment from '../models/ClearanceDepartment';
import Setting from '../models/Setting';
import { CertificateStatus, DepartmentClearanceStatus, NdcRequestStatus } from '../constants/statuses';
import { PdfService } from './PdfService';
import { AuditService } from './AuditService';

export class CertificateService {
  /**
   * Atomically generate a unique certificate number.
   * Format: NDC/{DEPT_CODE}/{YEAR}/{COUNTER_6_DIGITS} (or prefix from settings)
   */
  public static async generateUniqueCertificateNumber(departmentCode: string = 'GEN'): Promise<string> {
    const currentYear = new Date().getFullYear();
    const settings = await Setting.findOne();
    const prefixStr = settings?.certificatePrefix || 'NDC/MCE/';

    // Find and update sequence atomically
    const sequence = await CertificateSequence.findOneAndUpdate(
      { key: 'NDC', year: currentYear },
      { $inc: { currentNumber: 1 } },
      { new: true, upsert: true }
    );

    const formattedCounter = String(sequence.currentNumber).padStart(6, '0');
    return `${prefixStr}${departmentCode}/${currentYear}/${formattedCounter}`;
  }

  /**
   * Generate an official No Due Certificate for an APPROVED NDC request.
   */
  public static async generateCertificate(
    ndcRequestId: string | mongoose.Types.ObjectId,
    issuedByUserId?: string | mongoose.Types.ObjectId,
    reqObj?: any
  ): Promise<any> {
    const request = await NdcRequest.findById(ndcRequestId);
    if (!request) {
      throw new Error('NDC Request not found.');
    }

    const student = await Student.findById(request.studentId);
    const department = student ? await ClearanceDepartment.findById(student.departmentId) : null;

    // Strict Validation: Query all clearance tasks and ensure ZERO dues, holds, or pending tasks
    const NdcClearance = (await import('../models/NdcClearance')).default;
    const clearanceDocs = await NdcClearance.find({ ndcRequestId: request._id })
      .populate('departmentId')
      .populate('reviewedBy', 'name role')
      .sort({ createdAt: 1 });

    const hasDuesOrHolds = clearanceDocs.some((c: any) => 
      c.status === DepartmentClearanceStatus.DUE || 
      c.status === DepartmentClearanceStatus.ON_HOLD || 
      c.status === DepartmentClearanceStatus.PENDING ||
      (c.dueAmount && c.dueAmount > 0)
    );

    if (hasDuesOrHolds || clearanceDocs.length === 0) {
      throw new Error('Cannot generate or provide certificate: Student has pending departmental dues, unresolved holds, or pending evaluations.');
    }

    const existingCert = await NdcCertificate.findOne({
      ndcRequestId: request._id,
      status: CertificateStatus.VALID
    });

    const clearanceItems = clearanceDocs.map((c: any) => ({
      departmentName: c.departmentId?.name || 'Department Desk',
      departmentCode: c.departmentId?.code || 'DEPT',
      status: c.status || 'CLEARED',
      approvalTimestamp: c.reviewedAt || c.updatedAt || new Date(),
      reviewedByName: c.reviewedBy?.name || 'Clearance Officer'
    }));

    if (existingCert) {
      if (existingCert.pdfPath) {
        const existingPdfFullPath = path.isAbsolute(existingCert.pdfPath)
          ? existingCert.pdfPath
          : path.resolve(process.cwd(), existingCert.pdfPath.replace(/^\//, ''));

        if (!fs.existsSync(existingPdfFullPath)) {
          // Re-render PDF file on the fly if missing on disk
          await PdfService.generateCertificatePdf(
            {
              certificateNumber: existingCert.certificateNumber,
              studentName: student?.fullName || existingCert.studentName || 'Student Name',
              usn: student?.usn || existingCert.studentUsn || 'USN',
              departmentName: department ? department.name : existingCert.departmentName || 'General',
              batch: student?.batch || '2022-2026',
              academicYear: student?.academicYear || '2025-2026',
              issuedAt: existingCert.issuedAt || new Date(),
              hodName: department?.hodName,
              clearances: clearanceItems
            },
            existingPdfFullPath
          );
        }
      }
      return existingCert;
    }

    if (!student) {
      throw new Error('Student record associated with this request was not found.');
    }

    const deptCode = department ? department.code : 'GEN';

    // Generate unique Certificate Number atomically
    const certificateNumber = await this.generateUniqueCertificateNumber(deptCode);

    // Build PDF output path
    const filename = `NDC_${certificateNumber.replace(/[\/\\:]/g, '_')}.pdf`;
    const uploadsDir = path.resolve(process.cwd(), 'uploads/certificates');
    const pdfPath = path.join(uploadsDir, filename);

    // Render PDF with Itemized Department Approval Timestamps
    await PdfService.generateCertificatePdf(
      {
        certificateNumber,
        studentName: student.fullName,
        usn: student.usn,
        departmentName: department ? department.name : student.departmentName || 'General',
        batch: student.batch,
        academicYear: student.academicYear,
        issuedAt: new Date(),
        hodName: department?.hodName,
        clearances: clearanceItems
      },
      pdfPath
    );

    // Save Certificate Document
    const certificate = await NdcCertificate.create({
      certificateNumber,
      ndcRequestId: request._id,
      studentId: student._id,
      studentName: student.fullName,
      studentUsn: student.usn,
      departmentName: department ? department.name : student.departmentName || 'General',
      issuedAt: new Date(),
      issuedBy: issuedByUserId ? new mongoose.Types.ObjectId(issuedByUserId.toString()) : undefined,
      pdfPath: `/uploads/certificates/${filename}`,
      status: CertificateStatus.VALID
    });

    // Link certificate to request
    request.certificateId = certificate._id as mongoose.Types.ObjectId;
    request.completedAt = new Date();
    await request.save();

    await AuditService.log(
      reqObj || null,
      'CERTIFICATE_GENERATED',
      'NdcCertificate',
      `Issued No Due Certificate [${certificateNumber}] for student [${student.usn}] (${student.fullName}).`,
      certificate._id
    );

    return certificate;
  }

  /**
   * Revoke an issued certificate. The certificate number is retired permanently.
   */
  public static async revokeCertificate(
    certificateId: string,
    revocationReason: string,
    revokedByUserId: string,
    reqObj?: any
  ): Promise<any> {
    const certificate = await NdcCertificate.findById(certificateId);
    if (!certificate) {
      throw new Error('Certificate not found.');
    }

    if (certificate.status === CertificateStatus.REVOKED) {
      throw new Error('Certificate is already revoked.');
    }

    certificate.status = CertificateStatus.REVOKED;
    certificate.revokedAt = new Date();
    certificate.revokedBy = new mongoose.Types.ObjectId(revokedByUserId);
    certificate.revocationReason = revocationReason;
    await certificate.save();

    await AuditService.log(
      reqObj || null,
      'CERTIFICATE_REVOKED',
      'NdcCertificate',
      `Revoked certificate [${certificate.certificateNumber}]. Reason: ${revocationReason}`,
      certificate._id,
      { status: CertificateStatus.VALID },
      { status: CertificateStatus.REVOKED, revocationReason }
    );

    return certificate;
  }

  /**
   * Reissue a new certificate for an APPROVED request.
   * Generates a NEW certificate number and marks the previous certificate as replaced.
   */
  public static async reissueCertificate(
    ndcRequestId: string,
    adminUserId: string,
    reqObj?: any
  ): Promise<any> {
    const request = await NdcRequest.findById(ndcRequestId);
    if (!request) {
      throw new Error('NDC Request not found.');
    }

    if (request.status !== NdcRequestStatus.APPROVED) {
      throw new Error('Cannot reissue certificate for unapproved NDC request.');
    }

    // Mark current active certificate as replaced if exists
    const currentCert = await NdcCertificate.findOne({
      ndcRequestId: request._id,
      status: CertificateStatus.VALID
    });

    if (currentCert) {
      currentCert.isReplaced = true;
      await currentCert.save();
    }

    // Generate brand new certificate with new certificate number
    const newCert = await this.generateCertificate(request._id, adminUserId, reqObj);

    if (currentCert) {
      currentCert.replacementCertificateId = newCert._id as mongoose.Types.ObjectId;
      await currentCert.save();
    }

    return newCert;
  }
}
