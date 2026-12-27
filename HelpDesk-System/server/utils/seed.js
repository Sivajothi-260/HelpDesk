require('dotenv').config();
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const Department = require('../models/Department');
const SystemConfig = require('../models/SystemConfig');
const Counter = require('../models/Counter');
const { connectDB, disconnectDB } = require('../config/db');

const daysAgo = (days, hoursOffset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(d.getHours() - hoursOffset);
  return d;
};

const seedData = async ({ reset = false } = {}) => {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !reset) {
    console.log('[Seed] Database already contains data. Skipping seed.');
    return;
  }

  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      Ticket.deleteMany({}),
      Comment.deleteMany({}),
      Notification.deleteMany({}),
      Department.deleteMany({}),
      SystemConfig.deleteMany({}),
      Counter.deleteMany({}),
    ]);
  }

  await Department.insertMany([
    { name: 'IT', description: 'Information Technology & Infrastructure' },
    { name: 'Engineering', description: 'Software Development, DevOps & QA' },
    { name: 'HR', description: 'Human Resources, Recruiting & People Ops' },
    { name: 'Finance', description: 'Accounting, Payroll & Corporate Billing' },
    { name: 'Facilities', description: 'Workplace Operations & Security' },
  ]);

  await SystemConfig.create({ key: 'default' });

  const users = await User.create([
    {
      name: 'Elena Vance',
      email: 'admin@helpdesk.local',
      password: 'Password123!',
      role: 'admin',
      department: 'IT',
      jobTitle: 'IT Operations Manager',
    },
    {
      name: 'Marcus Chen',
      email: 'tech@helpdesk.local',
      password: 'Password123!',
      role: 'technician',
      department: 'IT',
      jobTitle: 'Senior Systems Technician',
    },
    {
      name: 'Priya Nair',
      email: 'priya.tech@helpdesk.local',
      password: 'Password123!',
      role: 'technician',
      department: 'IT',
      jobTitle: 'Network Support Specialist',
    },
    {
      name: 'Daniel Brooks',
      email: 'david.tech@helpdesk.local',
      password: 'Password123!',
      role: 'technician',
      department: 'IT',
      jobTitle: 'Endpoint Support Engineer',
    },
    {
      name: 'Sophia Martinez',
      email: 'employee@helpdesk.local',
      password: 'Password123!',
      role: 'employee',
      department: 'Engineering',
      jobTitle: 'Senior Frontend Developer',
    },
    {
      name: 'Liam O\'Connor',
      email: 'liam.hr@helpdesk.local',
      password: 'Password123!',
      role: 'employee',
      department: 'HR',
      jobTitle: 'People Operations Specialist',
    },
    {
      name: 'Aisha Patel',
      email: 'aisha.fin@helpdesk.local',
      password: 'Password123!',
      role: 'employee',
      department: 'Finance',
      jobTitle: 'Financial Analyst',
    },
    {
      name: 'Noah Kim',
      email: 'noah.fac@helpdesk.local',
      password: 'Password123!',
      role: 'employee',
      department: 'Facilities',
      jobTitle: 'Workplace Coordinator',
    },
  ]);

  const [admin, marcus, priya, daniel, sophia, liam, aisha, noah] = users;

  const ticketSpecs = [
    {
      code: 'TCK-1001',
      title: 'VPN drops connection every 15 minutes on macOS',
      description:
        'Since upgrading to the latest macOS security patch, the corporate WireGuard VPN disconnects roughly every 15 minutes during video calls. Reconnecting manually works temporarily.',
      category: 'Network',
      department: 'Engineering',
      priority: 'High',
      status: 'In Progress',
      createdBy: sophia._id,
      assignedTechnician: priya._id,
      createdAt: daysAgo(1, 5),
      resolvedAt: null,
      logs: [
        { action: 'created', description: `Ticket TCK-1001 created by ${sophia.name} (High priority).`, actor: sophia._id, createdAt: daysAgo(1, 5) },
        { action: 'assigned', description: `${admin.name} assigned this ticket to ${priya.name}.`, actor: admin._id, createdAt: daysAgo(1, 4) },
      ],
    },
    {
      code: 'TCK-1002',
      title: 'Unable to access Q4 payroll spreadsheet on SharePoint',
      description:
        'Getting "Access Denied (403)" when opening the Q4 Payroll Reconciliation folder in SharePoint. I had access last Friday and need to finalize contractor payouts by EOD.',
      category: 'Account Access',
      department: 'Finance',
      priority: 'High',
      status: 'Open',
      createdBy: aisha._id,
      assignedTechnician: null,
      createdAt: daysAgo(0, 6),
      resolvedAt: null,
      logs: [
        { action: 'created', description: `Ticket TCK-1002 created by ${aisha.name} (High priority).`, actor: aisha._id, createdAt: daysAgo(0, 6) },
      ],
    },
    {
      code: 'TCK-1003',
      title: 'New hire laptop provisioning for January cohort',
      description:
        'We have 3 new HR coordinators joining next Monday. Please prepare MacBook Air units with Slack, Zoom, Okta, and Workday access configured.',
      category: 'Hardware',
      department: 'HR',
      priority: 'Medium',
      status: 'In Progress',
      createdBy: liam._id,
      assignedTechnician: marcus._id,
      createdAt: daysAgo(3, 2),
      resolvedAt: null,
      logs: [
        { action: 'created', description: `Ticket TCK-1003 created by ${liam.name} (Medium priority).`, actor: liam._id, createdAt: daysAgo(3, 2) },
        { action: 'claimed', description: `${marcus.name} claimed this ticket.`, actor: marcus._id, createdAt: daysAgo(2, 6) },
      ],
    },
    {
      code: 'TCK-1004',
      title: 'Conference Room B HDMI splitter flickering',
      description:
        'The table-top HDMI hub in Conference Room B intermittently loses video signal on both wall displays when presenting from Windows laptops.',
      category: 'Hardware',
      department: 'Facilities',
      priority: 'Low',
      status: 'Open',
      createdBy: noah._id,
      assignedTechnician: null,
      createdAt: daysAgo(2, 1),
      resolvedAt: null,
      logs: [
        { action: 'created', description: `Ticket TCK-1004 created by ${noah.name} (Low priority).`, actor: noah._id, createdAt: daysAgo(2, 1) },
      ],
    },
    {
      code: 'TCK-1005',
      title: 'Docker Desktop fails to start after Windows update',
      description:
        'After installing KB5041234 last night, Docker Desktop shows "WSL 2 installation is incomplete" and prevents local containers from spinning up.',
      category: 'Software',
      department: 'Engineering',
      priority: 'High',
      status: 'Resolved',
      createdBy: sophia._id,
      assignedTechnician: daniel._id,
      createdAt: daysAgo(6, 4),
      resolvedAt: daysAgo(5, 18),
      logs: [
        { action: 'created', description: `Ticket TCK-1005 created by ${sophia.name} (High priority).`, actor: sophia._id, createdAt: daysAgo(6, 4) },
        { action: 'claimed', description: `${daniel.name} claimed this ticket.`, actor: daniel._id, createdAt: daysAgo(6, 3) },
        { action: 'resolved', description: `${daniel.name} marked the ticket as Resolved. Note: "Updated WSL kernel package and restarted Hyper-V services."`, actor: daniel._id, createdAt: daysAgo(5, 18) },
      ],
    },
    {
      code: 'TCK-1006',
      title: 'Reset MFA authenticator for mobile device upgrade',
      description:
        'I upgraded to a new phone and lost access to my authenticator app tokens. Need an Okta MFA reset to sign back in.',
      category: 'Account Access',
      department: 'HR',
      priority: 'Medium',
      status: 'Resolved',
      createdBy: liam._id,
      assignedTechnician: marcus._id,
      createdAt: daysAgo(4, 7),
      resolvedAt: daysAgo(4, 3),
      logs: [
        { action: 'created', description: `Ticket TCK-1006 created by ${liam.name} (Medium priority).`, actor: liam._id, createdAt: daysAgo(4, 7) },
        { action: 'assigned', description: `${admin.name} assigned this ticket to ${marcus.name}.`, actor: admin._id, createdAt: daysAgo(4, 6) },
        { action: 'resolved', description: `${marcus.name} marked the ticket as Resolved.`, actor: marcus._id, createdAt: daysAgo(4, 3) },
      ],
    },
    {
      code: 'TCK-1007',
      title: 'Excel crashes when exporting large pivot tables',
      description:
        'Microsoft Excel hangs and closes whenever I export the annual expense workbook with more than 12 pivot charts attached.',
      category: 'Software',
      department: 'Finance',
      priority: 'Medium',
      status: 'In Progress',
      createdBy: aisha._id,
      assignedTechnician: marcus._id,
      createdAt: daysAgo(1, 10),
      resolvedAt: null,
      logs: [
        { action: 'created', description: `Ticket TCK-1007 created by ${aisha.name} (Medium priority).`, actor: aisha._id, createdAt: daysAgo(1, 10) },
        { action: 'claimed', description: `${marcus.name} claimed this ticket.`, actor: marcus._id, createdAt: daysAgo(1, 8) },
      ],
    },
    {
      code: 'TCK-1008',
      title: 'Guest Wi-Fi captive portal timing out in lobby',
      description:
        'Visitors checking in at reception report the HelpDesk-Guest Wi-Fi splash screen times out before accepting terms.',
      category: 'Network',
      department: 'Facilities',
      priority: 'Medium',
      status: 'Resolved',
      createdBy: noah._id,
      assignedTechnician: priya._id,
      createdAt: daysAgo(12, 3),
      resolvedAt: daysAgo(11, 20),
      logs: [
        { action: 'created', description: `Ticket TCK-1008 created by ${noah.name} (Medium priority).`, actor: noah._id, createdAt: daysAgo(12, 3) },
        { action: 'assigned', description: `${admin.name} assigned this ticket to ${priya.name}.`, actor: admin._id, createdAt: daysAgo(12, 2) },
        { action: 'resolved', description: `${priya.name} marked the ticket as Resolved.`, actor: priya._id, createdAt: daysAgo(11, 20) },
      ],
    },
    {
      code: 'TCK-1009',
      title: 'Request IntelliJ IDEA Ultimate license renewal',
      description:
        'My JetBrains license expires in 5 days. Please assign a renewed seat from the engineering volume pool.',
      category: 'Software',
      department: 'Engineering',
      priority: 'Low',
      status: 'Open',
      createdBy: sophia._id,
      assignedTechnician: null,
      createdAt: daysAgo(0, 3),
      resolvedAt: null,
      logs: [
        { action: 'created', description: `Ticket TCK-1009 created by ${sophia.name} (Low priority).`, actor: sophia._id, createdAt: daysAgo(0, 3) },
      ],
    },
    {
      code: 'TCK-1010',
      title: 'Badge printer on 3rd floor out of ribbon',
      description:
        'The Zebra ID badge printer near HR reception is flashing amber and printing blank cards.',
      category: 'Other',
      department: 'HR',
      priority: 'Low',
      status: 'Resolved',
      createdBy: liam._id,
      assignedTechnician: daniel._id,
      createdAt: daysAgo(18, 4),
      resolvedAt: daysAgo(17, 22),
      logs: [
        { action: 'created', description: `Ticket TCK-1010 created by ${liam.name} (Low priority).`, actor: liam._id, createdAt: daysAgo(18, 4) },
        { action: 'assigned', description: `${admin.name} assigned this ticket to ${daniel.name}.`, actor: admin._id, createdAt: daysAgo(18, 2) },
        { action: 'resolved', description: `${daniel.name} marked the ticket as Resolved.`, actor: daniel._id, createdAt: daysAgo(17, 22) },
      ],
    },
    {
      code: 'TCK-1011',
      title: 'Two-monitor dock fails to charge laptop USB-C',
      description:
        'Desk 4B Dell Thunderbolt dock outputs video cleanly but stopped supplying power delivery to laptops today.',
      category: 'Hardware',
      department: 'IT',
      priority: 'Medium',
      status: 'Resolved',
      createdBy: marcus._id,
      assignedTechnician: daniel._id,
      createdAt: daysAgo(25, 4),
      resolvedAt: daysAgo(24, 15),
      logs: [
        { action: 'created', description: `Ticket TCK-1011 created by ${marcus.name} (Medium priority).`, actor: marcus._id, createdAt: daysAgo(25, 4) },
        { action: 'resolved', description: `${daniel.name} marked the ticket as Resolved.`, actor: daniel._id, createdAt: daysAgo(24, 15) },
      ],
    },
    {
      code: 'TCK-1012',
      title: 'Slow DNS resolution in East Wing meeting rooms',
      description:
        'Pages take 8–10 seconds to resolve DNS in rooms E201–E205. Wired Ethernet works fine.',
      category: 'Network',
      department: 'IT',
      priority: 'High',
      status: 'Resolved',
      createdBy: priya._id,
      assignedTechnician: priya._id,
      createdAt: daysAgo(3, 8),
      resolvedAt: daysAgo(2, 19),
      logs: [
        { action: 'created', description: `Ticket TCK-1012 created by ${priya.name} (High priority).`, actor: priya._id, createdAt: daysAgo(3, 8) },
        { action: 'resolved', description: `${priya.name} marked the ticket as Resolved.`, actor: priya._id, createdAt: daysAgo(2, 19) },
      ],
    },
  ];

  const createdTickets = [];
  for (const spec of ticketSpecs) {
    const t = await Ticket.create({
      ticketCode: spec.code,
      title: spec.title,
      description: spec.description,
      category: spec.category,
      department: spec.department,
      priority: spec.priority,
      status: spec.status,
      createdBy: spec.createdBy,
      assignedTechnician: spec.assignedTechnician,
      activityLog: spec.logs,
      resolvedAt: spec.resolvedAt,
      createdAt: spec.createdAt,
      updatedAt: spec.resolvedAt || spec.createdAt,
    });
    createdTickets.push(t);
  }

  await Counter.findByIdAndUpdate(
    { _id: 'ticketCode' },
    { $set: { seq: 1012 } },
    { upsert: true }
  );

  const [t1, t2, t3, , t5] = createdTickets;
  await Comment.insertMany([
    {
      ticketId: t1._id,
      author: priya._id,
      message: 'Thanks for reporting this, Sophia. Could you confirm which WireGuard client version you are running?',
      type: 'public',
      createdAt: daysAgo(1, 3),
    },
    {
      ticketId: t1._id,
      author: sophia._id,
      message: 'I am on v1.0.16 (27). Happy to jump on a quick screen share if helpful.',
      type: 'public',
      createdAt: daysAgo(1, 2),
    },
    {
      ticketId: t1._id,
      author: priya._id,
      message: 'Checking gateway keepalive timers on WG-US-EAST-2. Two other macOS 15 users reported similar idle drops.',
      type: 'internal',
      createdAt: daysAgo(1, 1),
    },
    {
      ticketId: t3._id,
      author: marcus._id,
      message: 'Two of the three MacBooks are imaged and waiting on Okta group sync. Will deliver all three by Friday.',
      type: 'public',
      createdAt: daysAgo(2, 1),
    },
    {
      ticketId: t5._id,
      author: daniel._id,
      message: 'Updated the WSL2 kernel manually via `wsl --update` and verified Docker Engine starts cleanly.',
      type: 'public',
      createdAt: daysAgo(5, 19),
    },
  ]);

  await Notification.insertMany([
    {
      recipient: admin._id,
      ticketId: t2._id,
      message: `New high-priority ticket TCK-1002: "${t2.title}" needs assignment.`,
      type: 'ticket_created',
      isRead: false,
      createdAt: daysAgo(0, 6),
    },
    {
      recipient: admin._id,
      ticketId: createdTickets[8]._id,
      message: `New ticket TCK-1009 raised by ${sophia.name}.`,
      type: 'ticket_created',
      isRead: false,
      createdAt: daysAgo(0, 3),
    },
    {
      recipient: sophia._id,
      ticketId: t1._id,
      message: `${priya.name} replied on TCK-1001.`,
      type: 'comment_added',
      isRead: false,
      createdAt: daysAgo(1, 3),
    },
    {
      recipient: sophia._id,
      ticketId: t5._id,
      message: `TCK-1005 status updated to Resolved by ${daniel.name}.`,
      type: 'ticket_resolved',
      isRead: true,
      createdAt: daysAgo(5, 18),
    },
    {
      recipient: marcus._id,
      ticketId: t2._id,
      message: `New high-priority ticket TCK-1002 is unassigned in queue.`,
      type: 'ticket_created',
      isRead: false,
      createdAt: daysAgo(0, 6),
    },
    {
      recipient: priya._id,
      ticketId: t1._id,
      message: `You were assigned to ticket TCK-1001: "${t1.title}".`,
      type: 'ticket_assigned',
      isRead: true,
      createdAt: daysAgo(1, 4),
    },
  ]);

  console.log('[Seed] Sample HelpDesk data seeded successfully.');
  console.log('[Seed] Demo Accounts (Password: Password123!):');
  console.log('       Admin:      admin@helpdesk.local');
  console.log('       Technician: tech@helpdesk.local');
  console.log('       Employee:   employee@helpdesk.local');
};

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await seedData({ reset: process.argv.includes('--reset') });
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('[Seed Error]', err);
      process.exit(1);
    }
  })();
}

module.exports = seedData;
