"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportController = void 0;
const xlsx_1 = __importDefault(require("xlsx"));
const Student_1 = __importDefault(require("../models/Student"));
const NdcRequest_1 = __importDefault(require("../models/NdcRequest"));
const NdcClearance_1 = __importDefault(require("../models/NdcClearance"));
const NdcCertificate_1 = __importDefault(require("../models/NdcCertificate"));
const ClearanceDepartment_1 = __importDefault(require("../models/ClearanceDepartment"));
class ReportController {
    static async getDashboardStats(req, res) {
        try {
            const totalStudents = await Student_1.default.countDocuments();
            const activeStudents = await Student_1.default.countDocuments({ isActive: true });
            const totalRequests = await NdcRequest_1.default.countDocuments();
            const pendingRequests = await NdcRequest_1.default.countDocuments({ status: 'PENDING' });
            const inProgressRequests = await NdcRequest_1.default.countDocuments({ status: 'IN_PROGRESS' });
            const blockedRequests = await NdcRequest_1.default.countDocuments({ status: 'BLOCKED' });
            const approvedRequests = await NdcRequest_1.default.countDocuments({ status: 'APPROVED' });
            const totalCertificates = await NdcCertificate_1.default.countDocuments();
            const validCertificates = await NdcCertificate_1.default.countDocuments({ status: 'VALID' });
            const revokedCertificates = await NdcCertificate_1.default.countDocuments({ status: 'REVOKED' });
            // Department wise statistics breakdown
            const departments = await ClearanceDepartment_1.default.find({ isActive: true });
            const departmentStats = [];
            for (const dept of departments) {
                const totalClearances = await NdcClearance_1.default.countDocuments({ departmentId: dept._id });
                const cleared = await NdcClearance_1.default.countDocuments({ departmentId: dept._id, status: 'CLEARED' });
                const due = await NdcClearance_1.default.countDocuments({ departmentId: dept._id, status: 'DUE' });
                const onHold = await NdcClearance_1.default.countDocuments({ departmentId: dept._id, status: 'ON_HOLD' });
                const pending = await NdcClearance_1.default.countDocuments({ departmentId: dept._id, status: 'PENDING' });
                const notApplicable = await NdcClearance_1.default.countDocuments({ departmentId: dept._id, status: 'NOT_APPLICABLE' });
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
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async exportReport(req, res) {
        try {
            const { type = 'NdcStatus', format = 'xlsx', departmentId, batch, status } = req.query;
            let exportData = [];
            let filename = `Report_${type}_${Date.now()}`;
            if (type === 'StudentNdcStatus') {
                const query = {};
                if (status)
                    query.status = status;
                const requests = await NdcRequest_1.default.find(query)
                    .populate({ path: 'studentId', populate: { path: 'departmentId' } })
                    .populate('certificateId')
                    .sort({ submittedAt: -1 });
                exportData = requests.map((r) => ({
                    'Request Number': r.requestNumber,
                    USN: r.studentId?.usn || 'N/A',
                    'Student Name': r.studentId?.fullName || 'N/A',
                    Department: r.studentId?.departmentId?.name || 'N/A',
                    Batch: r.studentId?.batch || 'N/A',
                    Status: r.status,
                    'Submitted Date': new Date(r.submittedAt).toLocaleDateString(),
                    'Certificate Number': r.certificateId?.certificateNumber || 'N/A'
                }));
            }
            else if (type === 'DepartmentClearance') {
                const query = {};
                if (departmentId)
                    query.departmentId = departmentId;
                if (status)
                    query.status = status;
                const clearances = await NdcClearance_1.default.find(query)
                    .populate({ path: 'studentId', populate: { path: 'departmentId' } })
                    .populate('departmentId')
                    .populate('ndcRequestId')
                    .populate('reviewedBy', 'name email');
                exportData = clearances.map((c) => ({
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
            }
            else if (type === 'CertificateReport') {
                const certs = await NdcCertificate_1.default.find()
                    .populate({ path: 'studentId', populate: { path: 'departmentId' } })
                    .populate('issuedBy', 'name email');
                exportData = certs.map((c) => ({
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
            const worksheet = xlsx_1.default.utils.json_to_sheet(exportData);
            const workbook = xlsx_1.default.utils.book_new();
            xlsx_1.default.utils.book_append_sheet(workbook, worksheet, 'Report');
            const isCsv = String(format).toLowerCase() === 'csv';
            const fileType = isCsv ? 'csv' : 'xlsx';
            const buffer = xlsx_1.default.write(workbook, { type: 'buffer', bookType: fileType });
            const contentType = isCsv
                ? 'text/csv'
                : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
            res.setHeader('Content-Type', contentType);
            res.setHeader('Content-Disposition', `attachment; filename=${filename}.${fileType}`);
            res.status(200).send(buffer);
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
}
exports.ReportController = ReportController;
