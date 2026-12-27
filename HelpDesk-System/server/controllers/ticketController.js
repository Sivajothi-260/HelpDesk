const mongoose = require('mongoose');
const Ticket = require('../models/Ticket');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const generateTicketCode = require('../utils/ticketCode');
const { createNotification, notifyAdminsAndTechs } = require('../services/notificationService');

const findTicketByIdOrCode = async (idOrCode) => {
  if (mongoose.Types.ObjectId.isValid(idOrCode)) {
    return Ticket.findById(idOrCode);
  }
  return Ticket.findOne({ ticketCode: idOrCode.toUpperCase() });
};

const canViewTicket = (user, ticket) => {
  if (user.role === 'admin') return true;
  if (user.role === 'employee') {
    return String(ticket.createdBy?._id || ticket.createdBy) === String(user._id);
  }
  if (user.role === 'technician') {
    const assignedId = ticket.assignedTechnician?._id || ticket.assignedTechnician;
    const creatorId = ticket.createdBy?._id || ticket.createdBy;
    return !assignedId || String(assignedId) === String(user._id) || String(creatorId) === String(user._id);
  }
  return false;
};

const populateTicketQuery = (query) =>
  query
    .populate('createdBy', 'name email department role profileImage jobTitle')
    .populate('assignedTechnician', 'name email department role profileImage jobTitle')
    .populate('activityLog.actor', 'name role email profileImage');

const getTickets = asyncHandler(async (req, res) => {
  const {
    search,
    status,
    priority,
    department,
    category,
    assignedTechnician,
    scope,
    sort = 'newest',
    page = 1,
    limit = 10,
  } = req.query;

  const filter = {};
  const andConditions = [];

  if (req.user.role === 'employee') {
    filter.createdBy = req.user._id;
  } else if (req.user.role === 'technician') {
    if (scope === 'assigned') {
      filter.assignedTechnician = req.user._id;
    } else if (scope === 'unassigned') {
      filter.assignedTechnician = null;
    } else if (scope === 'mine') {
      filter.createdBy = req.user._id;
    } else {
      andConditions.push({
        $or: [
          { assignedTechnician: req.user._id },
          { assignedTechnician: null },
          { createdBy: req.user._id },
        ],
      });
    }
  } else if (req.user.role === 'admin') {
    if (scope === 'mine') {
      filter.createdBy = req.user._id;
    } else if (scope === 'assigned') {
      filter.assignedTechnician = req.user._id;
    } else if (scope === 'unassigned') {
      filter.assignedTechnician = null;
    }
  }

  if (status && status !== 'all') filter.status = status;
  if (priority && priority !== 'all') filter.priority = priority;
  if (department && department !== 'all') filter.department = department;
  if (category && category !== 'all') filter.category = category;

  if (assignedTechnician && assignedTechnician !== 'all') {
    if (assignedTechnician === 'unassigned') {
      filter.assignedTechnician = null;
    } else if (mongoose.Types.ObjectId.isValid(assignedTechnician)) {
      if (req.user.role === 'admin' || String(assignedTechnician) === String(req.user._id)) {
        filter.assignedTechnician = new mongoose.Types.ObjectId(assignedTechnician);
      }
    }
  }

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    andConditions.push({
      $or: [
        { ticketCode: regex },
        { title: regex },
        { description: regex },
        { category: regex },
        { department: regex },
      ],
    });
  }

  if (andConditions.length > 0) {
    filter.$and = andConditions;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  let sortOption = { createdAt: -1 };
  if (sort === 'oldest') sortOption = { createdAt: 1 };
  if (sort === 'updated') sortOption = { updatedAt: -1 };

  const [tickets, total] = await Promise.all([
    Ticket.find(filter)
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum)
      .populate('createdBy', 'name email department role profileImage')
      .populate('assignedTechnician', 'name email department role profileImage'),
    Ticket.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: tickets,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  });
});

