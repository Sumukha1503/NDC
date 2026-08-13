"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedDatabase = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const dotenv_1 = __importDefault(require("dotenv"));
const User_1 = __importDefault(require("../models/User"));
const Student_1 = __importDefault(require("../models/Student"));
const ClearanceDepartment_1 = __importDefault(require("../models/ClearanceDepartment"));
const ClearanceOfficer_1 = __importDefault(require("../models/ClearanceOfficer"));
const CertificateSequence_1 = __importDefault(require("../models/CertificateSequence"));
const Setting_1 = __importDefault(require("../models/Setting"));
const roles_1 = require("../constants/roles");
dotenv_1.default.config();
const seedDatabase = async () => {
    try {
        const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/no_due_system';
        await mongoose_1.default.connect(mongoUri);
        console.log('[Seed]: Connected to MongoDB...');
        // 1. Initial Settings
        await Setting_1.default.deleteMany({});
        await Setting_1.default.create({
            collegeName: 'MALNAD COLLEGE OF ENGINEERING',
            collegeAddress: 'Autonomous Institution Affiliated to VTU, Belagavi | PB No. 21, Hassan, Karnataka - 573202',
            certificateTitle: 'NO DUE CERTIFICATE',
            certificatePrefix: 'NDC/MCE/',
            signatoryName: 'Dr. K. S. Ananth',
            signatoryDesignation: 'Dean & Administrative Officer'
        });
        console.log('[Seed]: System settings initialized.');
        // 2. Certificate Sequence Counter
        await CertificateSequence_1.default.deleteMany({});
        await CertificateSequence_1.default.create({
            key: 'NDC',
            year: new Date().getFullYear(),
            prefix: 'NDC/MCE/',
            currentNumber: 0
        });
        // 3. Seed Departments
        await ClearanceDepartment_1.default.deleteMany({});
        const deptsData = [
            { name: 'Central Library', code: 'LIB', description: 'Book returns, fine clearances, digital resource access', displayOrder: 1 },
            { name: 'Finance & Accounts', code: 'ACC', description: 'Tuition fees, exam fees, hostel fee balance clearance', displayOrder: 2 },
            { name: 'Academic Department (ISE)', code: 'ISE', description: 'Project reports, lab handbooks, departmental clearance', displayOrder: 3 },
            { name: 'Hostel Administration', code: 'HST', description: 'Mess dues, room key handover, damage clearance', displayOrder: 4 },
            { name: 'Central Stores & Equipments', code: 'STR', description: 'Sports gear, lab toolkits, uniform clearances', displayOrder: 5 },
            { name: 'Transport Division', code: 'TRN', description: 'Bus pass dues & vehicle permit clearances', displayOrder: 6, requiresClearance: false }
        ];
        const createdDepts = await ClearanceDepartment_1.default.insertMany(deptsData);
        console.log(`[Seed]: ${createdDepts.length} clearance departments created.`);
        const libDept = createdDepts.find((d) => d.code === 'LIB');
        const accDept = createdDepts.find((d) => d.code === 'ACC');
        const iseDept = createdDepts.find((d) => d.code === 'ISE');
        const hstDept = createdDepts.find((d) => d.code === 'HST');
        const strDept = createdDepts.find((d) => d.code === 'STR');
        // 4. Seed Users & Profiles
        await User_1.default.deleteMany({});
        await ClearanceOfficer_1.default.deleteMany({});
        await Student_1.default.deleteMany({});
        const adminPassword = await bcryptjs_1.default.hash('Admin@123', 10);
        const officerPassword = await bcryptjs_1.default.hash('Officer@123', 10);
        const studentPassword = await bcryptjs_1.default.hash('Student@123', 10);
        // Super Admin
        await User_1.default.create({
            email: 'superadmin@mce.ac.in',
            passwordHash: adminPassword,
            role: roles_1.UserRole.SUPER_ADMIN,
            name: 'Super Admin Officer',
            isActive: true
        });
        // Admin
        await User_1.default.create({
            email: 'admin@mce.ac.in',
            passwordHash: adminPassword,
            role: roles_1.UserRole.ADMIN,
            name: 'College Registrar Admin',
            isActive: true
        });
        // Officers
        const officersData = [
            { name: 'Dr. Ramesh Library Head', email: 'library@mce.ac.in', empId: 'EMP-LIB-01', depts: [libDept._id] },
            { name: 'Suresh Finance Officer', email: 'accounts@mce.ac.in', empId: 'EMP-ACC-01', depts: [accDept._id] },
            { name: 'Prof. Mahesh ISE HOD', email: 'hod.ise@mce.ac.in', empId: 'EMP-ISE-01', depts: [iseDept._id], role: roles_1.UserRole.HOD },
            { name: 'Warden Vignesh Hostel', email: 'hostel@mce.ac.in', empId: 'EMP-HST-01', depts: [hstDept._id] },
            { name: 'Rajesh Stores Manager', email: 'stores@mce.ac.in', empId: 'EMP-STR-01', depts: [strDept._id] }
        ];
        for (const o of officersData) {
            const u = await User_1.default.create({
                email: o.email,
                passwordHash: officerPassword,
                role: o.role || roles_1.UserRole.DEPARTMENT_OFFICER,
                name: o.name,
                departmentId: o.depts[0],
                isActive: true
            });
            const officerProfile = await ClearanceOfficer_1.default.create({
                userId: u._id,
                employeeId: o.empId,
                name: o.name,
                email: o.email,
                departmentIds: o.depts,
                isActive: true
            });
            u.associatedOfficerId = officerProfile._id;
            await u.save();
        }
        console.log('[Seed]: Clearance officers and HOD initialized.');
        // Sample Students
        const student1 = await Student_1.default.create({
            studentId: 'STU-4MC22IS001',
            usn: '4MC22IS001',
            fullName: 'Sumukha V Sharma',
            email: 'student@mce.ac.in',
            phone: '9876543210',
            departmentId: iseDept._id,
            departmentName: iseDept.name,
            section: 'A',
            batch: '2022-2026',
            academicYear: '2025-2026',
            semester: '8th Semester',
            year: '4th Year',
            admissionYear: 2022,
            graduationYear: 2026,
            isActive: true
        });
        await User_1.default.create({
            email: 'student@mce.ac.in',
            passwordHash: studentPassword,
            role: roles_1.UserRole.STUDENT,
            name: 'Sumukha V Sharma',
            associatedStudentId: student1._id,
            isActive: true
        });
        const student2 = await Student_1.default.create({
            studentId: 'STU-4MC22IS045',
            usn: '4MC22IS045',
            fullName: 'Ananya Rao',
            email: 'ananya.is22@mce.ac.in',
            phone: '9876543211',
            departmentId: iseDept._id,
            departmentName: iseDept.name,
            section: 'B',
            batch: '2022-2026',
            academicYear: '2025-2026',
            semester: '8th Semester',
            year: '4th Year',
            admissionYear: 2022,
            graduationYear: 2026,
            isActive: true
        });
        await User_1.default.create({
            email: 'ananya.is22@mce.ac.in',
            passwordHash: studentPassword,
            role: roles_1.UserRole.STUDENT,
            name: 'Ananya Rao',
            associatedStudentId: student2._id,
            isActive: true
        });
        console.log('[Seed]: Sample students initialized.');
        console.log('--- SEEDING COMPLETE ---');
    }
    catch (err) {
        console.error('[Seed Error]:', err);
    }
};
exports.seedDatabase = seedDatabase;
if (require.main === module) {
    (0, exports.seedDatabase)().then(() => process.exit(0));
}
