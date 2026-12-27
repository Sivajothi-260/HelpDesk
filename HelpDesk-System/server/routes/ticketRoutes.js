const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const { uploadAttachments } = require('../middleware/upload');
const {
  getTickets,
  createTicket,
  getTicketById,
  updateTicket,
  updateTicketStatus,
  assignTicket,
  deleteTicket,
  getComments,
  addComment,
} = require('../controllers/ticketController');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(getTickets)
  .post(
    uploadAttachments.array('attachments', 5),
    [
      body('title').trim().isLength({ min: 3, max: 160 }).withMessage('Title must be between 3 and 160 characters.'),
      body('description').trim().isLength({ min: 5, max: 4000 }).withMessage('Description must be at least 5 characters.'),
      body('category')
        .isIn(['Hardware', 'Software', 'Network', 'Account Access', 'Other'])
        .withMessage('Invalid ticket category.'),
      body('department').trim().notEmpty().withMessage('Department is required.'),
      body('priority').optional().isIn(['Low', 'Medium', 'High']).withMessage('Invalid priority level.'),
    ],
    validate,
    createTicket
  );

router
  .route('/:id')
  .get(getTicketById)
  .patch(
    [
      body('title').optional().trim().isLength({ min: 3, max: 160 }).withMessage('Title must be 3-160 characters.'),
      body('description').optional().trim().isLength({ min: 5, max: 4000 }).withMessage('Description must be at least 5 characters.'),
      body('category').optional().isIn(['Hardware', 'Software', 'Network', 'Account Access', 'Other']),
      body('priority').optional().isIn(['Low', 'Medium', 'High']),
      body('department').optional().trim().notEmpty(),
    ],
    validate,
    updateTicket
  )
  .delete(authorize('admin'), deleteTicket);

router.patch(
  '/:id/status',
  [
    body('status')
      .isIn(['Open', 'In Progress', 'Resolved', 'Cancelled'])
      .withMessage('Invalid ticket status.'),
    body('note').optional().trim().isLength({ max: 500 }),
  ],
  validate,
  updateTicketStatus
);

router.patch('/:id/assign', authorize('admin', 'technician'), assignTicket);

router
  .route('/:id/comments')
  .get(getComments)
  .post(
    [
      body('message').trim().isLength({ min: 1, max: 2000 }).withMessage('Comment message cannot be empty.'),
      body('type').optional().isIn(['public', 'internal']).withMessage('Invalid comment type.'),
    ],
    validate,
    addComment
  );

module.exports = router;
