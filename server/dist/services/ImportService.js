"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportService = void 0;
const xlsx_1 = __importDefault(require("xlsx"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const Student_1 = __importDefault(require("../models/Student"));
const User_1 = __importDefault(require("../models/User"));
const ClearanceDepartment_1 = __importDefault(require("../models/ClearanceDepartment"));
const roles_1 = require("../constants/roles");
const usnNormalizer_1 = require("../utils/usnNormalizer");
const AuditService_1 = require("./AuditService");
class ImportService {
    /**
     * Parse uploaded buffer (XLSX / XLS / CSV), normalize, validate, and check for duplicates.
     */
    static async parseAndValidate(buffer) {
        const workbook = xlsx_1.default.read(buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rawRows = xlsx_1.default.utils.sheet_to_json(worksheet, { defval: '' });
        const departments = await ClearanceDepartment_1.default.find();
        const deptMapByName = new Map();
        const deptMapByCode = new Map();
        departments.forEach((d) => {
            deptMapByName.set(d.name.toLowerCase().trim(), d._id);
            deptMapByCode.set(d.code.toUpperCase().trim(), d._id);
        });
        const parsedRows = [];
        const usnSet = new Set();
        for (let i = 0; i < rawRows.length; i++) {
            const raw = rawRows[i];
            const rowNum = i + 2; // Row 1 is header
            const rawUsn = raw['USN'] || raw['usn'] || raw['University Seat No'] || '';
            const rawName = raw['Student Name'] || raw['fullName'] || raw['Name'] || raw['Full Name'] || '';
            const rawEmail = raw['Email'] || raw['email'] || '';
            const rawPhone = raw['Phone'] || raw['phone'] || raw['Mobile'] || '';
            const rawDept = raw['Department'] || raw['department'] || raw['Dept'] || 'Information Science and Engineering';
            const rawSection = raw['Section'] || raw['section'] || 'A';
            const rawBatch = raw['Batch'] || raw['batch'] || '2022-2026';
            const rawAcadYear = raw['Academic Year'] || raw['academicYear'] || '2025-2026';
            const rawSem = raw['Semester'] || raw['semester'] || '8th Semester';
            const rawYear = raw['Year'] || raw['year'] || '4th Year';
            const rawAdmYear = parseInt(raw['Admission Year'] || raw['admissionYear'] || '2022', 10);
            const rawGradYear = parseInt(raw['Graduation Year'] || raw['graduationYear'] || '2026', 10);
            const normalizedUsn = (0, usnNormalizer_1.normalizeUsn)(String(rawUsn));
            const normalizedEmail = String(rawEmail).trim().toLowerCase();
            const normalizedName = String(rawName).trim();
            const errors = [];
            if (!normalizedUsn)
                errors.push('USN is required.');
            if (!normalizedName)
                errors.push('Student Name is required.');
            if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
                errors.push('Valid Email address is required.');
            }
            // Department resolution
            let deptId = deptMapByCode.get(String(rawDept).toUpperCase().trim()) || deptMapByName.get(String(rawDept).toLowerCase().trim());
            if (!deptId) {
                // Fallback to first department if available
                deptId = departments.length > 0 ? departments[0]._id : undefined;
            }
            if (!deptId) {
                errors.push(`Department [${rawDept}] could not be resolved.`);
            }
            // File-internal duplicate USN check
            if (normalizedUsn) {
                if (usnSet.has(normalizedUsn)) {
                    errors.push(`Duplicate USN [${normalizedUsn}] within file.`);
                }
                else {
                    usnSet.add(normalizedUsn);
                }
            }
            parsedRows.push({
                rowNumber: rowNum,
                usn: normalizedUsn,
                fullName: normalizedName,
                email: normalizedEmail,
                phone: String(rawPhone).trim(),
                departmentCodeOrName: String(rawDept).trim(),
                section: String(rawSection).trim().toUpperCase(),
                batch: String(rawBatch).trim(),
                academicYear: String(rawAcadYear).trim(),
                semester: String(rawSem).trim(),
                year: String(rawYear).trim(),
                admissionYear: isNaN(rawAdmYear) ? 2022 : rawAdmYear,
                graduationYear: isNaN(rawGradYear) ? 2026 : rawGradYear,
                isValid: errors.length === 0,
                isDuplicate: false,
                errors,
                departmentId: deptId
            });
        }
        // Check DB for existing USNs
        const validUsns = parsedRows.filter((r) => r.usn).map((r) => r.usn);
        const existingStudents = await Student_1.default.find({ usn: { $in: validUsns } });
        const existingUsnSet = new Set(existingStudents.map((s) => s.usn));
        let validCount = 0;
        let invalidCount = 0;
        let duplicateCount = 0;
        parsedRows.forEach((row) => {
            if (row.usn && existingUsnSet.has(row.usn)) {
                row.isDuplicate = true;
                row.errors.push(`USN [${row.usn}] already exists in database.`);
                duplicateCount++;
            }
            if (row.errors.length > 0) {
                row.isValid = false;
                invalidCount++;
            }
            else {
                row.isValid = true;
                validCount++;
            }
        });
        return {
            totalRecords: parsedRows.length,
            validRecords: validCount,
            invalidRecords: invalidCount,
            duplicateRecords: duplicateCount,
            rows: parsedRows
        };
    }
    /**
     * Confirm and execute database import.
     * duplicateAction: 'SKIP' | 'UPDATE'
     */
    static async executeImport(rows, duplicateAction = 'SKIP', adminUserId, reqObj) {
        let imported = 0;
        let skipped = 0;
        let updated = 0;
        let failed = 0;
        const errorReport = [];
        const defaultPasswordHash = await bcryptjs_1.default.hash('Student@123', 10);
        for (const row of rows) {
            if (!row.usn || !row.fullName || !row.email || !row.departmentId) {
                failed++;
                errorReport.push({
                    row: row.rowNumber,
                    usn: row.usn || 'N/A',
                    fullName: row.fullName || 'N/A',
                    errorReason: row.errors.join('; ') || 'Missing critical fields.'
                });
                continue;
            }
            try {
                const existingStudent = await Student_1.default.findOne({ usn: row.usn });
                if (existingStudent) {
                    if (duplicateAction === 'SKIP') {
                        skipped++;
                        errorReport.push({
                            row: row.rowNumber,
                            usn: row.usn,
                            fullName: row.fullName,
                            errorReason: 'Skipped: Duplicate USN already exists in database.'
                        });
                        continue;
                    }
                    else if (duplicateAction === 'UPDATE') {
                        existingStudent.fullName = row.fullName;
                        existingStudent.email = row.email;
                        existingStudent.phone = row.phone;
                        existingStudent.departmentId = row.departmentId;
                        existingStudent.section = row.section;
                        existingStudent.batch = row.batch;
                        existingStudent.academicYear = row.academicYear;
                        existingStudent.semester = row.semester;
                        existingStudent.year = row.year;
                        existingStudent.admissionYear = row.admissionYear;
                        existingStudent.graduationYear = row.graduationYear;
                        await existingStudent.save();
                        // Update associated User account if exists
                        await User_1.default.findOneAndUpdate({ associatedStudentId: existingStudent._id }, { email: row.email, name: row.fullName });
                        updated++;
                        continue;
                    }
                }
                // Create new Student record
                const studentId = `STU-${row.usn}`;
                const newStudent = await Student_1.default.create({
                    studentId,
                    usn: row.usn,
                    fullName: row.fullName,
                    email: row.email,
                    phone: row.phone,
                    departmentId: row.departmentId,
                    section: row.section,
                    batch: row.batch,
                    academicYear: row.academicYear,
                    semester: row.semester,
                    year: row.year,
                    admissionYear: row.admissionYear,
                    graduationYear: row.graduationYear,
                    isActive: true
                });
                // Create associated Student User login account
                const existingUser = await User_1.default.findOne({ email: row.email });
                if (!existingUser) {
                    await User_1.default.create({
                        email: row.email,
                        passwordHash: defaultPasswordHash,
                        role: roles_1.UserRole.STUDENT,
                        name: row.fullName,
                        associatedStudentId: newStudent._id,
                        isActive: true
                    });
                }
                imported++;
            }
            catch (err) {
                failed++;
                errorReport.push({
                    row: row.rowNumber,
                    usn: row.usn,
                    fullName: row.fullName,
                    errorReason: err.message || 'Database error during insertion.'
                });
            }
        }
        await AuditService_1.AuditService.log(reqObj || null, 'STUDENT_IMPORTED', 'Student', `Bulk student import completed: ${imported} imported, ${updated} updated, ${skipped} skipped, ${failed} failed. Total processed: ${rows.length}.`, adminUserId);
        return {
            imported,
            skipped,
            updated,
            failed,
            errorReport
        };
    }
}
exports.ImportService = ImportService;
