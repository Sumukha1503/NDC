import xlsx from 'xlsx';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import Student from '../models/Student';
import User from '../models/User';
import ClearanceDepartment from '../models/ClearanceDepartment';
import { UserRole } from '../constants/roles';
import { normalizeUsn } from '../utils/usnNormalizer';
import { AuditService } from './AuditService';

export interface ImportRow {
  rowNumber: number;
  usn: string;
  fullName: string;
  email: string;
  phone: string;
  departmentCodeOrName: string;
  detectedDepartmentCode?: string;
  detectedDepartmentName?: string;
  section: string;
  batch: string;
  academicYear: string;
  semester: string;
  year: string;
  admissionYear: number;
  graduationYear: number;
  isValid: boolean;
  isDuplicate: boolean;
  errors: string[];
  departmentId?: mongoose.Types.ObjectId;
}

export interface PreviewResult {
  totalRecords: number;
  validRecords: number;
  invalidRecords: number;
  duplicateRecords: number;
  rows: ImportRow[];
}

export class ImportService {
  /**
   * Parse uploaded buffer (XLSX / XLS / CSV), normalize, validate, and check for duplicates.
   */
  public static async parseAndValidate(buffer: Buffer): Promise<PreviewResult> {
    const { resolveDepartmentFromUsn, getOrCreateDepartmentByUsn } = await import('../utils/usnDepartmentResolver');

    const workbook = xlsx.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    // Auto-detect header row (in case title rows exist above header)
    const rawMatrix: any[][] = xlsx.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    let headerRowIndex = 0;
    for (let r = 0; r < Math.min(10, rawMatrix.length); r++) {
      const rowStr = rawMatrix[r].map((cell: any) => String(cell).toUpperCase().trim()).join(' ');
      if (rowStr.includes('USN') || rowStr.includes('STUDENT NAME') || rowStr.includes('SL.NO')) {
        headerRowIndex = r;
        break;
      }
    }

    const rawRows: any[] = xlsx.utils.sheet_to_json(worksheet, { range: headerRowIndex, defval: '' });

    const parsedRows: ImportRow[] = [];
    const usnSet = new Set<string>();

    for (let i = 0; i < rawRows.length; i++) {
      const raw = rawRows[i];
      const rowNum = headerRowIndex + i + 2; // Real Excel row number

      const rawUsn = raw['USN'] || raw['usn'] || raw['University Seat No'] || raw['Usn'] || '';
      const rawName = raw['STUDENT NAME'] || raw['Student Name'] || raw['fullName'] || raw['Name'] || raw['Full Name'] || '';
      const rawEmail = raw['EMAIL'] || raw['Email'] || raw['email'] || '';
      const rawPhone = raw['Phone'] || raw['phone'] || raw['Mobile'] || '';
      const rawDept = raw['DEPARTMENT'] || raw['Department'] || raw['department'] || raw['Dept'] || raw['STREAM'] || '';
      const rawBatch = raw['BATCH'] || raw['Batch'] || raw['batch'] || '';
      const rawAcadYear = raw['ACADEMIC YEAR'] || raw['Academic Year'] || raw['academicYear'] || '';
      const rawSem = raw['SEMESTER'] || raw['Semester'] || raw['semester'] || '8th Semester';
      const rawYear = raw['YEAR'] || raw['Year'] || raw['year'] || '4th Year';

      const normalizedUsn = normalizeUsn(String(rawUsn));
      const normalizedEmail = String(rawEmail).trim().toLowerCase();
      const normalizedName = String(rawName).trim();

      // Dynamic Batch calculation if not provided in Excel
      let finalBatch = String(rawBatch).trim();
      let finalAdmYear = parseInt(raw['Admission Year'] || raw['admissionYear'] || '0', 10);
      let finalGradYear = parseInt(raw['Graduation Year'] || raw['graduationYear'] || '0', 10);

      if (!finalBatch && normalizedUsn) {
        const usnMatch = normalizedUsn.match(/4MC(\d{2})/i);
        if (usnMatch) {
          const admYr = 2000 + parseInt(usnMatch[1], 10);
          finalAdmYear = finalAdmYear || admYr;
          finalGradYear = finalGradYear || (admYr + 4);
          finalBatch = `${admYr}-${admYr + 4}`;
        }
      }
      if (!finalBatch) finalBatch = '2022-2026';
      if (!finalAdmYear) finalAdmYear = 2022;
      if (!finalGradYear) finalGradYear = 2026;
      const finalAcadYear = rawAcadYear || `${finalGradYear - 1}-${finalGradYear}`;

      const errors: string[] = [];

      if (!normalizedUsn) errors.push('USN is required.');
      if (!normalizedName) errors.push('Student Name is required.');
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        errors.push('Valid Email address is required.');
      }

      // Automatic USN-based Department Identification
      const deptRes = resolveDepartmentFromUsn(normalizedUsn);
      const detectedDeptCode = deptRes.code || 'UNKNOWN';
      const detectedDeptName = deptRes.name || 'UNKNOWN_DEPARTMENT';
      let deptDbId: mongoose.Types.ObjectId | undefined;

      if (!deptRes.success || !deptRes.name) {
        errors.push('Unable to determine the department from this USN.');
      } else {
        const fullRes = await getOrCreateDepartmentByUsn(normalizedUsn);
        deptDbId = fullRes.departmentId as mongoose.Types.ObjectId;

        // If Excel already contains a Department column, compare USN-derived vs Excel supplied
        const userProvidedDept = String(rawDept).trim();
        if (userProvidedDept) {
          const isEquivalent = areDepartmentNamesEquivalent(deptRes.name, userProvidedDept, deptRes.code || '');
          if (!isEquivalent) {
            errors.push(`The department derived from the USN [${deptRes.name}] does not match the supplied department [${userProvidedDept}].`);
          }
        }
      }

      // File-internal duplicate USN check
      if (normalizedUsn) {
        if (usnSet.has(normalizedUsn)) {
          errors.push(`Duplicate USN [${normalizedUsn}] within file.`);
        } else {
          usnSet.add(normalizedUsn);
        }
      }

      parsedRows.push({
        rowNumber: rowNum,
        usn: normalizedUsn,
        fullName: normalizedName,
        email: normalizedEmail,
        phone: String(rawPhone).trim(),
        departmentCodeOrName: detectedDeptName,
        detectedDepartmentCode: detectedDeptCode,
        detectedDepartmentName: detectedDeptName,
        section: String(raw['SECTION'] || raw['Section'] || raw['section'] || 'A').trim().toUpperCase(),
        batch: finalBatch,
        academicYear: finalAcadYear,
        semester: String(rawSem).trim(),
        year: String(rawYear).trim(),
        admissionYear: finalAdmYear,
        graduationYear: finalGradYear,
        isValid: errors.length === 0,
        isDuplicate: false,
        errors,
        departmentId: deptDbId
      });
    }

