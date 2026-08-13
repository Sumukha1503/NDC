"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StudentController = void 0;
const xlsx_1 = __importDefault(require("xlsx"));
const Student_1 = __importDefault(require("../models/Student"));
const User_1 = __importDefault(require("../models/User"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const roles_1 = require("../constants/roles");
const usnNormalizer_1 = require("../utils/usnNormalizer");
const ImportService_1 = require("../services/ImportService");
const AuditService_1 = require("../services/AuditService");
class StudentController {
    static async getAllStudents(req, res) {
        try {
            const { search, departmentId, batch, academicYear, page = '1', limit = '20' } = req.query;
            const query = {};
            if (search) {
                const searchRegex = new RegExp(String(search), 'i');
                query.$or = [{ fullName: searchRegex }, { usn: searchRegex }, { email: searchRegex }, { studentId: searchRegex }];
            }
            if (departmentId)
                query.departmentId = departmentId;
            if (batch)
                query.batch = batch;
            if (academicYear)
                query.academicYear = academicYear;
            const pageNum = parseInt(String(page), 10);
            const limitNum = parseInt(String(limit), 10);
            const skip = (pageNum - 1) * limitNum;
            const total = await Student_1.default.countDocuments(query);
            const students = await Student_1.default.find(query)
                .populate('departmentId')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limitNum);
            res.status(200).json({
                success: true,
                data: students,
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
    static async getStudentById(req, res) {
        try {
            const student = await Student_1.default.findById(req.params.id).populate('departmentId');
            if (!student) {
                res.status(404).json({ success: false, message: 'Student not found.' });
                return;
            }
            res.status(200).json({ success: true, data: student });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async createStudent(req, res) {
        try {
            const { usn, fullName, email, phone, departmentId, section, batch, academicYear, semester, year, admissionYear, graduationYear } = req.body;
            const normalizedUsn = (0, usnNormalizer_1.normalizeUsn)(usn);
            const existingUsn = await Student_1.default.findOne({ usn: normalizedUsn });
            if (existingUsn) {
                res.status(400).json({ success: false, message: `Student with USN [${normalizedUsn}] already exists.` });
                return;
            }
            const studentId = `STU-${normalizedUsn}`;
            const student = await Student_1.default.create({
                studentId,
                usn: normalizedUsn,
                fullName,
                email: email.toLowerCase().trim(),
                phone,
                departmentId,
                section: section ? section.toUpperCase() : 'A',
                batch,
                academicYear,
                semester,
                year,
                admissionYear: parseInt(admissionYear, 10),
                graduationYear: parseInt(graduationYear, 10),
                isActive: true
            });
            // Create associated User account if not exists
            const existingUser = await User_1.default.findOne({ email: student.email });
            if (!existingUser) {
                const defaultHash = await bcryptjs_1.default.hash('Student@123', 10);
                await User_1.default.create({
                    email: student.email,
                    passwordHash: defaultHash,
                    role: roles_1.UserRole.STUDENT,
                    name: student.fullName,
                    associatedStudentId: student._id
                });
            }
            await AuditService_1.AuditService.log(req, 'STUDENT_CREATED', 'Student', `Created student [${student.usn}] (${student.fullName}).`, student._id);
            res.status(201).json({ success: true, message: 'Student created successfully.', data: student });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async updateStudent(req, res) {
        try {
            const { fullName, email, phone, departmentId, section, batch, academicYear, semester, year, admissionYear, graduationYear, isActive } = req.body;
            const student = await Student_1.default.findById(req.params.id);
            if (!student) {
                res.status(404).json({ success: false, message: 'Student not found.' });
                return;
            }
            const oldData = { ...student.toObject() };
            if (fullName)
                student.fullName = fullName;
            if (email)
                student.email = email.toLowerCase().trim();
            if (phone)
                student.phone = phone;
            if (departmentId)
                student.departmentId = departmentId;
            if (section)
                student.section = section.toUpperCase();
            if (batch)
                student.batch = batch;
            if (academicYear)
                student.academicYear = academicYear;
            if (semester)
                student.semester = semester;
            if (year)
                student.year = year;
            if (admissionYear)
                student.admissionYear = parseInt(admissionYear, 10);
            if (graduationYear)
                student.graduationYear = parseInt(graduationYear, 10);
            if (isActive !== undefined)
                student.isActive = isActive;
            await student.save();
            await AuditService_1.AuditService.log(req, 'STUDENT_UPDATED', 'Student', `Updated student details for [${student.usn}].`, student._id, oldData, student.toObject());
            res.status(200).json({ success: true, message: 'Student updated successfully.', data: student });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    static async deleteStudent(req, res) {
        try {
            const student = await Student_1.default.findByIdAndDelete(req.params.id);
            if (!student) {
                res.status(404).json({ success: false, message: 'Student not found.' });
                return;
            }
            await User_1.default.deleteOne({ associatedStudentId: student._id });
            await AuditService_1.AuditService.log(req, 'STUDENT_DELETED', 'Student', `Deleted student record [${student.usn}].`, student._id);
            res.status(200).json({ success: true, message: 'Student deleted successfully.' });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    /**
     * Step 1-3: Bulk Import Preview
     */
    static async previewImport(req, res) {
        try {
            if (!req.file) {
                res.status(400).json({ success: false, message: 'Excel or CSV file is required for upload.' });
                return;
            }
            const previewResult = await ImportService_1.ImportService.parseAndValidate(req.file.buffer);
            res.status(200).json({ success: true, data: previewResult });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    /**
     * Step 4-6: Bulk Import Confirmation & Execution
     */
    static async confirmImport(req, res) {
        try {
            const { rows, duplicateAction } = req.body;
            if (!rows || !Array.isArray(rows) || rows.length === 0) {
                res.status(400).json({ success: false, message: 'Rows data array is required for import execution.' });
                return;
            }
            const result = await ImportService_1.ImportService.executeImport(rows, duplicateAction || 'SKIP', req.user._id, req);
            res.status(200).json({ success: true, message: 'Import operation completed.', data: result });
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
    /**
     * Download Excel Import Template
     */
    static async downloadTemplate(req, res) {
        try {
            const templateData = [
                {
                    USN: '4MC22IS001',
                    'Student Name': 'Rahul Sharma',
                    Email: 'rahul.is22@mce.ac.in',
                    Phone: '9876543210',
                    Department: 'ISE',
                    Section: 'A',
                    Batch: '2022-2026',
                    'Academic Year': '2025-2026',
                    Semester: '8th Semester',
                    Year: '4th Year',
                    'Admission Year': 2022,
                    'Graduation Year': 2026
                },
                {
                    USN: '4MC22CS045',
                    'Student Name': 'Priya Patel',
                    Email: 'priya.cs22@mce.ac.in',
                    Phone: '9876543211',
                    Department: 'CSE',
                    Section: 'B',
                    Batch: '2022-2026',
                    'Academic Year': '2025-2026',
                    Semester: '8th Semester',
                    Year: '4th Year',
                    'Admission Year': 2022,
                    'Graduation Year': 2026
                }
            ];
            const worksheet = xlsx_1.default.utils.json_to_sheet(templateData);
            const workbook = xlsx_1.default.utils.book_new();
            xlsx_1.default.utils.book_append_sheet(workbook, worksheet, 'StudentImportTemplate');
            const buffer = xlsx_1.default.write(workbook, { type: 'buffer', bookType: 'xlsx' });
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', 'attachment; filename=Student_Import_Template.xlsx');
            res.status(200).send(buffer);
        }
        catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
}
exports.StudentController = StudentController;