const createTicket = asyncHandler(async (req, res) => {
  const { title, description, category, department, priority = 'Medium' } = req.body;
  const ticketCode = await generateTicketCode();

  const attachments = (req.files || []).map((file) => ({
    originalName: file.originalname,
    filename: file.filename,
    mimeType: file.mimetype,
    size: file.size,
    url: `/uploads/${file.filename}`,
  }));

  const ticket = await Ticket.create({
    ticketCode,
    title,
    description,
    category,
    department: department || req.user.department || 'IT',
    priority,
    status: 'Open',
    createdBy: req.user._id,
    attachments,
    activityLog: [
      {
        action: 'created',
        description: `Ticket ${ticketCode} created by ${req.user.name} (${priority} priority).`,
        actor: req.user._id,
        meta: { priority, category, department: department || req.user.department || 'IT' },
      },
    ],
  });

  await notifyAdminsAndTechs({
    ticketId: ticket._id,
    message: `New ticket ${ticketCode}: "${title}" (${priority} priority) raised by ${req.user.name}.`,
    type: 'ticket_created',
    excludeUserId: req.user._id,
  });

  const populated = await populateTicketQuery(Ticket.findById(ticket._id));

  res.status(201).json({
    success: true,
    message: `Ticket ${ticketCode} created successfully.`,
    data: populated,
  });
});

const getTicketById = asyncHandler(async (req, res, next) => {
  const existing = await findTicketByIdOrCode(req.params.id);
  if (!existing) {
    return next(new AppError('Ticket not found.', 404));
  }

  if (!canViewTicket(req.user, existing)) {
    return next(new AppError('You do not have permission to view this ticket.', 403));
  }

  const ticket = await populateTicketQuery(Ticket.findById(existing._id));

  res.status(200).json({
    success: true,
    data: ticket,
  });
});

const updateTicket = asyncHandler(async (req, res, next) => {
  const ticket = await findTicketByIdOrCode(req.params.id);
  if (!ticket) {
    return next(new AppError('Ticket not found.', 404));
  }

  const isOwner = String(ticket.createdBy) === String(req.user._id);
  const isAssignedTech =
    req.user.role === 'technician' &&
    ticket.assignedTechnician &&
    String(ticket.assignedTechnician) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';

  if (req.user.role === 'employee') {
    if (!isOwner) {
      return next(new AppError('You can only edit your own tickets.', 403));
    }
    if (ticket.status !== 'Open') {
      return next(new AppError('Only open tickets can be edited by employees.', 400));
    }
  } else if (req.user.role === 'technician' && !isAssignedTech && !isOwner) {
    return next(new AppError('Claim or be assigned to this ticket before editing it.', 403));
  }

  const { title, description, category, department, priority } = req.body;
  const changes = [];

  if (title !== undefined && title !== ticket.title && (isAdmin || isOwner)) {
    changes.push(`title`);
    ticket.title = title;
  }
  if (description !== undefined && description !== ticket.description && (isAdmin || isOwner)) {
    changes.push(`description`);
    ticket.description = description;
  }
  if (category !== undefined && category !== ticket.category && (isAdmin || isOwner || isAssignedTech)) {
    changes.push(`category (${ticket.category} → ${category})`);
    ticket.category = category;
  }
  if (department !== undefined && department !== ticket.department && (isAdmin || isOwner)) {
    changes.push(`department (${ticket.department} → ${department})`);
    ticket.department = department;
  }

  let priorityChanged = false;
  let oldPriority = ticket.priority;
  if (priority !== undefined && priority !== ticket.priority) {
    priorityChanged = true;
    ticket.priority = priority;
  }

  if (changes.length === 0 && !priorityChanged) {
    return next(new AppError('No valid changes provided.', 400));
  }

  if (priorityChanged) {
    ticket.activityLog.push({
      action: 'priority_changed',
      description: `${req.user.name} changed priority from ${oldPriority} to ${priority}.`,
      actor: req.user._id,
      meta: { from: oldPriority, to: priority },
    });
  }

  if (changes.length > 0) {
    ticket.activityLog.push({
      action: 'updated',
      description: `${req.user.name} updated ${changes.join(', ')}.`,
      actor: req.user._id,
      meta: { changes },
    });
  }

  await ticket.save();

  if (priorityChanged) {
    const notifyTarget = isOwner ? ticket.assignedTechnician : ticket.createdBy;
    if (notifyTarget && String(notifyTarget) !== String(req.user._id)) {
      await createNotification({
        recipientId: notifyTarget,
        ticketId: ticket._id,
        message: `Priority on ${ticket.ticketCode} changed from ${oldPriority} to ${priority}.`,
        type: 'status_changed',
      });
    }
  }

  const populated = await populateTicketQuery(Ticket.findById(ticket._id));

  res.status(200).json({
    success: true,
    message: 'Ticket updated successfully.',
    data: populated,
  });
});

