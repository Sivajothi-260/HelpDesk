const User = require('../models/User');
const Ticket = require('../models/Ticket');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const getUsers = asyncHandler(async (req, res) => {
  const { search, role, department, isActive } = req.query;
  const filter = {};

  if (req.user.role === 'technician') {
    filter.role = { $in: ['technician', 'admin'] };
  } else if (role && role !== 'all') {
    filter.role = role;
  }

  if (department && department !== 'all') filter.department = department;
  if (isActive === 'true') filter.isActive = true;
  if (isActive === 'false') filter.isActive = false;

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ name: regex }, { email: regex }, { department: regex }, { jobTitle: regex }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 });

  const userIds = users.map((u) => u._id);
  const [assignedAgg, createdAgg] = await Promise.all([
    Ticket.aggregate([
      { $match: { assignedTechnician: { $in: userIds } } },
      {
        $group: {
          _id: '$assignedTechnician',
          open: { $sum: { $cond: [{ $eq: ['$status', 'Open'] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
    ]),
    Ticket.aggregate([
      { $match: { createdBy: { $in: userIds } } },
      { $group: { _id: '$createdBy', createdCount: { $sum: 1 } } },
    ]),
  ]);

  const assignedMap = new Map(assignedAgg.map((item) => [String(item._id), item]));
  const createdMap = new Map(createdAgg.map((item) => [String(item._id), item.createdCount]));

  const data = users.map((u) => {
    const json = u.toJSON();
    const w = assignedMap.get(String(u._id)) || { open: 0, inProgress: 0, resolved: 0, total: 0 };
    return {
      ...json,
      workload: {
        open: w.open,
        inProgress: w.inProgress,
        resolved: w.resolved,
        active: w.open + w.inProgress,
        totalAssigned: w.total,
        createdTickets: createdMap.get(String(u._id)) || 0,
      },
    };
  });

  res.status(200).json({
    success: true,
    data,
  });
});

const getUserById = asyncHandler(async (req, res, next) => {
  if (req.user.role !== 'admin' && String(req.user._id) !== String(req.params.id)) {
    return next(new AppError('You do not have permission to view this profile.', 403));
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  res.status(200).json({
    success: true,
    data: user.toJSON(),
  });
});

const updateUser = asyncHandler(async (req, res, next) => {
  const isSelf = String(req.user._id) === String(req.params.id);
  const isAdmin = req.user.role === 'admin';

  if (!isSelf && !isAdmin) {
    return next(new AppError('You do not have permission to update this profile.', 403));
  }

  const user = await User.findById(req.params.id).select('+password');
  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  const { name, department, jobTitle, currentPassword, newPassword, notificationPreferences, profileImage, isActive } =
    req.body;

  if (name !== undefined) user.name = name.trim();
  if (department !== undefined) user.department = department.trim();
  if (jobTitle !== undefined) user.jobTitle = jobTitle.trim();

  if (req.file) {
    user.profileImage = `/uploads/${req.file.filename}`;
  } else if (profileImage !== undefined) {
    user.profileImage = profileImage;
  }

  if (notificationPreferences !== undefined) {
    const prefs =
      typeof notificationPreferences === 'string'
        ? JSON.parse(notificationPreferences)
        : notificationPreferences;
    user.notificationPreferences = {
      ...user.notificationPreferences.toObject?.() || user.notificationPreferences,
      ...prefs,
    };
  }

  if (isActive !== undefined && isAdmin && !isSelf) {
    user.isActive = Boolean(isActive);
  }

  if (newPassword) {
    if (isSelf && !currentPassword) {
      return next(new AppError('Please enter your current password to set a new password.', 400));
    }
    if (isSelf) {
      const ok = await user.comparePassword(currentPassword);
      if (!ok) {
        return next(new AppError('Current password is incorrect.', 400));
      }
    }
    if (newPassword.length < 6) {
      return next(new AppError('New password must be at least 6 characters.', 400));
    }
    user.password = newPassword;
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    data: user.toJSON(),
  });
});

const updateUserRole = asyncHandler(async (req, res, next) => {
  const { role } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  if (String(user._id) === String(req.user._id) && role !== 'admin') {
    return next(new AppError('You cannot remove your own administrator role.', 400));
  }

  user.role = role;
  await user.save();

  res.status(200).json({
    success: true,
    message: `${user.name}'s role updated to ${role}.`,
    data: user.toJSON(),
  });
});

const updateUserStatus = asyncHandler(async (req, res, next) => {
  const { isActive } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) {
    return next(new AppError('User not found.', 404));
  }
  if (String(user._id) === String(req.user._id) && isActive === false) {
    return next(new AppError('You cannot deactivate your own account.', 400));
  }

  user.isActive = Boolean(isActive);
  await user.save();

  res.status(200).json({
    success: true,
    message: `${user.name} has been ${user.isActive ? 'activated' : 'deactivated'}.`,
    data: user.toJSON(),
  });
});

module.exports = { getUsers, getUserById, updateUser, updateUserRole, updateUserStatus };
