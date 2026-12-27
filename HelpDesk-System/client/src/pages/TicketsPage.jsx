import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Eye,
  Hand,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { StatusBadge, PriorityBadge, CategoryBadge } from '../components/Badge';
import Avatar from '../components/Avatar';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import { formatDate } from '../utils/formatters';
import styles from './TicketsPage.module.css';

export default function TicketsPage({ mode = 'all' }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1, limit: 10 });
  const [departments, setDepartments] = useState(['IT', 'Engineering', 'HR', 'Finance', 'Facilities']);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [status, setStatus] = useState(searchParams.get('status') || 'all');
  const [priority, setPriority] = useState(searchParams.get('priority') || 'all');
  const [department, setDepartment] = useState(searchParams.get('department') || 'all');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [techScope, setTechScope] = useState(
    mode === 'mine'
      ? user?.role === 'technician'
        ? 'assigned'
        : 'mine'
      : searchParams.get('assignedTechnician') === 'unassigned'
        ? 'unassigned'
        : 'all'
  );
  const [page, setPage] = useState(parseInt(searchParams.get('page') || '1', 10));

  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    const urlSearch = searchParams.get('search');
    if (urlSearch !== null && urlSearch !== search) {
      setSearch(urlSearch);
    }
    const urlStatus = searchParams.get('status');
    if (urlStatus) setStatus(urlStatus);
    const urlPriority = searchParams.get('priority');
    if (urlPriority) setPriority(urlPriority);
    if (searchParams.get('assignedTechnician') === 'unassigned') setTechScope('unassigned');
  }, [searchParams]);

  useEffect(() => {
    if (mode === 'mine') {
      setTechScope(user?.role === 'technician' ? 'assigned' : 'mine');
      setPage(1);
    }
  }, [mode, user?.role]);

  useEffect(() => {
    api
      .get('/departments')
      .then((res) => {
        if (res.data?.data?.length) {
          setDepartments(res.data.data.map((d) => d.name));
        }
      })
      .catch(() => {});
  }, []);

  const fetchTickets = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: 10,
        sort,
      };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (status !== 'all') params.status = status;
      if (priority !== 'all') params.priority = priority;
      if (department !== 'all') params.department = department;
      if (techScope !== 'all') params.scope = techScope;

      const { data } = await api.get('/tickets', { params });
      setTickets(data.data || []);
      setPagination(data.pagination || { total: 0, page: 1, totalPages: 1, limit: 10 });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to fetch tickets.'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, priority, department, sort, techScope, page, toast]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const handleClaim = async (ticket) => {
    try {
      setClaimingId(ticket._id);
      const { data } = await api.patch(`/tickets/${ticket._id}/assign`, { action: 'claim' });
      toast.success(data.message || `Claimed ${ticket.ticketCode}.`);
      fetchTickets();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setClaimingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await api.delete(`/tickets/${deleteTarget._id}`);
      toast.success(`Ticket ${deleteTarget.ticketCode} deleted.`);
      setDeleteTarget(null);
      fetchTickets();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('all');
    setPriority('all');
    setDepartment('all');
    setSort('newest');
    setPage(1);
    if (mode !== 'mine') setTechScope('all');
    setSearchParams({});
  };

  const hasFilters =
    search || status !== 'all' || priority !== 'all' || department !== 'all' || sort !== 'newest';

  const pageTitle =
    mode === 'mine'
      ? user?.role === 'technician'
        ? 'My Assigned Tickets'
        : 'My Tickets'
      : 'All Tickets';

  return (
    <div className="page-enter">
      <div className={styles.header}>
        <div>
          <h1>{pageTitle}</h1>
          <p>
            {pagination.total} ticket{pagination.total === 1 ? '' : 's'} matching your current view
          </p>
        </div>
        <Link to="/tickets/new" className="btn btn-primary">
          <Plus size={17} />
          Create Ticket
        </Link>
      </div>

      {mode === 'all' && user?.role !== 'employee' && (
        <div className={styles.tabs}>
          {[
            { id: 'all', label: user?.role === 'admin' ? 'All Tickets' : 'My Queue & Unassigned' },
            { id: 'assigned', label: 'Assigned to Me' },
            { id: 'unassigned', label: 'Unassigned Queue' },
            { id: 'mine', label: 'Created by Me' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`${styles.tabBtn} ${techScope === tab.id ? styles.tabActive : ''}`}
              onClick={() => {
                setTechScope(tab.id);
                setPage(1);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div className={styles.filterBar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: 36 }}
            placeholder="Search by ticket ID, title, or keyword..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <select
          className="form-select"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Statuses</option>
          <option value="Open">Open</option>
          <option value="In Progress">In Progress</option>
          <option value="Resolved">Resolved</option>
          <option value="Cancelled">Cancelled</option>
        </select>

        <select
          className="form-select"
          value={priority}
          onChange={(e) => {
            setPriority(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Priorities</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          className="form-select"
          value={department}
          onChange={(e) => {
            setDepartment(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <select
          className="form-select"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="updated">Recently Updated</option>
        </select>
      </div>

      {hasFilters && (
        <div className={styles.filterFooter}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
            <RotateCcw size={13} /> Clear filters
          </button>
        </div>
      )}

      <div className={styles.tableCard}>
        {loading ? (
          <Spinner label="Loading tickets..." />
        ) : tickets.length === 0 ? (
          <EmptyState
            title="No tickets found"
            description={
              hasFilters
                ? 'Try adjusting or clearing your search and filters.'
                : 'No support tickets have been submitted in this view yet.'
            }
            action={
              hasFilters ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                  Reset Filters
                </button>
              ) : (
                <Link to="/tickets/new" className="btn btn-primary btn-sm">
                  Create Ticket
                </Link>
              )
            }
          />
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Ticket ID</th>
                    <th>Title</th>
                    <th>Department</th>
                    <th>Category</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Assigned Technician</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((ticket) => {
                    const canClaim =
                      (user?.role === 'technician' || user?.role === 'admin') &&
                      !ticket.assignedTechnician &&
                      ticket.status !== 'Cancelled' &&
                      ticket.status !== 'Resolved';

                    return (
                      <tr key={ticket._id}>
                        <td>
                          <Link to={`/tickets/${ticket._id}`} className={styles.codeLink}>
                            {ticket.ticketCode}
                          </Link>
                        </td>
                        <td className={styles.titleCell}>
                          <span
                            className={styles.ticketTitle}
                            onClick={() => navigate(`/tickets/${ticket._id}`)}
                            title={ticket.title}
                          >
                            {ticket.title}
                          </span>
                          <div className={styles.subMeta}>
                            by {ticket.createdBy?.name || 'Unknown'}
                          </div>
                        </td>
                        <td>{ticket.department}</td>
                        <td><CategoryBadge category={ticket.category} /></td>
                        <td><PriorityBadge priority={ticket.priority} /></td>
                        <td><StatusBadge status={ticket.status} /></td>
                        <td>
                          {ticket.assignedTechnician ? (
                            <div className={styles.techCell}>
                              <Avatar
                                name={ticket.assignedTechnician.name}
                                src={ticket.assignedTechnician.profileImage}
                                size="sm"
                              />
                              <span>{ticket.assignedTechnician.name}</span>
                            </div>
                          ) : (
                            <span className={styles.unassignedTag}>Unassigned</span>
                          )}
                        </td>
                        <td style={{ color: '#64748B', whiteSpace: 'nowrap' }}>
                          {formatDate(ticket.createdAt)}
                        </td>
                        <td>
                          <div className={styles.actionsCell}>
                            <Link
                              to={`/tickets/${ticket._id}`}
                              className="btn btn-secondary btn-sm"
                              title="View ticket details"
                            >
                              <Eye size={14} /> View
                            </Link>
                            {canClaim && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => handleClaim(ticket)}
                                disabled={claimingId === ticket._id}
                              >
                                <Hand size={14} />
                                {claimingId === ticket._id ? 'Claiming...' : 'Claim'}
                              </button>
                            )}
                            {user?.role === 'admin' && (
                              <button
                                type="button"
                                className="btn btn-danger-outline btn-sm"
                                title="Delete ticket"
                                onClick={() => setDeleteTarget(ticket)}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={styles.pagination}>
              <span>
                Showing {(pagination.page - 1) * pagination.limit + 1}–
                {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                {pagination.total} tickets
              </span>
              <div className={styles.pageBtns}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={15} /> Previous
                </button>
                <span style={{ fontWeight: 600, color: '#0F172A' }}>
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.ticketCode}?`}
        description="This action permanently deletes the ticket, all comments, and related notifications. This cannot be undone."
        confirmLabel="Delete Ticket"
        variant="danger"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
