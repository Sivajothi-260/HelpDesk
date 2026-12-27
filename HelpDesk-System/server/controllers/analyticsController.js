const Ticket = require('../models/Ticket');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

const buildDayLabels = (days = 7) => {
  const list = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const shortLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
    list.push({ date: d, key, label, shortLabel });
  }
  return list;
};

const getScopeMatch = (user) => {
  if (user.role === 'admin') return {};
  if (user.role === 'employee') return { createdBy: user._id };
  return {
    $or: [
      { assignedTechnician: user._id },
      { assignedTechnician: null },
      { createdBy: user._id },
    ],
  };
};

const getOverview = asyncHandler(async (req, res) => {
  const match = getScopeMatch(req.user);

  const [
    total,
    open,
    inProgress,
    resolved,
    cancelled,
    highPriority,
    unassigned,
    priorityAgg,
    departmentAgg,
    recentTickets,
    myAssignedTickets,
    resolvedTickets,
  ] = await Promise.all([
    Ticket.countDocuments(match),
    Ticket.countDocuments({ ...match, status: 'Open' }),
    Ticket.countDocuments({ ...match, status: 'In Progress' }),
    Ticket.countDocuments({ ...match, status: 'Resolved' }),
    Ticket.countDocuments({ ...match, status: 'Cancelled' }),
    Ticket.countDocuments({ ...match, priority: 'High', status: { $ne: 'Cancelled' } }),
    Ticket.countDocuments({ ...match, assignedTechnician: null, status: { $in: ['Open', 'In Progress'] } }),
    Ticket.aggregate([
      { $match: { ...match, status: { $ne: 'Cancelled' } } },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Ticket.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$department',
          total: { $sum: 1 },
          open: { $sum: { $cond: [{ $eq: ['$status', 'Open'] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
        },
      },
      { $sort: { total: -1 } },
    ]),
    Ticket.find(match)
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('createdBy', 'name email department')
      .populate('assignedTechnician', 'name email'),
    Ticket.find({ assignedTechnician: req.user._id, status: { $in: ['Open', 'In Progress'] } })
      .sort({ updatedAt: -1 })
      .limit(5)
      .populate('createdBy', 'name email department'),
    Ticket.find({ ...match, status: 'Resolved', resolvedAt: { $ne: null } }).select('createdAt resolvedAt'),
  ]);

  let avgResolutionHours = 0;
  if (resolvedTickets.length > 0) {
    const totalMs = resolvedTickets.reduce((acc, t) => {
      const diff = new Date(t.resolvedAt).getTime() - new Date(t.createdAt).getTime();
      return acc + Math.max(0, diff);
    }, 0);
    avgResolutionHours = Number((totalMs / resolvedTickets.length / (1000 * 60 * 60)).toFixed(1));
  }

  const days = buildDayLabels(7);
  const startDate = days[0].date;

  const [createdPerDay, resolvedPerDay] = await Promise.all([
    Ticket.aggregate([
      { $match: { ...match, createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
    Ticket.aggregate([
      { $match: { ...match, resolvedAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const createdMap = new Map(createdPerDay.map((d) => [d._id, d.count]));
  const resolvedMap = new Map(resolvedPerDay.map((d) => [d._id, d.count]));

  const weeklyActivity = days.map((d) => ({
    date: d.key,
    day: d.shortLabel,
    label: d.label,
    created: createdMap.get(d.key) || 0,
    resolved: resolvedMap.get(d.key) || 0,
  }));

  const priorityCountMap = new Map(priorityAgg.map((p) => [p._id, p.count]));
  const priorityDistribution = ['High', 'Medium', 'Low'].map((name) => ({
    name,
    value: priorityCountMap.get(name) || 0,
  }));

  const departmentStats = departmentAgg.map((d) => ({
    department: d._id || 'Unassigned',
    total: d.total,
    open: d.open,
    inProgress: d.inProgress,
    resolved: d.resolved,
  }));

  res.status(200).json({
    success: true,
    data: {
      stats: {
        total,
        open,
        inProgress,
        resolved,
        cancelled,
        highPriority,
        unassigned,
        avgResolutionHours,
      },
      weeklyActivity,
      priorityDistribution,
      departmentStats,
      recentTickets,
      myAssignedTickets,
    },
  });
});

const getTicketAnalytics = asyncHandler(async (req, res) => {
  const weeks = 8;
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - weeks * 7 + 1);

  const [ticketsInWindow, statusAgg, categoryAgg, priorityAgg, resolvedAll] = await Promise.all([
    Ticket.find({
      $or: [{ createdAt: { $gte: start } }, { resolvedAt: { $gte: start } }],
    }).select('createdAt resolvedAt status'),
    Ticket.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Ticket.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Ticket.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }]),
    Ticket.find({ status: 'Resolved', resolvedAt: { $ne: null } }).select('createdAt resolvedAt'),
  ]);

  const weeklyTrend = [];
  for (let i = 0; i < weeks; i++) {
    const wStart = new Date(start);
    wStart.setDate(start.getDate() + i * 7);
    const wEnd = new Date(wStart);
    wEnd.setDate(wStart.getDate() + 7);

    const created = ticketsInWindow.filter(
      (t) => t.createdAt >= wStart && t.createdAt < wEnd
    ).length;
    const resolved = ticketsInWindow.filter(
      (t) => t.resolvedAt && t.resolvedAt >= wStart && t.resolvedAt < wEnd
    ).length;

    weeklyTrend.push({
      week: `W${i + 1} (${wStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`,
      shortWeek: wStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      created,
      resolved,
    });
  }

  let avgResolutionHours = 0;
  if (resolvedAll.length > 0) {
    const sumMs = resolvedAll.reduce(
      (acc, t) => acc + Math.max(0, new Date(t.resolvedAt) - new Date(t.createdAt)),
      0
    );
    avgResolutionHours = Number((sumMs / resolvedAll.length / (1000 * 60 * 60)).toFixed(1));
  }

  const statusMap = new Map(statusAgg.map((s) => [s._id, s.count]));
  const priorityMap = new Map(priorityAgg.map((p) => [p._id, p.count]));

  res.status(200).json({
    success: true,
    data: {
      weeklyTrend,
      openVsResolved: [
        { name: 'Open', value: statusMap.get('Open') || 0 },
        { name: 'In Progress', value: statusMap.get('In Progress') || 0 },
        { name: 'Resolved', value: statusMap.get('Resolved') || 0 },
        { name: 'Cancelled', value: statusMap.get('Cancelled') || 0 },
      ],
      priorityDistribution: ['High', 'Medium', 'Low'].map((name) => ({
        name,
        value: priorityMap.get(name) || 0,
      })),
      categoryDistribution: categoryAgg.map((c) => ({
        category: c._id,
        count: c.count,
      })),
      avgResolutionHours,
      totalResolved: resolvedAll.length,
    },
  });
});

const getDepartmentAnalytics = asyncHandler(async (req, res) => {
  const data = await Ticket.aggregate([
    {
      $group: {
        _id: '$department',
        total: { $sum: 1 },
        open: { $sum: { $cond: [{ $eq: ['$status', 'Open'] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
        resolved: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
        highPriority: { $sum: { $cond: [{ $eq: ['$priority', 'High'] }, 1, 0] } },
      },
    },
    { $sort: { total: -1 } },
  ]);

  res.status(200).json({
    success: true,
    data: data.map((d) => ({
      department: d._id || 'Unassigned',
      total: d.total,
      open: d.open,
      inProgress: d.inProgress,
      resolved: d.resolved,
      highPriority: d.highPriority,
    })),
  });
});

const getTechnicianAnalytics = asyncHandler(async (req, res) => {
  const technicians = await User.find({ role: { $in: ['technician', 'admin'] } }).select(
    'name email role department isActive profileImage'
  );

  const tickets = await Ticket.find({ assignedTechnician: { $ne: null } }).select(
    'assignedTechnician status createdAt resolvedAt'
  );

  const data = technicians.map((tech) => {
    const techTickets = tickets.filter(
      (t) => String(t.assignedTechnician) === String(tech._id)
    );
    const open = techTickets.filter((t) => t.status === 'Open').length;
    const inProgress = techTickets.filter((t) => t.status === 'In Progress').length;
    const resolvedList = techTickets.filter((t) => t.status === 'Resolved');
    const resolved = resolvedList.length;

    let avgResolutionHours = 0;
    const timed = resolvedList.filter((t) => t.resolvedAt);
    if (timed.length > 0) {
      const ms = timed.reduce(
        (acc, t) => acc + Math.max(0, new Date(t.resolvedAt) - new Date(t.createdAt)),
        0
      );
      avgResolutionHours = Number((ms / timed.length / (1000 * 60 * 60)).toFixed(1));
    }

    return {
      _id: tech._id,
      name: tech.name,
      email: tech.email,
      role: tech.role,
      department: tech.department,
      isActive: tech.isActive,
      open,
      inProgress,
      resolved,
      active: open + inProgress,
      total: techTickets.length,
      avgResolutionHours,
    };
  });

  data.sort((a, b) => b.total - a.total);

  res.status(200).json({
    success: true,
    data,
  });
});

module.exports = {
  getOverview,
  getTicketAnalytics,
  getDepartmentAnalytics,
  getTechnicianAnalytics,
};
