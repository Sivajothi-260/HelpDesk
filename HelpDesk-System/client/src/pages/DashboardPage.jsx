import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ticket,
  FolderOpen,
  Clock,
  CheckCircle2,
  AlertTriangle,
  UserX,
  Plus,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatCard from '../components/StatCard';
import { StatusBadge, PriorityBadge } from '../components/Badge';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import { formatDate } from '../utils/formatters';
import styles from './DashboardPage.module.css';

const PRIORITY_COLORS = {
  High: '#EF4444',
  Medium: '#F59E0B',
  Low: '#10B981',
};

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadOverview = async () => {
      try {
        setLoading(true);
        const res = await api.get('/analytics/overview');
        if (active) setData(res.data.data);
      } catch (err) {
        if (active) toast.error(getErrorMessage(err, 'Failed to load dashboard overview.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadOverview();
    return () => {
      active = false;
    };
  }, [toast]);

  if (loading) return <Spinner label="Loading dashboard..." />;
  if (!data) {
    return (
      <EmptyState
        title="Unable to load dashboard"
        description="Please refresh the page or check your server connection."
      />
    );
  }

  const { stats, weeklyActivity, priorityDistribution, departmentStats, recentTickets, myAssignedTickets } = data;
  const maxDeptTotal = Math.max(1, ...departmentStats.map((d) => d.total));
  const hasPriorityData = priorityDistribution.some((p) => p.value > 0);

  return (
    <div className="page-enter">
      <div className={styles.header}>
        <div>
          <h1>Welcome back, {user?.name?.split(' ')[0]}</h1>
          <p>
            {user?.role === 'admin'
              ? 'System-wide IT support metrics and live ticket activity.'
              : user?.role === 'technician'
                ? 'Your assigned queue, unassigned tickets, and resolution metrics.'
                : 'Track the status of your IT support requests in real time.'}
          </p>
        </div>
        <Link to="/tickets/new" className="btn btn-primary">
          <Plus size={17} />
          Quick Create Ticket
        </Link>
      </div>

      <div className={styles.statsGrid}>
        <StatCard
          label="Total Tickets"
          value={stats.total}
          icon={Ticket}
          tone="blue"
          subtext={stats.avgResolutionHours ? `Avg resolve: ${stats.avgResolutionHours}h` : 'All tracked tickets'}
          onClick={() => navigate('/tickets')}
        />
        <StatCard
          label="Open Tickets"
          value={stats.open}
          icon={FolderOpen}
          tone="blue"
          subtext="Awaiting resolution"
          onClick={() => navigate('/tickets?status=Open')}
        />
        <StatCard
          label="In Progress"
          value={stats.inProgress}
          icon={Clock}
          tone="amber"
          subtext="Currently being worked"
          onClick={() => navigate('/tickets?status=In%20Progress')}
        />
        <StatCard
          label="Resolved"
          value={stats.resolved}
          icon={CheckCircle2}
          tone="green"
          subtext="Completed issues"
          onClick={() => navigate('/tickets?status=Resolved')}
        />
        <StatCard
          label="High Priority"
          value={stats.highPriority}
          icon={AlertTriangle}
          tone="red"
          subtext="Urgent attention"
          onClick={() => navigate('/tickets?priority=High')}
        />
        <StatCard
          label="Unassigned"
          value={stats.unassigned}
          icon={UserX}
          tone="purple"
          subtext="Needs technician"
          onClick={() => navigate('/tickets?assignedTechnician=unassigned')}
        />
      </div>

      <div className={styles.chartsRow}>
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h3>Weekly Ticket Activity</h3>
              <span>Tickets created vs resolved over the last 7 days</span>
            </div>
          </div>
          <div className={styles.panelBody}>
            <div className={styles.chartWrap}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyActivity} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="createdGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="resolvedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                      fontSize: 12.5,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12.5, paddingTop: 8 }} />
                  <Area
                    type="monotone"
                    dataKey="created"
                    name="Created"
                    stroke="#2563EB"
                    strokeWidth={2.4}
                    fill="url(#createdGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="#10B981"
                    strokeWidth={2.4}
                    fill="url(#resolvedGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h3>Priority Distribution</h3>
              <span>Active &amp; resolved tickets by urgency</span>
            </div>
          </div>
          <div className={styles.panelBody}>
            {hasPriorityData ? (
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={priorityDistribution}
                      cx="50%"
                      cy="46%"
                      innerRadius={58}
                      outerRadius={88}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {priorityDistribution.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={PRIORITY_COLORS[entry.name] || '#2563EB'}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: 10,
                        border: '1px solid #E2E8F0',
                        fontSize: 12.5,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12.5 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState
                title="No ticket data yet"
                description="Priority breakdown will appear once tickets are created."
              />
            )}
          </div>
        </div>
      </div>

      <div className={styles.lowerRow}>
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h3>Recent Tickets</h3>
              <span>Latest activity in your queue</span>
            </div>
            <Link to="/tickets" className={styles.viewAllLink}>View all →</Link>
          </div>
          {recentTickets.length === 0 ? (
            <EmptyState
              title="No tickets yet"
              description="Submit your first IT support ticket to get started."
              action={
                <Link to="/tickets/new" className="btn btn-primary btn-sm">
                  Create Ticket
                </Link>
              }
            />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Department</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTickets.map((t) => (
                    <tr key={t._id} onClick={() => navigate(`/tickets/${t._id}`)}>
                      <td className={styles.ticketCode}>{t.ticketCode}</td>
                      <td className={styles.ticketTitleCell}>{t.title}</td>
                      <td>{t.department}</td>
                      <td><PriorityBadge priority={t.priority} /></td>
                      <td><StatusBadge status={t.status} /></td>
                      <td style={{ color: '#64748B', whiteSpace: 'nowrap' }}>{formatDate(t.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h3>{user?.role === 'employee' ? 'Tickets by Department' : 'My Assigned Tickets'}</h3>
              <span>
                {user?.role === 'employee'
                  ? 'Breakdown of your submitted issues'
                  : `${myAssignedTickets.length} active ticket(s) assigned to you`}
              </span>
            </div>
          </div>
          <div className={styles.panelBody}>
            {user?.role === 'employee' ? (
              departmentStats.length === 0 ? (
                <EmptyState title="No department data" description="Create a ticket to see statistics." />
              ) : (
                <div className={styles.deptList}>
                  {departmentStats.map((d) => (
                    <div key={d.department} className={styles.deptRow}>
                      <div className={styles.deptTop}>
                        <span className={styles.deptName}>{d.department}</span>
                        <span className={styles.deptCount}>
                          {d.total} total ({d.resolved} resolved)
                        </span>
                      </div>
                      <div className={styles.barTrack}>
                        <div
                          className={styles.barFill}
                          style={{ width: `${Math.round((d.total / maxDeptTotal) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : myAssignedTickets.length === 0 ? (
              <EmptyState
                title="No active assignments"
                description="Claim an unassigned ticket from the queue to start working on it."
                action={
                  <Link to="/tickets?assignedTechnician=unassigned" className="btn btn-secondary btn-sm">
                    Browse Unassigned
                  </Link>
                }
              />
            ) : (
              <div className={styles.assignedList}>
                {myAssignedTickets.map((t) => (
                  <div
                    key={t._id}
                    className={styles.assignedItem}
                    onClick={() => navigate(`/tickets/${t._id}`)}
                  >
                    <div className={styles.assignedTop}>
                      <span className={styles.ticketCode}>{t.ticketCode}</span>
                      <PriorityBadge priority={t.priority} />
                    </div>
                    <div className={styles.assignedTitle}>{t.title}</div>
                    <div className={styles.assignedMeta}>
                      {t.department} • {t.status} • By {t.createdBy?.name || 'User'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {user?.role !== 'employee' && departmentStats.length > 0 && (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h3>Department-wise Ticket Statistics</h3>
              <span>Live ticket distribution across organization departments</span>
            </div>
          </div>
          <div className={styles.panelBody}>
            <div className={styles.deptList}>
              {departmentStats.map((d) => (
                <div key={d.department} className={styles.deptRow}>
                  <div className={styles.deptTop}>
                    <span className={styles.deptName}>{d.department}</span>
                    <span className={styles.deptCount}>
                      {d.total} total • {d.open} open • {d.inProgress} in progress • {d.resolved} resolved
                    </span>
                  </div>
                  <div className={styles.barTrack}>
                    <div
                      className={styles.barFill}
                      style={{ width: `${Math.round((d.total / maxDeptTotal) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