const updateTicketStatus = asyncHandler(async (req, res, next) => {
  const { status, note } = req.body;
  const ticket = await findTicketByIdOrCode(req.params.id);
  if (!ticket) {
    return next(new AppError('Ticket not found.', 404));
  }

  if (ticket.status === status) {
    return next(new AppError(`Ticket is already marked as ${status}.`, 400));
  }

  const isOwner = String(ticket.createdBy) === String(req.user._id);
  const isAssignedTech =
    req.user.role === 'technician' &&
    ticket.assignedTechnician &&
    String(ticket.assignedTechnician) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';
  const prevStatus = ticket.status;

  if (req.user.role === 'employee') {
    if (!isOwner) {
      return next(new AppError('You do not have permission to update this ticket.', 403));
    }
    const isReopen = prevStatus === 'Resolved' && status === 'Open';
    const isCancel = prevStatus === 'Open' && status === 'Cancelled';
    if (!isReopen && !isCancel) {
      return next(
        new AppError('Employees can only cancel open tickets or reopen resolved tickets.', 403)
      );
    }
  } else if (req.user.role === 'technician') {
    if (!isAssignedTech && !isAdmin) {
      return next(
        new AppError('You must claim this ticket before updating its status.', 403)
      );
    }
  }

  ticket.status = status;
  let action = 'status_changed';
  let notificationType = 'status_changed';
  let description = `${req.user.name} changed status from ${prevStatus} to ${status}.`;

  if (status === 'Resolved') {
    ticket.resolvedAt = new Date();
    action = 'resolved';
    notificationType = 'ticket_resolved';
    description = `${req.user.name} marked the ticket as Resolved.`;
  } else if (prevStatus === 'Resolved' && status === 'Open') {
    ticket.resolvedAt = null;
    action = 'reopened';
    notificationType = 'ticket_reopened';
    description = `${req.user.name} reopened the ticket.`;
  } else if (status === 'Cancelled') {
    ticket.resolvedAt = null;
    action = 'cancelled';
    description = `${req.user.name} cancelled the ticket.`;
  }

  if (note && note.trim()) {
    description += ` Note: "${note.trim()}"`;
  }

  ticket.activityLog.push({
    action,
    description,
    actor: req.user._id,
    meta: { from: prevStatus, to: status, note: note || '' },
  });

  await ticket.save();

  if (String(ticket.createdBy) !== String(req.user._id)) {
    await createNotification({
      recipientId: ticket.createdBy,
      ticketId: ticket._id,
      message: `${ticket.ticketCode} status updated to ${status} by ${req.user.name}.`,
      type: notificationType,
    });
  }
  if (ticket.assignedTechnician && String(ticket.assignedTechnician) !== String(req.user._id)) {
    await createNotification({
      recipientId: ticket.assignedTechnician,
      ticketId: ticket._id,
      message: `${ticket.ticketCode} was ${action === 'reopened' ? 'reopened' : `moved to ${status}`} by ${req.user.name}.`,
      type: notificationType,
    });
  }
  if (action === 'reopened' && !ticket.assignedTechnician) {
    await notifyAdminsAndTechs({
      ticketId: ticket._id,
      message: `${ticket.ticketCode} was reopened by ${req.user.name} and needs attention.`,
      type: 'ticket_reopened',
      excludeUserId: req.user._id,
    });
  }

  const populated = await populateTicketQuery(Ticket.findById(ticket._id));

  res.status(200).json({
    success: true,
    message: `Ticket status updated to ${status}.`,
    data: populated,
  });
});

