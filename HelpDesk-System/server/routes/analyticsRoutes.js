const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
  getOverview,
  getTicketAnalytics,
  getDepartmentAnalytics,
  getTechnicianAnalytics,
} = require('../controllers/analyticsController');

const router = express.Router();

router.use(protect);

router.get('/overview', getOverview);
router.get('/tickets', authorize('admin'), getTicketAnalytics);
router.get('/departments', authorize('admin'), getDepartmentAnalytics);
router.get('/technicians', authorize('admin'), getTechnicianAnalytics);

module.exports = router;
