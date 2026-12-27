const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getSystemConfig,
  updateSystemConfig,
  getActivityLogs,
} = require('../controllers/systemController');

const router = express.Router();

router.use(protect);

router.get('/departments', getDepartments);
router.post(
  '/departments',
  authorize('admin'),
  [body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Department name is required.')],
  validate,
  createDepartment
);
router.patch('/departments/:id', authorize('admin'), updateDepartment);
router.delete('/departments/:id', authorize('admin'), deleteDepartment);

router.get('/system/config', getSystemConfig);
router.patch('/system/config', authorize('admin'), updateSystemConfig);
router.get('/system/activity-logs', authorize('admin'), getActivityLogs);

module.exports = router;
