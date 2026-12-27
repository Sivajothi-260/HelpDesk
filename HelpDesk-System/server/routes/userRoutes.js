const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const { uploadAvatar } = require('../middleware/upload');
const {
  getUsers,
  getUserById,
  updateUser,
  updateUserRole,
  updateUserStatus,
} = require('../controllers/userController');

const router = express.Router();

router.use(protect);

router.get('/', authorize('admin', 'technician'), getUsers);
router.get('/:id', getUserById);
router.patch('/:id', uploadAvatar.single('profileImage'), updateUser);

router.patch(
  '/:id/role',
  authorize('admin'),
  [body('role').isIn(['employee', 'technician', 'admin']).withMessage('Invalid user role.')],
  validate,
  updateUserRole
);

router.patch(
  '/:id/status',
  authorize('admin'),
  [body('isActive').isBoolean().withMessage('isActive must be a boolean.')],
  validate,
  updateUserStatus
);

module.exports = router;
