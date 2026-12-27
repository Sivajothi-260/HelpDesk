import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, FileText, X, Send } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useNotifications } from '../context/NotificationContext';
import { formatFileSize } from '../utils/formatters';
import styles from './CreateTicketPage.module.css';

const CATEGORIES = ['Hardware', 'Software', 'Network', 'Account Access', 'Other'];
const PRIORITIES = [
  { value: 'Low', desc: 'Minor issue, workaround available' },
  { value: 'Medium', desc: 'Impacts normal work flow' },
  { value: 'High', desc: 'Urgent blocker or outage' },
];

export default function CreateTicketPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { fetchNotifications } = useNotifications();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [departments, setDepartments] = useState(['IT', 'Engineering', 'HR', 'Finance', 'Facilities']);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Software',
    department: user?.department || 'IT',
    priority: 'Medium',
  });
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get('/departments')
      .then((res) => {
        const list = (res.data?.data || []).filter((d) => d.isActive !== false).map((d) => d.name);
        if (list.length > 0) setDepartments(list);
      })
      .catch(() => {});
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleFileAdd = (e) => {
    const selected = Array.from(e.target.files || []);
    const combined = [...files, ...selected].slice(0, 5);
    setFiles(combined);
    e.target.value = '';
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const validate = () => {
    const next = {};
    if (form.title.trim().length < 3) next.title = 'Title must be at least 3 characters.';
    if (form.description.trim().length < 5) next.description = 'Please describe the issue in at least 5 characters.';
    if (!form.category) next.category = 'Select a category.';
    if (!form.department) next.department = 'Select a department.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append('title', form.title.trim());
      formData.append('description', form.description.trim());
      formData.append('category', form.category);
      formData.append('department', form.department);
      formData.append('priority', form.priority);
      files.forEach((f) => formData.append('attachments', f));

      const { data } = await api.post('/tickets', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success(data.message || 'Support ticket created!');
      fetchNotifications();
      navigate(`/tickets/${data.data._id}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create ticket.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`${styles.wrap} page-enter`}>
      <Link to="/tickets" className={styles.backLink}>
        <ArrowLeft size={15} /> Back to Tickets
      </Link>

      <div className={styles.header}>
        <h1>Create Support Ticket</h1>
        <p>Submit an IT issue and our support team will automatically generate a tracking ID.</p>
      </div>

      <div className={styles.card}>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="title" className="form-label">Ticket Title *</label>
            <input
              id="title"
              name="title"
              type="text"
              className={`form-input ${errors.title ? 'error' : ''}`}
              placeholder="e.g., Unable to connect to corporate VPN on laptop"
              value={form.title}
              onChange={handleChange}
              maxLength={160}
            />
            {errors.title && <span className="form-error">{errors.title}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="description" className="form-label">Description *</label>
            <textarea
              id="description"
              name="description"
              className={`form-textarea ${errors.description ? 'error' : ''}`}
              placeholder="Describe what happened, steps to reproduce, and any error messages..."
              value={form.description}
              onChange={handleChange}
              rows={5}
            />
            {errors.description && <span className="form-error">{errors.description}</span>}
          </div>

          <div className={styles.row2}>
            <div className="form-group">
              <label htmlFor="category" className="form-label">Category *</label>
              <select
                id="category"
                name="category"
                className="form-select"
                value={form.category}
                onChange={handleChange}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="department" className="form-label">Department *</label>
              <select
                id="department"
                name="department"
                className="form-select"
                value={form.department}
                onChange={handleChange}
              >
                {departments.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Priority *</label>
            <div className={styles.priorityGrid}>
              {PRIORITIES.map((p) => {
                const selected = form.priority === p.value;
                return (
                  <button
                    key={p.value}
                    type="button"
                    className={`${styles.priorityCard} ${
                      selected ? styles[`prioritySelected${p.value}`] : ''
                    }`}
                    onClick={() => setForm((prev) => ({ ...prev, priority: p.value }))}
                  >
                    <div className={styles.priorityTitle}>{p.value}</div>
                    <div className={styles.priorityDesc}>{p.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Attachment (optional)</label>
            <div
              className={styles.dropzone}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
            >
              <Upload size={22} className={styles.dropIcon} />
              <div className={styles.dropTitle}>Click to attach screenshots or logs</div>
              <div className={styles.dropHint}>
                PNG, JPG, PDF, TXT, DOC, CSV • Max 5 MB per file (up to 5 files)
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.csv,.doc,.docx,.log"
                onChange={handleFileAdd}
                style={{ display: 'none' }}
              />
            </div>

            {files.length > 0 && (
              <div className={styles.fileList}>
                {files.map((f, idx) => (
                  <div key={`${f.name}-${idx}`} className={styles.fileItem}>
                    <div className={styles.fileInfo}>
                      <FileText size={16} color="#2563EB" />
                      <span className={styles.fileName}>{f.name}</span>
                      <span className={styles.fileSize}>({formatFileSize(f.size)})</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => removeFile(idx)}
                      aria-label="Remove file"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.actions}>
            <Link to="/tickets" className="btn btn-secondary">Cancel</Link>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Send size={16} />
              {submitting ? 'Submitting Ticket...' : 'Submit Ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
