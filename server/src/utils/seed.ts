import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import User from '../models/User';
import Student from '../models/Student';
import ClearanceDepartment from '../models/ClearanceDepartment';
import ClearanceOfficer from '../models/ClearanceOfficer';
import NdcRequest from '../models/NdcRequest';
import NdcClearance from '../models/NdcClearance';
import NdcCertificate from '../models/NdcCertificate';
import AuditLog from '../models/AuditLog';
import CertificateSequence from '../models/CertificateSequence';
import Setting from '../models/Setting';
import { UserRole } from '../constants/roles';

dotenv.config();

export const seedDatabase = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/NDS';
    await mongoose.connect(mongoUri);
    console.log('[Seed]: Connected to MongoDB...');

    // 1. Initial Settings
    await Setting.deleteMany({});
    await Setting.create({
      collegeName: 'MALNAD COLLEGE OF ENGINEERING',
      collegeAddress: 'Autonomous Institution Affiliated to VTU, Belagavi | PB No. 21, Hassan, Karnataka - 573202',
      certificateTitle: 'NO DUE CERTIFICATE',
      certificatePrefix: 'NDC/MCE/',
      signatoryName: 'Dr. K. S. Ananth',
      signatoryDesignation: 'Dean & Administrative Officer'
    });
    console.log('[Seed]: System settings initialized.');

    // 2. Certificate Sequence Counter
    await CertificateSequence.deleteMany({});
    await CertificateSequence.create({
      key: 'NDC',
      year: new Date().getFullYear(),
      prefix: 'NDC/MCE/',
      currentNumber: 0
    });

    // 3. Clear Existing Clearance Departments & Users (preserve student data if already imported, or clear demo accounts)
    await ClearanceOfficer.deleteMany({});
    await User.deleteMany({ role: { $in: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DEPARTMENT_OFFICER, UserRole.HOD] } });

    // 4. Default Clearance Departments (Authoritative Institutional List)
    const deptsData = [
      { name: 'Central Library', code: 'LIB', description: 'Borrowed reference books, textbooks, and library resource clearances', displayOrder: 1, isAcademicBranch: false },
      { name: 'Laboratory In-charges', code: 'LAB', description: 'Laboratory handbooks, workshop tools, and equipment clearances', displayOrder: 2, isAcademicBranch: false },
      { name: 'Hostel Warden / Administration', code: 'HST', description: 'Hostel room fee balance, mess dues, and room key handover', displayOrder: 3, isAcademicBranch: false },
      { name: 'Physical Education / Sports Section', code: 'SPT', description: 'Sports equipment, gym items, and athletic uniform clearances', displayOrder: 4, isAcademicBranch: false },
      { name: 'Scholarship / Cashier / Accounts Section', code: 'ACC', description: 'Tuition fee arrears, exam fee balances, fines, and cashier clearances', displayOrder: 5, isAcademicBranch: false },
      { name: 'College Office / Administrative Section', code: 'ADM', description: 'Overall institutional & administrative clearance', displayOrder: 6, isAcademicBranch: false }
    ];

    for (const d of deptsData) {
      await ClearanceDepartment.findOneAndUpdate({ code: d.code }, { $set: d }, { upsert: true, new: true });
    }

    const libDept = await ClearanceDepartment.findOne({ code: 'LIB' });
    const labDept = await ClearanceDepartment.findOne({ code: 'LAB' });
    const hstDept = await ClearanceDepartment.findOne({ code: 'HST' });
    const sptDept = await ClearanceDepartment.findOne({ code: 'SPT' });
    const accDept = await ClearanceDepartment.findOne({ code: 'ACC' });
    const admDept = await ClearanceDepartment.findOne({ code: 'ADM' });

    // 5. Seed Pre-configured Demo Accounts
    const adminPass = await bcrypt.hash('Admin@123', 10);
    const officerPass = await bcrypt.hash('Officer@123', 10);

    // Super Admin & System Admin
    await User.create({
      email: 'superadmin@mce.ac.in',
      passwordHash: adminPass,
      role: UserRole.SUPER_ADMIN,
      name: 'Super Administrator',
      isActive: true
    });

    await User.create({
      email: 'admin@mce.ac.in',
      passwordHash: adminPass,
      role: UserRole.ADMIN,
      name: 'System Administrator',
      isActive: true
    });

    // 6. College Office / Administrative Section Clearance Officer (#6 ADM)
    const admUser = await User.create({
      email: 'office@mce.ac.in',
      passwordHash: officerPass,
      role: UserRole.DEPARTMENT_OFFICER,
      name: 'Administrative Office In-charge',
      departmentId: admDept?._id,
      isActive: true
    });
    if (admDept) {
      const admOfficer = await ClearanceOfficer.create({
        userId: admUser._id,
        employeeId: 'EMP-ADM-01',
        name: admUser.name,
        email: admUser.email,
        departmentIds: [admDept._id],
        isActive: true
      });
      admUser.associatedOfficerId = admOfficer._id;
      await admUser.save();
    }

    // 1. Central Library Officer (#1 LIB)
    const libUser = await User.create({
      email: 'library@mce.ac.in',
      passwordHash: officerPass,
      role: UserRole.DEPARTMENT_OFFICER,
      name: 'Central Library Officer',
      departmentId: libDept?._id,
      isActive: true
    });
    if (libDept) {
      const libOfficer = await ClearanceOfficer.create({
        userId: libUser._id,
        employeeId: 'EMP-LIB-01',
        name: libUser.name,
        email: libUser.email,
        departmentIds: [libDept._id],
        isActive: true
      });
      libUser.associatedOfficerId = libOfficer._id;
      await libUser.save();
    }

    // 2. Laboratory In-charges (#2 LAB)
    const labUser = await User.create({
      email: 'lab@mce.ac.in',
      passwordHash: officerPass,
      role: UserRole.DEPARTMENT_OFFICER,
      name: 'Laboratory In-charge Officer',
      departmentId: labDept?._id,
      isActive: true
    });
    if (labDept) {
      const labOfficer = await ClearanceOfficer.create({
        userId: labUser._id,
        employeeId: 'EMP-LAB-01',
        name: labUser.name,
        email: labUser.email,
        departmentIds: [labDept._id],
        isActive: true
      });
      labUser.associatedOfficerId = labOfficer._id;
      await labUser.save();
    }

    // 3. Hostel Warden / Administration (#3 HST)
    const hstUser = await User.create({
      email: 'hostel@mce.ac.in',
      passwordHash: officerPass,
      role: UserRole.DEPARTMENT_OFFICER,
      name: 'Hostel Warden',
      departmentId: hstDept?._id,
      isActive: true
    });
    if (hstDept) {
      const hstOfficer = await ClearanceOfficer.create({
        userId: hstUser._id,
        employeeId: 'EMP-HST-01',
        name: hstUser.name,
        email: hstUser.email,
        departmentIds: [hstDept._id],
        isActive: true
      });
      hstUser.associatedOfficerId = hstOfficer._id;
      await hstUser.save();
    }

    // 4. Physical Education / Sports Section (#4 SPT)
    const sptUser = await User.create({
      email: 'sports@mce.ac.in',
      passwordHash: officerPass,
      role: UserRole.DEPARTMENT_OFFICER,
      name: 'Physical Education / Sports Officer',
      departmentId: sptDept?._id,
      isActive: true
    });
    if (sptDept) {
      const sptOfficer = await ClearanceOfficer.create({
        userId: sptUser._id,
        employeeId: 'EMP-SPT-01',
        name: sptUser.name,
        email: sptUser.email,
        departmentIds: [sptDept._id],
        isActive: true
      });
      sptUser.associatedOfficerId = sptOfficer._id;
      await sptUser.save();
    }

    // 5. Scholarship / Cashier / Accounts Section (#5 ACC)
    const accUser = await User.create({
      email: 'accounts@mce.ac.in',
      passwordHash: officerPass,
      role: UserRole.DEPARTMENT_OFFICER,
      name: 'Accounts & Cashier Officer',
      departmentId: accDept?._id,
      isActive: true
    });
    if (accDept) {
      const accOfficer = await ClearanceOfficer.create({
        userId: accUser._id,
        employeeId: 'EMP-ACC-01',
        name: accUser.name,
        email: accUser.email,
        departmentIds: [accDept._id],
        isActive: true
      });
      accUser.associatedOfficerId = accOfficer._id;
      await accUser.save();
    }

    // 6. Academic Teaching Dept Faculty (ISE)
    const iseDept = await ClearanceDepartment.findOne({ code: 'IS' }) || await ClearanceDepartment.create({
      name: 'Information Science & Engineering',
      code: 'IS',
      description: 'Department of Information Science & Engineering Academic Faculty Desk',
      isAcademicBranch: true,
      displayOrder: 7
    });

    const facultyUser = await User.create({
      email: 'faculty.is@mce.ac.in',
      passwordHash: officerPass,
      role: UserRole.HOD,
      name: 'Department Faculty (ISE)',
      departmentId: iseDept._id,
      isActive: true
    });
    const facultyOfficer = await ClearanceOfficer.create({
      userId: facultyUser._id,
      employeeId: 'EMP-FAC-IS-01',
      name: facultyUser.name,
      email: facultyUser.email,
      departmentIds: [iseDept._id],
      isActive: true
    });
    facultyUser.associatedOfficerId = facultyOfficer._id;
    await facultyUser.save();

    // Also support hod.is@mce.ac.in alias if needed
    const hodUser = await User.create({
      email: 'hod.is@mce.ac.in',
      passwordHash: officerPass,
      role: UserRole.HOD,
      name: 'Department Faculty (ISE)',
      departmentId: iseDept._id,
      isActive: true
    });
    hodUser.associatedOfficerId = facultyOfficer._id;
    await hodUser.save();

    console.log('[Seed]: Successfully seeded all 6 central clearance departments and Department Faculty accounts.');
    console.log('--- SEEDING COMPLETE ---');
  } catch (err) {
    console.error('[Seed Error]:', err);
  }
};

if (require.main === module) {
  seedDatabase().then(() => process.exit(0));
}
