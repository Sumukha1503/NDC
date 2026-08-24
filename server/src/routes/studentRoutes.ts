import { Router } from 'express';
import { StudentController } from '../controllers/StudentController';
import { authenticateToken } from '../middleware/auth';
import { authorizeRoles } from '../middleware/rbac';
import { UserRole } from '../constants/roles';
import { uploadExcel } from '../middleware/upload';

const router = Router();

router.get('/template', StudentController.downloadTemplate);

router.use(authenticateToken);

router.post('/import/preview', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), uploadExcel.single('file'), StudentController.previewImport);
router.post('/import/confirm', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), StudentController.confirmImport);

router.get('/', StudentController.getAllStudents);
router.get('/:id', StudentController.getStudentById);
router.post('/', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), StudentController.createStudent);
router.put('/:id', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), StudentController.updateStudent);
router.delete('/:id', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), StudentController.deleteStudent);
router.post('/bulk-delete', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), StudentController.bulkDeleteStudents);
router.post('/bulk-batch', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), StudentController.bulkUpdateBatch);

export default router;