    // Check DB for existing USNs
    const validUsns = parsedRows.filter((r) => r.usn).map((r) => r.usn);
    const existingStudents = await Student.find({ usn: { $in: validUsns } });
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
      } else {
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
  public static async executeImport(
    rows: ImportRow[],
    duplicateAction: 'SKIP' | 'UPDATE' = 'SKIP',
    adminUserId?: string,
    reqObj?: any
  ): Promise<{ imported: number; skipped: number; updated: number; failed: number; errorReport: any[] }> {
    let imported = 0;
    let skipped = 0;
    let updated = 0;
    let failed = 0;
    const errorReport: any[] = [];

    // 1. Batch pre-resolve all departments upfront in a single DB query
    const { resolveDepartmentFromUsn } = await import('../utils/usnDepartmentResolver');
    const existingDepts = await ClearanceDepartment.find().lean();
    const deptMapByCode = new Map<string, mongoose.Types.ObjectId>(
      existingDepts.map((d) => [d.code.toUpperCase().trim(), d._id as mongoose.Types.ObjectId])
    );

    const validRows: ImportRow[] = [];

    for (const row of rows) {
      if (!row.usn || !row.fullName || !row.email) {
        failed++;
        errorReport.push({
          row: row.rowNumber,
          usn: row.usn || 'N/A',
          fullName: row.fullName || 'N/A',
          errorReason: row.errors?.join('; ') || 'Missing critical fields (USN, Name, or Email).'
        });
        continue;
      }

      if (!row.departmentId) {
        const deptRes = resolveDepartmentFromUsn(row.usn);
        if (deptRes.success && deptRes.code) {
          const cachedDeptId = deptMapByCode.get(deptRes.code);
          if (cachedDeptId) {
            row.departmentId = cachedDeptId;
          } else {
            // Create department atomically if not in cache
            const newDept = await ClearanceDepartment.create({
              code: deptRes.code,
              name: deptRes.name,
              description: `${deptRes.name} Academic Branch Department (HOD)`,
              requiresClearance: true,
              isAcademicBranch: true,
              displayOrder: 10,
              isActive: true
            });
            deptMapByCode.set(deptRes.code, newDept._id as mongoose.Types.ObjectId);
            row.departmentId = newDept._id as mongoose.Types.ObjectId;
          }
        }
      }

      if (!row.departmentId) {
        failed++;
        errorReport.push({
          row: row.rowNumber,
          usn: row.usn,
          fullName: row.fullName,
          errorReason: 'Unable to determine department from USN.'
        });
        continue;
      }

      validRows.push(row);
    }

    if (validRows.length === 0) {
      return { imported, skipped, updated, failed, errorReport };
    }

    // 2. Single-query batch fetch all existing students and users
    const usnList = validRows.map((r) => r.usn);
    const emailList = validRows.map((r) => r.email.toLowerCase().trim());

    const [existingStudents, existingUsers] = await Promise.all([
      Student.find({ usn: { $in: usnList } }).lean(),
      User.find({ email: { $in: emailList } }).lean()
    ]);

    const studentMap = new Map<string, any>(existingStudents.map((s) => [s.usn, s]));
    const userMap = new Map<string, any>(existingUsers.map((u) => [u.email, u]));

    const studentsToCreate: any[] = [];
    const usersToCreate: any[] = [];
    const studentUpdateOps: any[] = [];
    const userUpdateOps: any[] = [];

    // Parallel password hashing for new accounts
    const rowsToCreatePassword = validRows.filter((r) => {
      const existingStudent = studentMap.get(r.usn);
      if (existingStudent) return duplicateAction === 'UPDATE' && !userMap.has(r.email);
      return true;
    });

    const passwordHashMap = new Map<string, string>();
    const CHUNK_HASH = 100;
    for (let i = 0; i < rowsToCreatePassword.length; i += CHUNK_HASH) {
      const batch = rowsToCreatePassword.slice(i, i + CHUNK_HASH);
      await Promise.all(
        batch.map(async (r) => {
          if (!passwordHashMap.has(r.usn)) {
            const hash = await bcrypt.hash(String(r.usn || '123456'), 10);
            passwordHashMap.set(r.usn, hash);
          }
        })
      );
    }

    for (const row of validRows) {
      const existingStudent = studentMap.get(row.usn);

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
        } else if (duplicateAction === 'UPDATE') {
          studentUpdateOps.push({
            updateOne: {
              filter: { _id: existingStudent._id },
              update: {
                $set: {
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
                  graduationYear: row.graduationYear
                }
              }
            }
          });

          const existingUser = userMap.get(row.email);
          if (existingUser) {
            userUpdateOps.push({
              updateOne: {
                filter: { _id: existingUser._id },
                update: { $set: { email: row.email, name: row.fullName } }
              }
            });
          } else {
            const usnHash = passwordHashMap.get(row.usn) || (await bcrypt.hash(String(row.usn), 10));
            usersToCreate.push({
              email: row.email,
              passwordHash: usnHash,
              role: UserRole.STUDENT,
              name: row.fullName,
              associatedStudentId: existingStudent._id,
              isActive: true,
              mustChangePassword: true
            });
          }
          updated++;
          continue;
        }
      }

      // New Student
      const studentMongoId = new mongoose.Types.ObjectId();
      const studentId = `STU-${row.usn}`;

      studentsToCreate.push({
        _id: studentMongoId,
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

      const existingUser = userMap.get(row.email);
      if (!existingUser) {
        const usnHash = passwordHashMap.get(row.usn) || (await bcrypt.hash(String(row.usn), 10));
        usersToCreate.push({
          email: row.email,
          passwordHash: usnHash,
          role: UserRole.STUDENT,
          name: row.fullName,
          associatedStudentId: studentMongoId,
          isActive: true,
          mustChangePassword: true
        });
      }

      imported++;
    }

    // High-speed native MongoDB bulk writes
    const bulkPromises: Promise<any>[] = [];

    if (studentsToCreate.length > 0) {
      bulkPromises.push(Student.insertMany(studentsToCreate, { ordered: false }));
    }
    if (usersToCreate.length > 0) {
      bulkPromises.push(User.insertMany(usersToCreate, { ordered: false }));
    }
    if (studentUpdateOps.length > 0) {
      bulkPromises.push(Student.bulkWrite(studentUpdateOps));
    }
    if (userUpdateOps.length > 0) {
      bulkPromises.push(User.bulkWrite(userUpdateOps));
    }

    await Promise.all(bulkPromises);

    // Auto-initialize NDC clearance tasks for all imported/created students
    const { NdcWorkflowService } = await import('./NdcWorkflowService');
    const allProcessedStudents = await Student.find({ usn: { $in: validRows.map((r) => r.usn) } });
    for (const student of allProcessedStudents) {
      await NdcWorkflowService.ensureStudentNdcRequest(student._id, reqObj);
    }

    await AuditService.log(
      reqObj || null,
      'STUDENT_IMPORTED',
      'Student',
      `Bulk student import completed: ${imported} imported, ${updated} updated, ${skipped} skipped, ${failed} failed. Total processed: ${rows.length}.`,
      adminUserId
    );

    return {
      imported,
      skipped,
      updated,
      failed,
      errorReport
    };
  }
}

