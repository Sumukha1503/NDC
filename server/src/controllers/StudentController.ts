import { Request, Response } from 'express';
import xlsx from 'xlsx';
import path from 'path';
import fs from 'fs';
import Student from '../models/Student';
import User from '../models/User';
import bcrypt from 'bcryptjs';
import { UserRole } from '../constants/roles';
import { normalizeUsn } from '../utils/usnNormalizer';
import { ImportService } from '../services/ImportService';
import { AuditService } from '../services/AuditService';
import { NdcWorkflowService } from '../services/NdcWorkflowService';
import { AuthRequest } from '../middleware/auth';

export class StudentController {
  public static async getAllStudents(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { search, departmentId, batch, academicYear, page = '1', limit = '20' } = req.query;
      const query: any = {};

      if (search) {
        const searchRegex = new RegExp(String(search), 'i');
        query.$or = [{ fullName: searchRegex }, { usn: searchRegex }, { email: searchRegex }, { studentId: searchRegex }];
      }

      if (departmentId) query.departmentId = departmentId;
      if (batch) query.batch = batch;
      if (academicYear) query.academicYear = academicYear;

      // Backend RBAC Scoping Enforcement
      if (req.user) {
        if (req.user.role === UserRole.HOD && req.user.departmentId) {
          query.departmentId = req.user.departmentId;
        } else if (req.user.role === UserRole.STUDENT && req.user.associatedStudentId) {
          query._id = req.user.associatedStudentId;
        }
      }

      const pageNum = parseInt(String(page), 10);
      const limitNum = parseInt(String(limit), 10);
      const skip = (pageNum - 1) * limitNum;

      const total = await Student.countDocuments(query);
      const students = await Student.find(query)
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
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async getStudentById(req: AuthRequest, res: Response): Promise<void> {
    try {
      const student = await Student.findById(req.params.id).populate('departmentId');
      if (!student) {
        res.status(404).json({ success: false, message: 'Student not found.' });
        return;
      }

      // Backend RBAC Scoping Enforcement
      if (req.user) {
        if (req.user.role === UserRole.HOD && req.user.departmentId) {
          if (String(student.departmentId?._id || student.departmentId) !== String(req.user.departmentId)) {
            res.status(403).json({ success: false, message: 'Forbidden: You can only access students from your academic department.' });
            return;
          }
        } else if (req.user.role === UserRole.STUDENT && req.user.associatedStudentId) {
          if (String(student._id) !== String(req.user.associatedStudentId)) {
            res.status(403).json({ success: false, message: 'Forbidden: You can only access your own profile.' });
            return;
          }
        }
      }

      res.status(200).json({ success: true, data: student });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async createStudent(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { usn, fullName, email, phone, section, batch, academicYear, semester, year, admissionYear, graduationYear } = req.body;

      const { getOrCreateDepartmentByUsn, normalizeUsnString } = await import('../utils/usnDepartmentResolver');

      const normalizedUsn = normalizeUsnString(usn);
      if (!normalizedUsn) {
        res.status(400).json({ success: false, message: 'Please enter a valid USN.' });
        return;
      }

      const existingUsn = await Student.findOne({ usn: normalizedUsn });
      if (existingUsn) {
        res.status(400).json({ success: false, message: `Student with USN [${normalizedUsn}] already exists.` });
        return;
      }

      // Automatically determine department from USN (Backend Security Enforcement)
      const deptResolution = await getOrCreateDepartmentByUsn(normalizedUsn);
      if (!deptResolution.success || !deptResolution.departmentId) {
        res.status(400).json({
          success: false,
          status: 'UNKNOWN_DEPARTMENT',
          message: deptResolution.error || 'Unable to determine department from USN.'
        });
        return;
      }

      const studentId = `STU-${normalizedUsn}`;
      const student = await Student.create({
        studentId,
        usn: normalizedUsn,
        fullName,
        email: email.toLowerCase().trim(),
        phone: phone || '',
        departmentId: deptResolution.departmentId,
        departmentName: deptResolution.name || undefined,
        section: section ? section.toUpperCase() : 'A',
        batch: batch || '2022-2026',
        academicYear: academicYear || '2025-2026',
        semester: semester || '8th Semester',
        year: year || '4th Year',
        admissionYear: parseInt(admissionYear || '2022', 10),
        graduationYear: parseInt(graduationYear || '2026', 10),
        isActive: true
      });

      // Create associated User account if not exists
      const existingUser = await User.findOne({ email: student.email });
      if (!existingUser) {
        const usnHash = await bcrypt.hash(student.usn, 10);
        await User.create({
          email: student.email,
          passwordHash: usnHash,
          role: UserRole.STUDENT,
          name: student.fullName,
          associatedStudentId: student._id,
          mustChangePassword: true
        });
      }

      // Auto-initialize NDC clearance tasks for institution-driven workflow
      await NdcWorkflowService.ensureStudentNdcRequest(student._id, req);

      await AuditService.log(req, 'STUDENT_CREATED', 'Student', `Created student [${student.usn}] (${student.fullName}).`, student._id);

      res.status(201).json({ success: true, message: 'Student created successfully.', data: student });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async updateStudent(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { fullName, email, phone, departmentId, section, batch, academicYear, semester, year, admissionYear, graduationYear, isActive } = req.body;

      const student = await Student.findById(req.params.id);
      if (!student) {
        res.status(404).json({ success: false, message: 'Student not found.' });
        return;
      }

      const oldData = { ...student.toObject() };

      if (fullName) student.fullName = fullName;
      if (email) student.email = email.toLowerCase().trim();
      if (phone) student.phone = phone;
      if (departmentId) student.departmentId = departmentId;
      if (section) student.section = section.toUpperCase();
      if (batch) student.batch = batch;
      if (academicYear) student.academicYear = academicYear;
      if (semester) student.semester = semester;
      if (year) student.year = year;
      if (admissionYear) student.admissionYear = parseInt(admissionYear, 10);
      if (graduationYear) student.graduationYear = parseInt(graduationYear, 10);
      if (isActive !== undefined) student.isActive = isActive;

      await student.save();

      await AuditService.log(req, 'STUDENT_UPDATED', 'Student', `Updated student details for [${student.usn}].`, student._id, oldData, student.toObject());

      res.status(200).json({ success: true, message: 'Student updated successfully.', data: student });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  public static async deleteStudent(req: AuthRequest, res: Response): Promise<void> {
    try {
      const student = await Student.findByIdAndDelete(req.params.id);
      if (!student) {
        res.status(404).json({ success: false, message: 'Student not found.' });
        return;
      }

      // Cascade delete student's User account
      await User.deleteMany({ $or: [{ associatedStudentId: student._id }, { email: student.email }] });
      await AuditService.log(req, 'STUDENT_DELETED', 'Student', `Deleted student record [${student.usn}].`, student._id);

      res.status(200).json({ success: true, message: 'Student deleted successfully.' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * Step 1-3: Bulk Import Preview
   */
  public static async previewImport(req: Request, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, message: 'Excel or CSV file is required for upload.' });
        return;
      }

      const previewResult = await ImportService.parseAndValidate(req.file.buffer);
      res.status(200).json({ success: true, data: previewResult });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * Step 4-6: Bulk Import Confirmation & Execution
   */
  public static async confirmImport(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { rows, duplicateAction } = req.body;
      if (!rows || !Array.isArray(rows) || rows.length === 0) {
        res.status(400).json({ success: false, message: 'Rows data array is required for import execution.' });
        return;
      }

      const result = await ImportService.executeImport(rows, duplicateAction || 'SKIP', req.user._id, req);
      res.status(200).json({ success: true, message: 'Import operation completed.', data: result });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * Download Excel Import Template
   */
  public static async downloadTemplate(req: Request, res: Response): Promise<void> {
    try {
      const candidatePaths = [
        path.resolve(process.cwd(), '../Students.xlsx'),
        'd:/NDC/Students.xlsx',
        path.resolve(process.cwd(), 'Students.xlsx')
      ];

      for (const filePath of candidatePaths) {
        if (fs.existsSync(filePath)) {
          res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
          res.setHeader('Content-Disposition', 'attachment; filename="Students.xlsx"');
          const fileStream = fs.createReadStream(filePath);
          fileStream.pipe(res);
          return;
        }
      }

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
        }
      ];

      const worksheet = xlsx.utils.json_to_sheet(templateData);
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, worksheet, 'StudentImportTemplate');

      const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="Students.xlsx"');
      res.send(buffer);
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * Bulk Delete Students & Associated Login Accounts
   */
  public static async bulkDeleteStudents(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { studentIds, deleteAll } = req.body;

      let targetStudentIds: any[] = [];
      if (deleteAll) {
        const allStudents = await Student.find({}, '_id');
        targetStudentIds = allStudents.map((s) => s._id);
      } else if (Array.isArray(studentIds) && studentIds.length > 0) {
        targetStudentIds = studentIds;
      } else {
        res.status(400).json({ success: false, message: 'Please provide studentIds array or set deleteAll to true.' });
        return;
      }

      if (targetStudentIds.length === 0) {
        res.status(200).json({ success: true, message: 'No students selected for deletion.', deletedCount: 0 });
        return;
      }

      const studentsToDelete = await Student.find({ _id: { $in: targetStudentIds } });
      const emails = studentsToDelete.map((s) => s.email).filter(Boolean);

      // Cascade deletion of login User accounts
      await User.deleteMany({
        $or: [
          { associatedStudentId: { $in: targetStudentIds } },
          { email: { $in: emails } }
        ]
      });

      // Delete Student records
      const deleteResult = await Student.deleteMany({ _id: { $in: targetStudentIds } });

      await AuditService.log(
        req,
        'STUDENTS_BULK_DELETED',
        'Student',
        `Bulk deleted ${deleteResult.deletedCount} student records and login accounts.`
      );

      res.status(200).json({
        success: true,
        message: `Successfully deleted ${deleteResult.deletedCount} student records.`,
        deletedCount: deleteResult.deletedCount
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * Bulk Update Batch Year for Selected or All Students
   */
  public static async bulkUpdateBatch(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { studentIds, updateAll, batch, academicYear } = req.body;
      if (!batch || !batch.trim()) {
        res.status(400).json({ success: false, message: 'Batch Year (e.g. 2024-2028) is required.' });
        return;
      }

      const cleanBatch = batch.trim();
      const updateData: any = { batch: cleanBatch };
      if (academicYear) updateData.academicYear = academicYear.trim();

      let filter: any = {};
      if (!updateAll) {
        if (!Array.isArray(studentIds) || studentIds.length === 0) {
          res.status(400).json({ success: false, message: 'Please select student records or specify updateAll.' });
          return;
        }
        filter = { _id: { $in: studentIds } };
      }

      const updateResult = await Student.updateMany(filter, { $set: updateData });

      await AuditService.log(
        req,
        'STUDENTS_BATCH_UPDATED',
        'Student',
        `Updated batch year to [${cleanBatch}] for ${updateResult.modifiedCount} students.`
      );

      res.status(200).json({
        success: true,
        message: `Successfully updated batch year to "${cleanBatch}" for ${updateResult.modifiedCount} students.`,
        modifiedCount: updateResult.modifiedCount
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}
