import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MessageSquare,
  Lock,
  Send,
  History,
  Paperclip,
  Edit3,
  Trash2,
  Hand,
  RotateCcw,
  CheckCircle2,
  XCircle,
  X,
} from 'lucide-react';
import api, { getAssetUrl, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useNotifications } from '../context/NotificationContext';
import { StatusBadge, PriorityBadge, CategoryBadge, RoleBadge } from '../components/Badge';
import Avatar from '../components/Avatar';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import { formatDateTime, formatFileSize, timeAgo } from '../utils/formatters';
import styles from './TicketDetailsPage.module.css';

export default function TicketDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const { fetchNotifications } = useNotifications();

  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [departments, setDepartments] = useState(['IT', 'Engineering', 'HR', 'Finance', 'Facilities']);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [commentType, setCommentType] = useState('public');
  const [postingComment, setPostingComment] = useState(false);

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [selectedTech, setSelectedTech] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ title: '', description: '', category: '', department: '', priority: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmState, setConfirmState] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const isAdmin = user?.role === 'admin';
  const isTech = user?.role === 'technician';
  const isStaff = isAdmin || isTech;

  const loadTicketData = useCallback(async () => {
    try {
      setLoading(true);
      setNotFound(false);
      const [ticketRes, commentRes] = await Promise.all([
        api.get(`/tickets/${id}`),
        api.get(`/tickets/${id}/comments`),
      ]);
      const t = ticketRes.data.data;
      setTicket(t);
      setSelectedTech(t.assignedTechnician?._id || '');
      setComments(commentRes.data.data || []);
    } catch (err) {
      if (err?.response?.status === 404 || err?.response?.status === 403) {
        setNotFound(true);
      }
      toast.error(getErrorMessage(err, 'Failed to load ticket details.'));
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadTicketData();
  }, [loadTicketData]);

  useEffect(() => {
    if (isAdmin) {
      api
        .get('/users?isActive=true')
        .then((res) => {
          const staff = (res.data?.data || []).filter((u) =>
            ['technician', 'admin'].includes(u.role)
          );
          setTechnicians(staff);
        })
        .catch(() => {});
    }
    api
      .get('/departments')
      .then((res) => {
        if (res.data?.data?.length) setDepartments(res.data.data.map((d) => d.name));
      })
      .catch(() => {});
  }, [isAdmin]);

  if (loading) return <Spinner label="Loading ticket details..." />;
  if (notFound || !ticket) {
    return (
      <EmptyState
        title="Ticket not found or inaccessible"
        description="The ticket may have been removed or you don't have permission to view it."
        action={
          <Link to="/tickets" className="btn btn-primary btn-sm">
            Back to Tickets
          </Link>
        }
      />
    );
  }

  const isOwner = String(ticket.createdBy?._id) === String(user?._id);
  const isAssignedToMe =
    ticket.assignedTechnician && String(ticket.assignedTechnician._id) === String(user?._id);
  const canEdit = isAdmin || (isOwner && ticket.status === 'Open') || (isTech && isAssignedToMe);
  const canChangeStatus = isAdmin || (isTech && isAssignedToMe);
  const canClaim = isStaff && !ticket.assignedTechnician && ticket.status !== 'Cancelled';
  const canReopen = (isOwner || isAdmin || isAssignedToMe) && ticket.status === 'Resolved';
  const canCancel = isOwner && ticket.status === 'Open' && !isAdmin;

  const openEditModal = () => {
    setEditForm({
      title: ticket.title,
      description: ticket.description,
      category: ticket.category,
      department: ticket.department,
      priority: ticket.priority,
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      setSavingEdit(true);
      const { data } = await api.patch(`/tickets/${ticket._id}`, editForm);
      setTicket(data.data);
      setEditOpen(false);
      toast.success('Ticket updated successfully.');
      fetchNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStatusChange = async (newStatus, note = '') => {
    try {
      setUpdatingStatus(true);
      const { data } = await api.patch(`/tickets/${ticket._id}/status`, {
        status: newStatus,
        note,
      });
      setTicket(data.data);
      toast.success(`Status updated to ${newStatus}.`);
      fetchNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handlePriorityChange = async (newPriority) => {
    if (newPriority === ticket.priority) return;
    try {
      const { data } = await api.patch(`/tickets/${ticket._id}`, { priority: newPriority });
      setTicket(data.data);
      toast.success(`Priority updated to ${newPriority}.`);
      fetchNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleClaim = async () => {
    try {
      setAssigning(true);
      const { data } = await api.patch(`/tickets/${ticket._id}/assign`, { action: 'claim' });
      setTicket(data.data);
      setSelectedTech(data.data.assignedTechnician?._id || '');
      toast.success(data.message || 'Ticket claimed.');
      fetchNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAssigning(false);
    }
  };

  const handleAssign = async () => {
    try {
      setAssigning(true);
      const payload = selectedTech ? { technicianId: selectedTech } : { action: 'unassign' };
      const { data } = await api.patch(`/tickets/${ticket._id}/assign`, payload);
      setTicket(data.data);
      toast.success(data.message || 'Assignment updated.');
      fetchNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAssigning(false);
    }
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      setPostingComment(true);
      const { data } = await api.post(`/tickets/${ticket._id}/comments`, {
        message: commentText.trim(),
        type: isStaff ? commentType : 'public',
      });
      setComments((prev) => [...prev, data.data]);
      setCommentText('');
      toast.success(data.message || 'Comment posted.');
      const updated = await api.get(`/tickets/${ticket._id}`);
      setTicket(updated.data.data);
      fetchNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPostingComment(false);
    }
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    try {
      setConfirmLoading(true);
      if (confirmState.type === 'delete') {
        await api.delete(`/tickets/${ticket._id}`);
        toast.success(`Ticket ${ticket.ticketCode} deleted.`);
        navigate('/tickets');
      } else if (confirmState.type === 'cancel') {
        await handleStatusChange('Cancelled');
      } else if (confirmState.type === 'unassign') {
        const { data } = await api.patch(`/tickets/${ticket._id}/assign`, { action: 'unassign' });
        setTicket(data.data);
        setSelectedTech('');
        toast.success('Technician unassigned.');
      }
      setConfirmState(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setConfirmLoading(false);
    }
  };

  const timelineItems = [...(ticket.activityLog || [])].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  return (
    <div className="page-enter">
      <div className={styles.topBar}>
        <Link to="/tickets" className={styles.backLink}>
          <ArrowLeft size={15} /> Back to Tickets
        </Link>
        <div className={styles.topActions}>
          {canClaim && (
            <button type="button" className="btn btn-primary btn-sm" onClick={handleClaim} disabled={assigning}>
              <Hand size={14} /> Claim Ticket
            </button>
          )}
          {canEdit && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={openEditModal}>
              <Edit3 size={14} /> Edit
            </button>
          )}
          {canReopen && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleStatusChange('Open')}
              disabled={updatingStatus}
            >
              <RotateCcw size={14} /> Reopen Ticket
            </button>
          )}
          {canCancel && (
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              onClick={() =>
                setConfirmState({
                  type: 'cancel',
                  title: `Cancel ${ticket.ticketCode}?`,
                  description: 'Are you sure you want to cancel this open ticket?',
                  confirmLabel: 'Cancel Ticket',
                  variant: 'warning',
                })
              }
            >
              <XCircle size={14} /> Cancel Ticket
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              onClick={() =>
                setConfirmState({
                  type: 'delete',
                  title: `Delete ${ticket.ticketCode}?`,
                  description: 'This permanently removes the ticket, all comments, and notifications.',
                  confirmLabel: 'Delete Ticket',
                  variant: 'danger',
                })
              }
            >
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
      </div>

      <div className={styles.layout}>
        <div>
          <div className={styles.card}>
            <div className={styles.cardBody}>
              <div className={styles.codeRow}>
                <span className={styles.ticketCode}>{ticket.ticketCode}</span>
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
                <CategoryBadge category={ticket.category} />
              </div>

              <h1 className={styles.ticketTitle}>{ticket.title}</h1>
              <div className={styles.description}>{ticket.description}</div>

              {ticket.attachments && ticket.attachments.length > 0 && (
                <div className={styles.attachments}>
                  <div className={styles.attachLabel}>
                    Attachments ({ticket.attachments.length})
                  </div>
                  <div className={styles.attachGrid}>
                    {ticket.attachments.map((att) => (
                      <a
                        key={att._id || att.filename}
                        href={getAssetUrl(att.url)}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.attachChip}
                      >
                        <Paperclip size={14} />
                        <span>{att.originalName}</span>
                        <span style={{ color: '#94A3B8', fontSize: 11 }}>
                          {formatFileSize(att.size)}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>
                <MessageSquare size={17} color="#2563EB" />
                Conversation ({comments.length})
              </h3>
            </div>
            <div className={styles.cardBody}>
              {comments.length === 0 ? (
                <p style={{ color: '#64748B', fontSize: 13.5, marginBottom: 18 }}>
                  No replies yet. Start the conversation below.
                </p>
              ) : (
                <div className={styles.commentList}>
                  {comments.map((c) => {
                    const isInternal = c.type === 'internal';
                    return (
                      <div
                        key={c._id}
                        className={`${styles.commentItem} ${isInternal ? styles.internalComment : ''}`}
                      >
                        <Avatar
                          name={c.author?.name}
                          src={c.author?.profileImage}
                          size="md"
                        />
                        <div className={styles.commentBody}>
                          <div className={styles.commentTop}>
                            <div className={styles.commentAuthor}>
                              <span>{c.author?.name || 'User'}</span>
                              <RoleBadge role={c.author?.role} />
                              {isInternal && (
                                <span className={styles.internalTag}>
                                  <Lock size={11} /> Internal Note
                                </span>
                              )}
                            </div>
                            <span className={styles.commentTime} title={formatDateTime(c.createdAt)}>
                              {timeAgo(c.createdAt)} • {formatDateTime(c.createdAt)}
                            </span>
                          </div>
                          <div className={styles.commentText}>{c.message}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <form className={styles.commentComposer} onSubmit={handlePostComment}>
                {isStaff && (
                  <div className={styles.composerTabs}>
                    <button
                      type="button"
                      className={`${styles.composerTab} ${
                        commentType === 'public' ? styles.composerTabActive : ''
                      }`}
                      onClick={() => setCommentType('public')}
                    >
                      <MessageSquare size={14} /> Public Reply
                    </button>
                    <button
                      type="button"
                      className={`${styles.composerTab} ${
                        commentType === 'internal' ? styles.composerTabInternal : ''
                      }`}
                      onClick={() => setCommentType('internal')}
                    >
                      <Lock size={14} /> Internal Technician Note
                    </button>
                  </div>
                )}
                <div className={styles.composerInner}>
                  <textarea
                    className="form-textarea"
                    style={{
                      background: commentType === 'internal' ? '#FFFBEB' : '#FFFFFF',
                      minHeight: 88,
                    }}
                    placeholder={
                      commentType === 'internal'
                        ? 'Write a private note visible only to IT technicians and admins...'
                        : 'Write a reply...'
                    }
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                  />
                  <div className={styles.composerActions}>
                    <span className={styles.composerHint}>
                      {commentType === 'internal'
                        ? 'Hidden from employees'
                        : 'Visible to the employee and support team'}
                    </span>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={postingComment || !commentText.trim()}
                    >
                      <Send size={14} />
                      {postingComment
                        ? 'Posting...'
                        : commentType === 'internal'
                          ? 'Add Internal Note'
                          : 'Send Reply'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Ticket Information</h3>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.metaList}>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Reported By</span>
                  <div className={styles.personRow}>
                    <Avatar
                      name={ticket.createdBy?.name}
                      src={ticket.createdBy?.profileImage}
                      size="sm"
                    />
                    <div>
                      <div className={styles.metaValue}>{ticket.createdBy?.name}</div>
                      <div className={styles.personSub}>{ticket.createdBy?.email}</div>
                    </div>
                  </div>
                </div>

                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Department</span>
                  <span className={styles.metaValue}>{ticket.department}</span>
                </div>

                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Assigned Technician</span>
                  {ticket.assignedTechnician ? (
                    <div className={styles.personRow}>
                      <Avatar
                        name={ticket.assignedTechnician.name}
                        src={ticket.assignedTechnician.profileImage}
                        size="sm"
                      />
                      <div>
                        <div className={styles.metaValue}>{ticket.assignedTechnician.name}</div>
                        <div className={styles.personSub}>{ticket.assignedTechnician.email}</div>
                      </div>
                    </div>
                  ) : (
                    <span className={styles.metaValue} style={{ color: '#94A3B8', fontStyle: 'italic' }}>
                      Unassigned
                    </span>
                  )}
                </div>

                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Created</span>
                  <span className={styles.metaValue}>{formatDateTime(ticket.createdAt)}</span>
                </div>

                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Last Updated</span>
                  <span className={styles.metaValue}>{formatDateTime(ticket.updatedAt)}</span>
                </div>

                {ticket.resolvedAt && (
                  <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>Resolved At</span>
                    <span className={styles.metaValue}>{formatDateTime(ticket.resolvedAt)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {(canChangeStatus || isAdmin || (isTech && isAssignedToMe)) && (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h3>Manage Ticket</h3>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.controlStack}>
                  {canChangeStatus && (
                    <>
                      <div className="form-group">
                        <label className="form-label">Update Status</label>
                        <select
                          className="form-select"
                          value={ticket.status}
                          disabled={updatingStatus}
                          onChange={(e) => handleStatusChange(e.target.value)}
                        >
                          <option value="Open">Open</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Resolved">Resolved</option>
                          {isAdmin && <option value="Cancelled">Cancelled</option>}
                        </select>
                      </div>

                      {ticket.status !== 'Resolved' && ticket.status !== 'Cancelled' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={updatingStatus}
                          onClick={() => handleStatusChange('Resolved')}
                        >
                          <CheckCircle2 size={14} /> Mark as Resolved
                        </button>
                      )}

                      <div className="form-group">
                        <label className="form-label">Priority</label>
                        <select
                          className="form-select"
                          value={ticket.priority}
                          onChange={(e) => handlePriorityChange(e.target.value)}
                        >
                          <option value="Low">Low</option>
                          <option value="Medium">Medium</option>
                          <option value="High">High</option>
                        </select>
                      </div>
                    </>
                  )}

                  {isAdmin && (
                    <div className="form-group">
                      <label className="form-label">Assign Technician</label>
                      <select
                        className="form-select"
                        value={selectedTech}
                        onChange={(e) => setSelectedTech(e.target.value)}
                      >
                        <option value="">— Unassigned —</option>
                        {technicians.map((tech) => (
                          <option key={tech._id} value={tech._id}>
                            {tech.name} ({tech.workload?.active ?? 0} active)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginTop: 6 }}
                        onClick={handleAssign}
                        disabled={assigning || selectedTech === (ticket.assignedTechnician?._id || '')}
                      >
                        {assigning ? 'Updating...' : 'Update Assignment'}
                      </button>
                    </div>
                  )}

                  {isTech && isAssignedToMe && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        setConfirmState({
                          type: 'unassign',
                          title: 'Release this ticket?',
                          description: 'This moves the ticket back to the unassigned queue for another technician to claim.',
                          confirmLabel: 'Unassign Me',
                          variant: 'warning',
                        })
                      }
                    >
                      Release / Unassign Me
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>
                <History size={16} color="#2563EB" />
                Activity Timeline
              </h3>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.timeline}>
                {timelineItems.map((item) => (
                  <div key={item._id || item.createdAt} className={styles.timelineItem}>
                    <span className={styles.timelineDot} />
                    <div className={styles.timelineContent}>
                      <div className={styles.timelineDesc}>{item.description}</div>
                      <div className={styles.timelineMeta}>
                        {formatDateTime(item.createdAt)} • {timeAgo(item.createdAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {editOpen && (
        <div className={styles.modalBackdrop} onClick={() => setEditOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Edit {ticket.ticketCode}</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className={styles.modalForm} onSubmit={handleSaveEdit}>
              <div className="form-group">
                <label className="form-label">Title</label>
                <input
                  className="form-input"
                  value={editForm.title}
                  onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-textarea"
                  value={editForm.description}
                  onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                  required
                />
              </div>
              <div className={styles.modalGrid2}>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select
                    className="form-select"
                    value={editForm.category}
                    onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}
                  >
                    {['Hardware', 'Software', 'Network', 'Account Access', 'Other'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Department</label>
                  <select
                    className="form-select"
                    value={editForm.department}
                    onChange={(e) => setEditForm((p) => ({ ...p, department: e.target.value }))}
                  >
                    {departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Priority</label>
                <select
                  className="form-select"
                  value={editForm.priority}
                  onChange={(e) => setEditForm((p) => ({ ...p, priority: e.target.value }))}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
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
