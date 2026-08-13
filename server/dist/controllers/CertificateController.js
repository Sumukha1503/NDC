"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificateController = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const NdcCertificate_1 = __importDefault(require("../models/NdcCertificate"));
const Student_1 = __importDefault(require("../models/Student"));
const CertificateService_1 = require("../services/CertificateService");
const roles_1 = require("../constants/roles");
class CertificateController {
    static async getAllCertificates(req, res) {
        try {
            const { search, status, page = '1', limit = '20' } = req.query;
            const query = {};
            if (status)
                query.status = status;
            if (search) {
                const matchingStudents = await Student_1.default.find({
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
            const total = await NdcCertificate_1.default.countDocuments(query);
            const certificates = await NdcCertificate_1.default.find(query)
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
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async getStudentCertificates(req, res) {
        try {
            const studentId = req.params.studentId || req.user.associatedStudentId;
            if (!studentId) {
                res.status(400).json({ success: false, message: 'Student ID required.' });
                return;
            }
            const certificates = await NdcCertificate_1.default.find({ studentId })
                .populate({ path: 'studentId', populate: { path: 'departmentId' } })
                .populate('ndcRequestId')
                .sort({ issuedAt: -1 });
            res.status(200).json({ success: true, data: certificates });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async downloadPdf(req, res) {
        try {
            const { id } = req.params;
            const certificate = await NdcCertificate_1.default.findById(id).populate('studentId');
            if (!certificate) {
                res.status(404).json({ success: false, message: 'Certificate not found.' });
                return;
            }
            // Authorization check: Students can only download their own certificate
            if (req.user.role === roles_1.UserRole.STUDENT) {
                if (String(certificate.studentId._id || certificate.studentId) !== String(req.user.associatedStudentId)) {
                    res.status(403).json({ success: false, message: 'Unauthorized to download this certificate.' });
                    return;
                }
            }
            if (!certificate.pdfPath) {
                res.status(404).json({ success: false, message: 'PDF file path not recorded.' });
                return;
            }
            const fullPath = path_1.default.isAbsolute(certificate.pdfPath)
                ? certificate.pdfPath
                : path_1.default.join(__dirname, '../../', certificate.pdfPath);
            if (!fs_1.default.existsSync(fullPath)) {
                // Re-render PDF on the fly if missing from storage
                const student = await Student_1.default.findById(certificate.studentId).populate('departmentId');
                await CertificateService_1.CertificateService.generateCertificate(certificate.ndcRequestId, req.user._id, req);
            }
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `inline; filename="NDC_${certificate.certificateNumber.replace(/[\/\\:]/g, '_')}.pdf"`);
            const fileStream = fs_1.default.createReadStream(fullPath);
            fileStream.pipe(res);
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async revokeCertificate(req, res) {
        try {
            const { id } = req.params;
            const { revocationReason } = req.body;
            if (!revocationReason || revocationReason.trim() === '') {
                res.status(400).json({ success: false, message: 'Revocation reason is mandatory.' });
                return;
            }
            const revokedCert = await CertificateService_1.CertificateService.revokeCertificate(id, revocationReason, req.user._id, req);
            res.status(200).json({
                success: true,
                message: `Certificate [${revokedCert.certificateNumber}] has been revoked. Number permanently retired.`,
                data: revokedCert
            });
        }
        catch (err) {
            res.status(400).json({ success: false, message: err.message });
        }
    }
    static async reissueCertificate(req, res) {
        try {
            const { ndcRequestId } = req.body;
            const newCert = await CertificateService_1.CertificateService.reissueCertificate(ndcRequestId, req.user._id, req);
            res.status(200).json({
                success: true,
                message: `New certificate reissued with number [${newCert.certificateNumber}].`,
                data: newCert
            });
        }
        catch (err) {
            res.status(400).json({ success: false, message: err.message });
        }
    }
}
exports.CertificateController = CertificateController;
