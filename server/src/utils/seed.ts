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

    // 3. Clear All Demo Data Collections
    await Student.deleteMany({});
    await ClearanceOfficer.deleteMany({});
    await NdcRequest.deleteMany({});
    await NdcClearance.deleteMany({});
    await NdcCertificate.deleteMany({});
    await AuditLog.deleteMany({});
    await User.deleteMany({});

    // 4. Default Clearance Departments (Authoritative Institutional List)
    await ClearanceDepartment.deleteMany({});
    const deptsData = [
      { name: 'Central Library', code: 'LIB', description: 'Borrowed reference books, textbooks, and library resource clearances', displayOrder: 1 },
      { name: 'Laboratory In-charges', code: 'LAB', description: 'Laboratory handbooks, workshop tools, and equipment clearances', displayOrder: 2 },
      { name: 'Hostel Warden / Administration', code: 'HST', description: 'Hostel room fee balance, mess dues, and room key handover', displayOrder: 3 },
      { name: 'Physical Education / Sports Section', code: 'SPT', description: 'Sports equipment, gym items, and athletic uniform clearances', displayOrder: 4 },
      { name: 'Scholarship / Cashier / Accounts Section', code: 'ACC', description: 'Tuition fee arrears, exam fee balances, fines, and cashier clearances', displayOrder: 5 },
      { name: 'College Office / Administrative Section', code: 'ADM', description: 'Overall institutional & administrative clearance', displayOrder: 6 }
    ];

    const createdDepts = await ClearanceDepartment.insertMany(deptsData);
    console.log(`[Seed]: ${createdDepts.length} clearance departments created.`);

    // 5. Seed Single Admin Account
    const adminPasswordHash = await bcrypt.hash('admin123', 10);
    await User.create({
      email: 'admin@gmail.com',
      passwordHash: adminPasswordHash,
      role: UserRole.SUPER_ADMIN,
      name: 'System Administrator',
      isActive: true
    });

    console.log('[Seed]: Clean database state initialized with Admin [admin@gmail.com].');
    console.log('--- SEEDING COMPLETE ---');
  } catch (err) {
    console.error('[Seed Error]:', err);
  }
};

if (require.main === module) {
  seedDatabase().then(() => process.exit(0));
}
