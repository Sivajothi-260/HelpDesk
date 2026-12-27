import { useEffect, useState } from 'react';
import { Clock, CheckCircle2, FolderOpen, Users } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import StatCard from '../components/StatCard';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import styles from './AnalyticsPage.module.css';

const STATUS_COLORS = ['#2563EB', '#F59E0B', '#10B981', '#94A3B8'];
const PRIORITY_COLORS = ['#EF4444', '#F59E0B', '#10B981'];

export default function AnalyticsPage() {
  const toast = useToast();
  const [ticketStats, setTicketStats] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      try {
        setLoading(true);
        const [tRes, dRes, techRes] = await Promise.all([
          api.get('/analytics/tickets'),
          api.get('/analytics/departments'),
          api.get('/analytics/technicians'),
        ]);
        if (!active) return;
        setTicketStats(tRes.data.data);
        setDepartments(dRes.data.data || []);
        setTechnicians(techRes.data.data || []);
      } catch (err) {
        if (active) toast.error(getErrorMessage(err, 'Failed to load analytics data.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadAll();
    return () => {
      active = false;
    };
  }, [toast]);

  if (loading) return <Spinner label="Loading analytics..." />;
  if (!ticketStats) {
    return <EmptyState title="Analytics unavailable" description="Please refresh to try again." />;
  }

  const openCount = ticketStats.openVsResolved.find((s) => s.name === 'Open')?.value || 0;
  const inProgressCount = ticketStats.openVsResolved.find((s) => s.name === 'In Progress')?.value || 0;

  return (
    <div className="page-enter">
      <div className={styles.header}>
        <h1>IT Support Analytics</h1>
        <p>Overview of tickets, departments, and technician workload.</p>
      </div>

      <div className={styles.kpiGrid}>
        <StatCard
          label="Avg Resolution Time"
          value={`${ticketStats.avgResolutionHours}h`}
          icon={Clock}
          tone="blue"
          subtext="Across all resolved tickets"
        />
        <StatCard
          label="Total Resolved"
          value={ticketStats.totalResolved}
          icon={CheckCircle2}
          tone="green"
          subtext="Completed support requests"
        />
        <StatCard
          label="Active Backlog"
          value={openCount + inProgressCount}
          icon={FolderOpen}
          tone="amber"
          subtext={`${openCount} open • ${inProgressCount} in progress`}
        />
        <StatCard
          label="Support Staff"
          value={technicians.length}
          icon={Users}
          tone="purple"
          subtext="Admins & IT technicians"
        />
      </div>

      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <h3>Weekly Tickets Created vs Resolved</h3>
          <span>8-week rolling support volume trend</span>
        </div>
        <div className={styles.panelBody}>
          <div className={styles.chartWrap}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={ticketStats.weeklyTrend} margin={{ top: 10, right: 20, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="shortWeek" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12.5 }} />
                <Legend wrapperStyle={{ fontSize: 12.5 }} />
                <Line
                  type="monotone"
                  dataKey="created"
                  name="Created"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#2563EB' }}
                />
                <Line
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#10B981' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className={styles.grid2}>
        <div className={styles.panel} style={{ marginBottom: 0 }}>
          <div className={styles.panelHeader}>
            <h3>Open vs Resolved Distribution</h3>
            <span>Breakdown by current ticket lifecycle status</span>
          </div>
          <div className={styles.panelBody}>
            <div className={styles.chartWrap}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={ticketStats.openVsResolved.filter((i) => i.value > 0)}
                    cx="50%"
                    cy="46%"
                    innerRadius={58}
                    outerRadius={92}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {ticketStats.openVsResolved
                      .filter((i) => i.value > 0)
                      .map((entry, idx) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                      ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0' }} />
                  <Legend wrapperStyle={{ fontSize: 12.5 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className={styles.panel} style={{ marginBottom: 0 }}>
          <div className={styles.panelHeader}>
            <h3>Priority-wise Distribution</h3>
            <span>Ticket volume grouped by urgency level</span>
          </div>
          <div className={styles.panelBody}>
            <div className={styles.chartWrap}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ticketStats.priorityDistribution} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0' }} />
                  <Bar dataKey="value" name="Tickets" radius={[8, 8, 0, 0]} maxBarSize={64}>
                    {ticketStats.priorityDistribution.map((entry, idx) => (
                      <Cell key={entry.name} fill={PRIORITY_COLORS[idx]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.grid2} style={{ marginTop: 20 }}>
        <div className={styles.panel} style={{ marginBottom: 0 }}>
          <div className={styles.panelHeader}>
            <h3>Department-wise Issue Distribution</h3>
            <span>Open, in-progress, and resolved tickets per department</span>
          </div>
          <div className={styles.panelBody}>
            <div className={styles.chartWrap}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={departments} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="department" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0' }} />
                  <Legend wrapperStyle={{ fontSize: 12.5 }} />
                  <Bar dataKey="open" name="Open" stackId="a" fill="#2563EB" />
                  <Bar dataKey="inProgress" name="In Progress" stackId="a" fill="#F59E0B" />
                  <Bar dataKey="resolved" name="Resolved" stackId="a" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className={styles.panel} style={{ marginBottom: 0 }}>
          <div className={styles.panelHeader}>
            <h3>Technician Workload</h3>
            <span>Active vs resolved tickets assigned to support staff</span>
          </div>
          <div className={styles.panelBody}>
            <div className={styles.chartWrap}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={technicians} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tickFormatter={(v) => v.split(' ')[0]}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0' }} />
                  <Legend wrapperStyle={{ fontSize: 12.5 }} />
                  <Bar dataKey="active" name="Active" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={42} />
                  <Bar dataKey="resolved" name="Resolved" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.panel} style={{ marginTop: 20 }}>
        <div className={styles.panelHeader}>
          <h3>Technician Performance Breakdown</h3>
          <span>Exact ticket counts and average resolution hours</span>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Technician</th>
                <th>Role</th>
                <th>Open</th>
                <th>In Progress</th>
                <th>Resolved</th>
                <th>Total Assigned</th>
                <th>Avg Resolution</th>
              </tr>
            </thead>
            <tbody>
              {technicians.map((tech) => (
                <tr key={tech._id}>
                  <td style={{ fontWeight: 600 }}>{tech.name}</td>
                  <td style={{ textTransform: 'capitalize', color: '#64748B' }}>{tech.role}</td>
                  <td>{tech.open}</td>
                  <td>{tech.inProgress}</td>
                  <td style={{ color: '#059669', fontWeight: 600 }}>{tech.resolved}</td>
                  <td style={{ fontWeight: 600 }}>{tech.total}</td>
                  <td>{tech.avgResolutionHours ? `${tech.avgResolutionHours} hrs` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