const assignTicket = asyncHandler(async (req, res, next) => {
  const { technicianId, action } = req.body;
  const ticket = await findTicketByIdOrCode(req.params.id);
  if (!ticket) {
    return next(new AppError('Ticket not found.', 404));
  }

  if (req.user.role === 'employee') {
    return next(new AppError('Employees cannot assign or claim tickets.', 403));
  }

  const isClaim = action === 'claim';
  const isUnassign = action === 'unassign' || technicianId === null || technicianId === '';

  if (isClaim) {
    if (ticket.assignedTechnician) {
      if (String(ticket.assignedTechnician) === String(req.user._id)) {
        return next(new AppError('You are already assigned to this ticket.', 409));
      }
      return next(new AppError('This ticket is already assigned to another technician.', 409));
    }

    ticket.assignedTechnician = req.user._id;
    if (ticket.status === 'Open') {
      ticket.status = 'In Progress';
    }
    ticket.activityLog.push({
      action: 'claimed',
      description: `${req.user.name} claimed this ticket.`,
      actor: req.user._id,
      meta: { technicianId: req.user._id },
    });
    await ticket.save();

    if (String(ticket.createdBy) !== String(req.user._id)) {
      await createNotification({
        recipientId: ticket.createdBy,
        ticketId: ticket._id,
        message: `${req.user.name} claimed your ticket ${ticket.ticketCode} and is now working on it.`,
        type: 'ticket_assigned',
      });
    }

    const populated = await populateTicketQuery(Ticket.findById(ticket._id));
    return res.status(200).json({
      success: true,
      message: `You claimed ${ticket.ticketCode}.`,
      data: populated,
    });
  }

  if (isUnassign) {
    if (
      req.user.role === 'technician' &&
      String(ticket.assignedTechnician) !== String(req.user._id)
    ) {
      return next(new AppError('You can only unassign tickets currently assigned to you.', 403));
    }
    if (!ticket.assignedTechnician) {
      return next(new AppError('This ticket is already unassigned.', 400));
    }
    const previousTech = await User.findById(ticket.assignedTechnician).select('name');
    ticket.assignedTechnician = null;
    ticket.activityLog.push({
      action: 'unassigned',
      description: `${req.user.name} unassigned ${previousTech?.name || 'technician'} from this ticket.`,
      actor: req.user._id,
    });
    await ticket.save();

    const populated = await populateTicketQuery(Ticket.findById(ticket._id));
    return res.status(200).json({
      success: true,
      message: 'Technician unassigned from ticket.',
      data: populated,
    });
  }

  if (req.user.role !== 'admin') {
    return next(new AppError('Only administrators can assign tickets to other technicians.', 403));
  }

  if (!mongoose.Types.ObjectId.isValid(technicianId)) {
    return next(new AppError('Invalid technician ID.', 400));
  }

  const tech = await User.findById(technicianId);
  if (!tech || !['technician', 'admin'].includes(tech.role)) {
    return next(new AppError('Selected user is not a valid IT technician.', 400));
  }
  if (!tech.isActive) {
    return next(new AppError('Cannot assign ticket to a deactivated technician.', 400));
  }

  if (ticket.assignedTechnician && String(ticket.assignedTechnician) === String(tech._id)) {
    return next(new AppError(`This ticket is already assigned to ${tech.name}.`, 409));
  }

  ticket.assignedTechnician = tech._id;
  if (ticket.status === 'Open') {
    ticket.status = 'In Progress';
  }
  ticket.activityLog.push({
    action: 'assigned',
    description: `${req.user.name} assigned this ticket to ${tech.name}.`,
    actor: req.user._id,
    meta: { technicianId: tech._id, technicianName: tech.name },
  });
  await ticket.save();

  if (String(tech._id) !== String(req.user._id)) {
    await createNotification({
      recipientId: tech._id,
      ticketId: ticket._id,
      message: `You were assigned to ticket ${ticket.ticketCode}: "${ticket.title}".`,
      type: 'ticket_assigned',
    });
  }
  if (String(ticket.createdBy) !== String(req.user._id)) {
    await createNotification({
      recipientId: ticket.createdBy,
      ticketId: ticket._id,
      message: `Your ticket ${ticket.ticketCode} has been assigned to ${tech.name}.`,
      type: 'ticket_assigned',
    });
  }

  const populated = await populateTicketQuery(Ticket.findById(ticket._id));
  res.status(200).json({
    success: true,
    message: `Ticket assigned to ${tech.name}.`,
    data: populated,
  });
});

