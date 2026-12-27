const Notification = require('../models/Notification');
const User = require('../models/User');

const PREF_MAP = {
  ticket_created: 'ticketCreated',
  ticket_assigned: 'ticketAssigned',
  status_changed: 'statusChanged',
  comment_added: 'comments',
  ticket_resolved: 'ticketResolved',
  ticket_reopened: 'ticketReopened',
};

const createNotification = async ({ recipientId, ticketId = null, message, type = 'system' }) => {
  if (!recipientId) return null;
  const user = await User.findById(recipientId).select('notificationPreferences isActive');
  if (!user || !user.isActive) return null;

  const prefKey = PREF_MAP[type];
  if (prefKey && user.notificationPreferences && user.notificationPreferences[prefKey] === false) {
    return null;
  }

  return Notification.create({
    recipient: recipientId,
    ticketId,
    message,
    type,
  });
};

const notifyMany = async ({ recipientIds, ticketId = null, message, type = 'system', excludeUserId = null }) => {
  const uniqueIds = [...new Set(recipientIds.map((id) => String(id)))].filter(
    (id) => id && (!excludeUserId || id !== String(excludeUserId))
  );

  if (uniqueIds.length === 0) return [];
  const results = await Promise.all(
    uniqueIds.map((recipientId) => createNotification({ recipientId, ticketId, message, type }))
  );
  return results.filter(Boolean);
};

const notifyAdminsAndTechs = async ({ ticketId, message, type, excludeUserId = null }) => {
  const staff = await User.find({
    role: { $in: ['admin', 'technician'] },
    isActive: true,
  }).select('_id');

  return notifyMany({
    recipientIds: staff.map((u) => u._id),
    ticketId,
    message,
    type,
    excludeUserId,
  });
};

module.exports = {
  createNotification,
  notifyMany,
  notifyAdminsAndTechs,
};
