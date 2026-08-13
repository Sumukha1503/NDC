"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificateService = void 0;
const path_1 = __importDefault(require("path"));
const mongoose_1 = __importDefault(require("mongoose"));
const CertificateSequence_1 = __importDefault(require("../models/CertificateSequence"));
const NdcCertificate_1 = __importDefault(require("../models/NdcCertificate"));
const NdcRequest_1 = __importDefault(require("../models/NdcRequest"));
const Student_1 = __importDefault(require("../models/Student"));
const ClearanceDepartment_1 = __importDefault(require("../models/ClearanceDepartment"));
const Setting_1 = __importDefault(require("../models/Setting"));
const statuses_1 = require("../constants/statuses");
const PdfService_1 = require("./PdfService");
const AuditService_1 = require("./AuditService");
class CertificateService {
    /**
     * Atomically generate a unique certificate number.
     * Format: NDC/{DEPT_CODE}/{YEAR}/{COUNTER_6_DIGITS} (or prefix from settings)
     */
    static async generateUniqueCertificateNumber(departmentCode = 'GEN') {
        const currentYear = new Date().getFullYear();
        const settings = await Setting_1.default.findOne();
        const prefixStr = settings?.certificatePrefix || 'NDC/MCE/';
        // Find and update sequence atomically
        const sequence = await CertificateSequence_1.default.findOneAndUpdate({ key: 'NDC', year: currentYear }, { $inc: { currentNumber: 1 }, $setOnInsert: { prefix: prefixStr } }, { new: true, upsert: true });
        const formattedNumber = String(sequence.currentNumber).padStart(6, '0');
        // Format: e.g. NDC/MCE/2026/000001 or NDC/ISE/2026/000001
        const certNumber = `${prefixStr}${currentYear}/${formattedNumber}`;
        return certNumber;
    }
    /**
     * Generate an official No Due Certificate for an APPROVED NDC request.
     */
    static async generateCertificate(ndcRequestId, issuedByUserId, reqObj) {
        const request = await NdcRequest_1.default.findById(ndcRequestId);
        if (!request) {
            throw new Error('NDC Request not found.');
        }
        if (request.status !== statuses_1.NdcRequestStatus.APPROVED) {
            throw new Error(`Cannot issue certificate for an NDC request with status [${request.status}]. Status must be APPROVED.`);
        }
        // Check if valid certificate already exists for this request
        const existingCert = await NdcCertificate_1.default.findOne({
            ndcRequestId: request._id,
            status: statuses_1.CertificateStatus.VALID
        });
        if (existingCert) {
            return existingCert;
        }
        const student = await Student_1.default.findById(request.studentId);
        if (!student) {
            throw new Error('Student record associated with this request was not found.');
        }
        const department = await ClearanceDepartment_1.default.findById(student.departmentId);
        const deptCode = department ? department.code : 'GEN';
        // Generate unique Certificate Number atomically
        const certificateNumber = await this.generateUniqueCertificateNumber(deptCode);
        // Build PDF output path
        const filename = `NDC_${certificateNumber.replace(/[\/\\:]/g, '_')}.pdf`;
        const uploadsDir = path_1.default.join(__dirname, '../../uploads/certificates');
        const pdfPath = path_1.default.join(uploadsDir, filename);
        // Render PDF
        await PdfService_1.PdfService.generateCertificatePdf({
            certificateNumber,
            studentName: student.fullName,
            usn: student.usn,
            departmentName: department ? department.name : student.departmentName || 'General',
            batch: student.batch,
            academicYear: student.academicYear,
            issuedAt: new Date()
        }, pdfPath);
        // Save Certificate Document
        const certificate = await NdcCertificate_1.default.create({
            certificateNumber,
            ndcRequestId: request._id,
            studentId: student._id,
            issuedAt: new Date(),
            issuedBy: issuedByUserId ? new mongoose_1.default.Types.ObjectId(issuedByUserId.toString()) : undefined,
            pdfPath: `/uploads/certificates/${filename}`,
            status: statuses_1.CertificateStatus.VALID
        });
        // Link certificate to request
        request.certificateId = certificate._id;
        request.completedAt = new Date();
        await request.save();
        await AuditService_1.AuditService.log(reqObj || null, 'CERTIFICATE_GENERATED', 'NdcCertificate', `Issued No Due Certificate [${certificateNumber}] for student [${student.usn}] (${student.fullName}).`, certificate._id);
        return certificate;
    }
    /**
     * Revoke an issued certificate. The certificate number is retired permanently.
     */
    static async revokeCertificate(certificateId, revocationReason, revokedByUserId, reqObj) {
        const certificate = await NdcCertificate_1.default.findById(certificateId);
        if (!certificate) {
            throw new Error('Certificate not found.');
        }
        if (certificate.status === statuses_1.CertificateStatus.REVOKED) {
            throw new Error('Certificate is already revoked.');
        }
        certificate.status = statuses_1.CertificateStatus.REVOKED;
        certificate.revokedAt = new Date();
        certificate.revokedBy = new mongoose_1.default.Types.ObjectId(revokedByUserId);
        certificate.revocationReason = revocationReason;
        await certificate.save();
        await AuditService_1.AuditService.log(reqObj || null, 'CERTIFICATE_REVOKED', 'NdcCertificate', `Revoked certificate [${certificate.certificateNumber}]. Reason: ${revocationReason}`, certificate._id, { status: statuses_1.CertificateStatus.VALID }, { status: statuses_1.CertificateStatus.REVOKED, revocationReason });
        return certificate;
    }
    /**
     * Reissue a new certificate for an APPROVED request.
     * Generates a NEW certificate number and marks the previous certificate as replaced.
     */
    static async reissueCertificate(ndcRequestId, adminUserId, reqObj) {
        const request = await NdcRequest_1.default.findById(ndcRequestId);
        if (!request) {
            throw new Error('NDC Request not found.');
        }
        if (request.status !== statuses_1.NdcRequestStatus.APPROVED) {
            throw new Error('Cannot reissue certificate for unapproved NDC request.');
        }
        // Mark current active certificate as replaced if exists
        const currentCert = await NdcCertificate_1.default.findOne({
            ndcRequestId: request._id,
            status: statuses_1.CertificateStatus.VALID
        });
        if (currentCert) {
            currentCert.isReplaced = true;
            await currentCert.save();
        }
        // Generate brand new certificate with new certificate number
        const newCert = await this.generateCertificate(request._id, adminUserId, reqObj);
        if (currentCert) {
            currentCert.replacementCertificateId = newCert._id;
            await currentCert.save();
        }
        return newCert;
    }
}
exports.CertificateService = CertificateService;