/**
 * Smart equivalence comparison between USN-derived department and user-supplied Excel department string.
 * Handles & vs and, plurals (System vs Systems), and common abbreviations (Engg vs Engineering).
 */
export function areDepartmentNamesEquivalent(derivedName: string, suppliedName: string, code: string): boolean {
  if (!derivedName || !suppliedName) return true;

  const normalizeStr = (str: string) =>
    str
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/engg/g, 'engineering')
      .replace(/dept\.?|department|branch/g, '')
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/s\b/g, '') // remove trailing 's' plural words (e.g. systems -> system)
      .replace(/\s+/g, ' ')
      .trim();

  const nDerived = normalizeStr(derivedName);
  const nSupplied = normalizeStr(suppliedName);
  const nCode = (code || '').toLowerCase().trim();

  if (nDerived === nSupplied) return true;
  if (nCode && (nSupplied === nCode || nSupplied.includes(nCode))) return true;
  if (nDerived.includes(nSupplied) || nSupplied.includes(nDerived)) return true;

  // Word token overlap matching (ignoring common stop words)
  const stopWords = new Set(['and', 'of', 'in', '&', 'the']);
  const derivedTokens = nDerived.split(' ').filter((w) => w.length > 1 && !stopWords.has(w));
  const suppliedTokens = nSupplied.split(' ').filter((w) => w.length > 1 && !stopWords.has(w));

  if (derivedTokens.length === 0 || suppliedTokens.length === 0) return true;

  let matchCount = 0;
  for (const token of suppliedTokens) {
    if (derivedTokens.some((dt) => dt.includes(token) || token.includes(dt))) {
      matchCount++;
    }
  }

  // If at least 50% of significant words match or 2+ major words match
  const ratio = matchCount / Math.min(derivedTokens.length, suppliedTokens.length);
  return ratio >= 0.5 || matchCount >= 2;
}
