import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Building2,
  History,
  SlidersHorizontal,
  Search,
  Plus,
  Trash2,
  UserX,
  UserCheck,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import Avatar from '../components/Avatar';
import { RoleBadge } from '../components/Badge';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import { formatDateTime } from '../utils/formatters';
import styles from './TeamManagementPage.module.css';

export default function TeamManagementPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [logs, setLogs] = useState([]);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const debouncedSearch = useDebounce(search, 300);

  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [creatingDept, setCreatingDept] = useState(false);

  const [confirmState, setConfirmState] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (roleFilter !== 'all') params.role = roleFilter;
      const { data } = await api.get('/users', { params });
      setUsers(data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, roleFilter, toast]);

  const fetchDepartments = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/departments');
      setDepartments(data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/system/activity-logs?limit=50');
      setLogs(data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/system/config');
      setConfig(data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (tab === 'users') fetchUsers();
    if (tab === 'departments') fetchDepartments();
    if (tab === 'logs') fetchLogs();
    if (tab === 'config') fetchConfig();
  }, [tab, fetchUsers, fetchDepartments, fetchLogs, fetchConfig]);

  const handleRoleChange = async (userId, nextRole) => {
    try {
      const { data } = await api.patch(`/users/${userId}/role`, { role: nextRole });
      toast.success(data.message);
      fetchUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleToggleActive = async (targetUser) => {
    try {
      const { data } = await api.patch(`/users/${targetUser._id}/status`, {
        isActive: !targetUser.isActive,
      });
      toast.success(data.message);
      fetchUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCreateDept = async (e) => {
    e.preventDefault();
    if (deptName.trim().length < 2) {
      toast.error('Department name must be at least 2 characters.');
      return;
    }
    try {
      setCreatingDept(true);
      await api.post('/departments', { name: deptName.trim(), description: deptDesc.trim() });
      toast.success(`Department "${deptName.trim()}" added.`);
      setDeptName('');
      setDeptDesc('');
      fetchDepartments();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCreatingDept(false);
    }
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    try {
      setConfirmLoading(true);
      if (confirmState.type === 'deleteDept') {
        await api.delete(`/departments/${confirmState.target._id}`);
        toast.success(`Department "${confirmState.target.name}" deleted.`);
        fetchDepartments();
      } else if (confirmState.type === 'toggleUser') {
        await handleToggleActive(confirmState.target);
      }
      setConfirmState(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setConfirmLoading(false);
    }
  };

  return (
    <div className="page-enter">
      <div className={styles.header}>
        <div>
          <h1>Team &amp; System Management</h1>
          <p>Manage users, technician workloads, departments, system logs, and workflow settings.</p>
        </div>
      </div>

      <div className={styles.tabs}>
        <button
          type="button"
          className={`${styles.tabBtn} ${tab === 'users' ? styles.tabActive : ''}`}
          onClick={() => setTab('users')}
        >
          <Users size={16} /> Users &amp; Technicians
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${tab === 'departments' ? styles.tabActive : ''}`}
          onClick={() => setTab('departments')}
        >
          <Building2 size={16} /> Departments
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${tab === 'logs' ? styles.tabActive : ''}`}
          onClick={() => setTab('logs')}
        >
          <History size={16} /> System Activity Logs
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${tab === 'config' ? styles.tabActive : ''}`}
          onClick={() => setTab('config')}
        >
          <SlidersHorizontal size={16} /> Priorities &amp; Statuses
        </button>
      </div>

      {tab === 'users' && (
        <>
          <div className={styles.toolbar}>
            <div className={styles.searchWrap}>
              <Search size={16} className={styles.searchIcon} />
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: 36 }}
                placeholder="Search users or technicians by name, email, or department..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="form-select"
              style={{ width: 180 }}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="all">All Roles</option>
              <option value="admin">Administrators</option>
              <option value="technician">IT Technicians</option>
              <option value="employee">Employees</option>
            </select>
          </div>

          <div className={styles.card}>
            {loading ? (
              <Spinner label="Loading team members..." />
            ) : users.length === 0 ? (
              <EmptyState title="No users found" description="Try adjusting your search or role filter." />
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Department</th>
                      <th>Role</th>
                      <th>Ticket Workload</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => {
                      const isSelf = String(u._id) === String(currentUser?._id);
                      return (
                        <tr key={u._id}>
                          <td>
                            <div className={styles.userCell}>
                              <Avatar name={u.name} src={u.profileImage} size="md" />
                              <div>
                                <div className={styles.userName}>
                                  {u.name} {isSelf && <span style={{ color: '#2563EB', fontSize: 11.5 }}>(You)</span>}
                                </div>
                                <div className={styles.userEmail}>{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td>{u.department}</td>
                          <td>
                            <select
                              className="form-select"
                              style={{ padding: '6px 10px', width: 136, fontSize: 12.5 }}
                              value={u.role}
                              disabled={isSelf}
                              onChange={(e) => handleRoleChange(u._id, e.target.value)}
                            >
                              <option value="employee">Employee</option>
                              <option value="technician">Technician</option>
                              <option value="admin">Admin</option>
                            </select>
                          </td>
                          <td>
                            {u.role === 'employee' ? (
                              <span className={styles.pill}>
                                {u.workload?.createdTickets || 0} submitted
                              </span>
                            ) : (
                              <div className={styles.workloadPills}>
                                <span className={`${styles.pill} ${styles.pillActive}`}>
                                  {u.workload?.active || 0} active
                                </span>
                                <span className={`${styles.pill} ${styles.pillResolved}`}>
                                  {u.workload?.resolved || 0} resolved
                                </span>
                              </div>
                            )}
                          </td>
                          <td>
                            <span
                              className={`${styles.statusDot} ${
                                u.isActive ? styles.activeText : styles.inactiveText
                              }`}
                            >
                              {u.isActive ? '● Active' : '○ Inactive'}
                            </span>
                          </td>
                          <td>
                            {!isSelf ? (
                              <button
                                type="button"
                                className={`btn btn-sm ${
                                  u.isActive ? 'btn-danger-outline' : 'btn-secondary'
                                }`}
                                onClick={() =>
                                  setConfirmState({
                                    type: 'toggleUser',
                                    target: u,
                                    title: u.isActive
                                      ? `Deactivate ${u.name}?`
                                      : `Activate ${u.name}?`,
                                    description: u.isActive
                                      ? 'This user will not be able to sign in until reactivated.'
                                      : 'This restores account access immediately.',
                                    confirmLabel: u.isActive ? 'Deactivate' : 'Activate',
                                    variant: u.isActive ? 'warning' : 'primary',
                                  })
                                }
                              >
                                {u.isActive ? (
                                  <>
                                    <UserX size={14} /> Deactivate
                                  </>
                                ) : (
                                  <>
                                    <UserCheck size={14} /> Activate
                                  </>
                                )}
                              </button>
                            ) : (
                              <RoleBadge role={u.role} />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'departments' && (
        <>
          <form className={styles.inlineForm} onSubmit={handleCreateDept}>
            <div className="form-group">
              <label className="form-label">Department Name</label>
              <input
                className="form-input"
                placeholder="e.g., Security"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <input
                className="form-input"
                placeholder="Brief summary of responsibilities"
                value={deptDesc}
                onChange={(e) => setDeptDesc(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={creatingDept}>
              <Plus size={16} />
              {creatingDept ? 'Adding...' : 'Add Department'}
            </button>
          </form>

          {loading ? (
            <Spinner label="Loading departments..." />
          ) : (
            <div className={styles.deptGrid}>
              {departments.map((d) => (
                <div key={d._id} className={styles.deptCard}>
                  <div className={styles.deptHeader}>
                    <h4>{d.name}</h4>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      title="Delete department"
                      onClick={() =>
                        setConfirmState({
                          type: 'deleteDept',
                          target: d,
                          title: `Delete "${d.name}"?`,
                          description: 'Existing tickets will keep their department text, but it will no longer appear in new ticket dropdowns.',
                          confirmLabel: 'Delete Department',
                          variant: 'danger',
                        })
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <p>{d.description || 'No description provided.'}</p>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'logs' && (
        <div className={styles.card}>
          {loading ? (
            <Spinner label="Loading system activity logs..." />
          ) : logs.length === 0 ? (
            <EmptyState title="No activity logs yet" description="Ticket actions will be recorded here automatically." />
          ) : (
            <div>
              {logs.map((log, i) => (
                <div key={`${log._id}-${i}`} className={styles.logRow}>
                  <div>
                    <div className={styles.logDesc}>
                      <Link to={`/tickets/${log.ticketId}`} className={styles.codeLink}>
                        {log.ticketCode}
                      </Link>{' '}
                      — {log.description}
                    </div>
                    <div className={styles.logMeta}>
                      Actor: {log.actor?.name || 'System'} ({log.actor?.role || 'system'}) •{' '}
                      {formatDateTime(log.createdAt)}
                    </div>
                  </div>
                  <span className={styles.pill}>{log.action.replace(/_/g, ' ')}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'config' && (
        loading || !config ? (
          <Spinner label="Loading system configuration..." />
        ) : (
          <div className={styles.configGrid}>
            <div className={styles.configCard}>
              <h3>Configured Ticket Priorities</h3>
              <div className={styles.configList}>
                {config.priorities?.map((p) => (
                  <div key={p.name} className={styles.configItem}>
                    <span className={styles.swatch} style={{ background: p.color }} />
                    <div>
                      <strong>{p.name}</strong>{' '}
                      <span style={{ color: '#64748B', fontSize: 12 }}>
                        (SLA target: {p.slaHours}h)
                      </span>
                      <div style={{ fontSize: 12.5, color: '#64748B', marginTop: 2 }}>
                        {p.description}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.configCard}>
              <h3>Configured Ticket Statuses</h3>
              <div className={styles.configList}>
                {config.statuses?.map((s) => (
                  <div key={s.name} className={styles.configItem}>
                    <span className={styles.swatch} style={{ background: s.color }} />
                    <div>
                      <strong>{s.name}</strong>
                      <div style={{ fontSize: 12.5, color: '#64748B', marginTop: 2 }}>
                        {s.description}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant || 'danger'}
        loading={confirmLoading}
        onConfirm={executeConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