const deleteTicket = asyncHandler(async (req, res, next) => {
  const ticket = await findTicketByIdOrCode(req.params.id);
  if (!ticket) {
    return next(new AppError('Ticket not found.', 404));
  }

  await Promise.all([
    Comment.deleteMany({ ticketId: ticket._id }),
    Notification.deleteMany({ ticketId: ticket._id }),
    Ticket.deleteOne({ _id: ticket._id }),
  ]);

  res.status(200).json({
    success: true,
    message: `Ticket ${ticket.ticketCode} deleted successfully.`,
  });
});

const getComments = asyncHandler(async (req, res, next) => {
  const ticket = await findTicketByIdOrCode(req.params.id);
  if (!ticket) {
    return next(new AppError('Ticket not found.', 404));
  }
  if (!canViewTicket(req.user, ticket)) {
    return next(new AppError('You do not have permission to view comments on this ticket.', 403));
  }

  const filter = { ticketId: ticket._id };
  if (req.user.role === 'employee') {
    filter.type = 'public';
  }

  const comments = await Comment.find(filter)
    .sort({ createdAt: 1 })
    .populate('author', 'name email role department profileImage');

  res.status(200).json({
    success: true,
    data: comments,
  });
});

const addComment = asyncHandler(async (req, res, next) => {
  const { message, type = 'public' } = req.body;
  const ticket = await findTicketByIdOrCode(req.params.id);
  if (!ticket) {
    return next(new AppError('Ticket not found.', 404));
  }
  if (!canViewTicket(req.user, ticket)) {
    return next(new AppError('You do not have permission to comment on this ticket.', 403));
  }

  if (type === 'internal' && req.user.role === 'employee') {
    return next(new AppError('Only technicians and administrators can add internal notes.', 403));
  }

  const comment = await Comment.create({
    ticketId: ticket._id,
    author: req.user._id,
    message,
    type,
  });

  ticket.activityLog.push({
    action: type === 'internal' ? 'internal_note_added' : 'comment_added',
    description:
      type === 'internal'
        ? `${req.user.name} added an internal note.`
        : `${req.user.name} added a reply.`,
    actor: req.user._id,
    meta: { commentId: comment._id, type },
  });
  await ticket.save();

  if (type === 'public') {
    const targets = [];
    if (String(ticket.createdBy) !== String(req.user._id)) {
      targets.push(ticket.createdBy);
    }
    if (ticket.assignedTechnician && String(ticket.assignedTechnician) !== String(req.user._id)) {
      targets.push(ticket.assignedTechnician);
    }
    await Promise.all(
      targets.map((recipientId) =>
        createNotification({
          recipientId,
          ticketId: ticket._id,
          message: `${req.user.name} replied on ${ticket.ticketCode}.`,
          type: 'comment_added',
        })
      )
    );
  } else if (ticket.assignedTechnician && String(ticket.assignedTechnician) !== String(req.user._id)) {
    await createNotification({
      recipientId: ticket.assignedTechnician,
      ticketId: ticket._id,
      message: `${req.user.name} added an internal note on ${ticket.ticketCode}.`,
      type: 'comment_added',
    });
  }

  const populated = await Comment.findById(comment._id).populate(
    'author',
    'name email role department profileImage'
  );

  res.status(201).json({
    success: true,
    message: type === 'internal' ? 'Internal note added.' : 'Comment posted.',
    data: populated,
  });
});

module.exports = {
  getTickets,
  createTicket,
  getTicketById,
  updateTicket,
  updateTicketStatus,
  assignTicket,
  deleteTicket,
  getComments,
  addComment,
};
