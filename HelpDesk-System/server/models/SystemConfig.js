const mongoose = require('mongoose');

const systemConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'default',
    },
    categories: {
      type: [String],
      default: ['Hardware', 'Software', 'Network', 'Account Access', 'Other'],
    },
    priorities: {
      type: [
        {
          name: { type: String, required: true },
          color: { type: String, default: '#2563EB' },
          slaHours: { type: Number, default: 24 },
          description: { type: String, default: '' },
        },
      ],
      default: [
        { name: 'Low', color: '#10B981', slaHours: 72, description: 'Minor inconvenience with workaround available' },
        { name: 'Medium', color: '#F59E0B', slaHours: 24, description: 'Standard issue affecting productivity' },
        { name: 'High', color: '#EF4444', slaHours: 4, description: 'Critical issue blocking work or multiple users' },
      ],
    },
    statuses: {
      type: [
        {
          name: { type: String, required: true },
          color: { type: String, default: '#2563EB' },
          description: { type: String, default: '' },
        },
      ],
      default: [
        { name: 'Open', color: '#2563EB', description: 'Ticket submitted and awaiting triage or action' },
        { name: 'In Progress', color: '#F59E0B', description: 'Technician is actively working on this ticket' },
        { name: 'Resolved', color: '#10B981', description: 'Issue has been resolved and verified' },
        { name: 'Cancelled', color: '#64748B', description: 'Ticket was cancelled by the requester or admin' },
      ],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SystemConfig', systemConfigSchema);
