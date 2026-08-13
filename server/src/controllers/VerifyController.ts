import { Request, Response } from 'express';
import NdcCertificate from '../models/NdcCertificate';
import Student from '../models/Student';
import ClearanceDepartment from '../models/ClearanceDepartment';

export class VerifyController {
  /**
   * Verification endpoint supporting:
   * 1. Full Certificate Number (e.g. NDC/MCE/IS/2026/000001)
   * 2. Branch Code + Academic Year + Short 3-digit Sequence (e.g. Branch: IS, Year: 2026, ShortCode: 001 -> NDC/MCE/IS/2026/000001)
   * 3. USN Search (e.g. 4MC23IS112)
   */
  public static async verifyCertificate(req: Request, res: Response): Promise<void> {
    try {
      const { certificateNumber, branchCode, year, shortCode } = req.body;

      if (!certificateNumber && (!branchCode || !shortCode)) {
        res.status(400).json({
          success: false,
          status: 'INVALID_INPUT',
          message: 'Provide either a Certificate Number/USN or Branch Code + Sequence Number.'
        });
        return;
      }

      let queryCondition: any = null;

      if (branchCode && shortCode) {
        const branch = String(branchCode).trim().toUpperCase();
        const yr = String(year || new Date().getFullYear()).trim();
        const rawSeq = String(shortCode).trim().replace(/\D/g, '');
        const paddedSeq = rawSeq.padStart(6, '0');

        const fullCertNo = `NDC/MCE/${branch}/${yr}/${paddedSeq}`;
        queryCondition = {
          $or: [
            { certificateNumber: fullCertNo },
            { certificateNumber: new RegExp(`${branch}/${yr}/${paddedSeq}$`, 'i') },
            { certificateNumber: new RegExp(`${branch}/.*${rawSeq}$`, 'i') }
          ]
        };
      } else if (certificateNumber) {
        const formattedInput = String(certificateNumber).trim().toUpperCase();

        if (/^\d{1,6}$/.test(formattedInput)) {
          const paddedSeq = formattedInput.padStart(6, '0');
          queryCondition = {
            $or: [
              { certificateNumber: new RegExp(`${paddedSeq}$`, 'i') }
            ]
          };
        } else {
          const matchedStudent = await Student.findOne({ usn: formattedInput });
          queryCondition = {
            $or: [
              { certificateNumber: formattedInput },
              { studentUsn: formattedInput },
              ...(matchedStudent ? [{ studentId: matchedStudent._id }] : [])
            ]
          };
        }
      }

      const certificate = await NdcCertificate.findOne(queryCondition).sort({ createdAt: -1 });

      if (!certificate) {
        res.status(200).json({
          success: true,
          status: 'NOT_FOUND',
          message: 'Certificate not found. Please double check the branch code, academic year, and sequence number.'
        });
        return;
      }

      const student = await Student.findById(certificate.studentId);
      const department = student ? await ClearanceDepartment.findById(student.departmentId) : null;

      const displayStudentName = student ? student.fullName : certificate.studentName || 'N/A';
      const displayUsn = student ? student.usn : certificate.studentUsn || 'N/A';
      const displayDeptName = department ? department.name : certificate.departmentName || 'N/A';

      if (certificate.status === 'REVOKED') {
        res.status(200).json({
          success: true,
          status: 'REVOKED',
          message: 'This certificate has been REVOKED by institutional administration.',
          certificate: {
            certificateNumber: certificate.certificateNumber,
            studentName: displayStudentName,
            usn: displayUsn,
            departmentName: displayDeptName,
            issuedAt: certificate.issuedAt,
            revokedAt: certificate.revokedAt,
            revocationReason: certificate.revocationReason || 'Issued in error or invalidated'
          }
        });
        return;
      }

      // Valid Certificate
      res.status(200).json({
        success: true,
        status: 'VALID',
        message: 'Certificate is VALID and officially recorded.',
        certificate: {
          certificateNumber: certificate.certificateNumber,
          studentName: displayStudentName,
          usn: displayUsn,
          departmentName: displayDeptName,
          batch: student ? student.batch : 'N/A',
          academicYear: student ? student.academicYear : 'N/A',
          issuedAt: certificate.issuedAt
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}
