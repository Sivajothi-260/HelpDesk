const Department = require('../models/Department');
const SystemConfig = require('../models/SystemConfig');
const Ticket = require('../models/Ticket');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const DEFAULT_DEPARTMENTS = [
  { name: 'IT', description: 'Information Technology & Infrastructure' },
  { name: 'Engineering', description: 'Product Development & QA' },
  { name: 'HR', description: 'Human Resources & People Ops' },
  { name: 'Finance', description: 'Accounting, Payroll & Billing' },
  { name: 'Facilities', description: 'Office Operations & Maintenance' },
];

const ensureDefaultConfig = async () => {
  let config = await SystemConfig.findOne({ key: 'default' });
  if (!config) {
    config = await SystemConfig.create({ key: 'default' });
  }
  return config;
};

const getDepartments = asyncHandler(async (req, res) => {
  const count = await Department.countDocuments();
  if (count === 0) {
    await Department.insertMany(DEFAULT_DEPARTMENTS);
  }
  const departments = await Department.find().sort({ name: 1 });
  res.status(200).json({ success: true, data: departments });
});

const createDepartment = asyncHandler(async (req, res, next) => {
  const { name, description } = req.body;
  const exists = await Department.findOne({ name: new RegExp(`^${name.trim()}$`, 'i') });
  if (exists) {
    return next(new AppError('Department already exists.', 409));
  }
  const dept = await Department.create({ name: name.trim(), description: description || '' });
  res.status(201).json({ success: true, message: 'Department created.', data: dept });
});

const updateDepartment = asyncHandler(async (req, res, next) => {
  const dept = await Department.findById(req.params.id);
  if (!dept) return next(new AppError('Department not found.', 404));

  const { name, description, isActive } = req.body;
  if (name !== undefined) dept.name = name.trim();
  if (description !== undefined) dept.description = description.trim();
  if (isActive !== undefined) dept.isActive = Boolean(isActive);
  await dept.save();

  res.status(200).json({ success: true, message: 'Department updated.', data: dept });
});

const deleteDepartment = asyncHandler(async (req, res, next) => {
  const dept = await Department.findById(req.params.id);
  if (!dept) return next(new AppError('Department not found.', 404));
  await Department.deleteOne({ _id: dept._id });
  res.status(200).json({ success: true, message: `Department "${dept.name}" deleted.` });
});

const getSystemConfig = asyncHandler(async (req, res) => {
  const config = await ensureDefaultConfig();
  res.status(200).json({ success: true, data: config });
});

const updateSystemConfig = asyncHandler(async (req, res) => {
  const config = await ensureDefaultConfig();
  const { priorities, statuses, categories } = req.body;

  if (Array.isArray(priorities)) config.priorities = priorities;
  if (Array.isArray(statuses)) config.statuses = statuses;
  if (Array.isArray(categories)) config.categories = categories;
  await config.save();

  res.status(200).json({ success: true, message: 'System configuration updated.', data: config });
});

const getActivityLogs = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(10, parseInt(req.query.limit, 10) || 40));
  const action = req.query.action;

  const pipeline = [
    { $unwind: '$activityLog' },
    ...(action && action !== 'all' ? [{ $match: { 'activityLog.action': action } }] : []),
    { $sort: { 'activityLog.createdAt': -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'users',
        localField: 'activityLog.actor',
        foreignField: '_id',
        as: 'actorDoc',
      },
    },
    { $unwind: { path: '$actorDoc', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: '$activityLog._id',
        ticketId: '$_id',
        ticketCode: '$ticketCode',
        ticketTitle: '$title',
        action: '$activityLog.action',
        description: '$activityLog.description',
        createdAt: '$activityLog.createdAt',
        actor: {
          _id: '$actorDoc._id',
          name: '$actorDoc.name',
          email: '$actorDoc.email',
          role: '$actorDoc.role',
        },
      },
    },
  ];

  const logs = await Ticket.aggregate(pipeline);
  res.status(200).json({ success: true, data: logs });
});

module.exports = {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getSystemConfig,
  updateSystemConfig,
  getActivityLogs,
};
