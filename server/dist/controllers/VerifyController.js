"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VerifyController = void 0;
const NdcCertificate_1 = __importDefault(require("../models/NdcCertificate"));
const Student_1 = __importDefault(require("../models/Student"));
const ClearanceDepartment_1 = __importDefault(require("../models/ClearanceDepartment"));
class VerifyController {
    /**
     * Public verification by Certificate Number only.
     * NO MongoDB ID exposure, NO QR code, rate-limited.
     */
    static async verifyCertificate(req, res) {
        try {
            const { certificateNumber } = req.body;
            if (!certificateNumber || typeof certificateNumber !== 'string') {
                res.status(400).json({ success: false, status: 'INVALID_INPUT', message: 'Certificate number is required.' });
                return;
            }
            const formattedNumber = certificateNumber.trim().toUpperCase();
            const certificate = await NdcCertificate_1.default.findOne({ certificateNumber: formattedNumber });
            if (!certificate) {
                res.status(200).json({
                    success: true,
                    status: 'NOT_FOUND',
                    message: 'Certificate not found. Please verify the certificate number.'
                });
                return;
            }
            const student = await Student_1.default.findById(certificate.studentId);
            const department = student ? await ClearanceDepartment_1.default.findById(student.departmentId) : null;
            if (certificate.status === 'REVOKED') {
                res.status(200).json({
                    success: true,
                    status: 'REVOKED',
                    message: 'This certificate has been REVOKED by institutional administration.',
                    certificate: {
                        certificateNumber: certificate.certificateNumber,
                        studentName: student ? student.fullName : 'N/A',
                        usn: student ? student.usn : 'N/A',
                        departmentName: department ? department.name : 'N/A',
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
                    studentName: student ? student.fullName : 'N/A',
                    usn: student ? student.usn : 'N/A',
                    departmentName: department ? department.name : 'N/A',
                    batch: student ? student.batch : 'N/A',
                    academicYear: student ? student.academicYear : 'N/A',
                    issuedAt: certificate.issuedAt
                }
            });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
}
exports.VerifyController = VerifyController;
