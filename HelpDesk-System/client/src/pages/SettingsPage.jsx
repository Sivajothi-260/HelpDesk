import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Save, Lock, LogOut } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { RoleBadge } from '../components/Badge';
import styles from './SettingsPage.module.css';

const PREF_ITEMS = [
  { key: 'ticketCreated', title: 'New Ticket Created', desc: 'Alert me when new tickets are submitted (staff)' },
  { key: 'ticketAssigned', title: 'Ticket Assignment', desc: 'Notify me when a ticket is assigned or claimed' },
  { key: 'statusChanged', title: 'Status & Priority Updates', desc: 'Notify me when ticket status or priority changes' },
  { key: 'comments', title: 'Replies & Comments', desc: 'Notify me when someone posts a reply on my ticket' },
  { key: 'ticketResolved', title: 'Ticket Resolved', desc: 'Notify me when an issue is marked resolved' },
  { key: 'ticketReopened', title: 'Ticket Reopened', desc: 'Notify me when a resolved ticket is reopened' },
];

export default function SettingsPage() {
  const { user, updateUserLocal, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [departments, setDepartments] = useState(['IT', 'Engineering', 'HR', 'Finance', 'Facilities']);
  const [profile, setProfile] = useState({
    name: user?.name || '',
    department: user?.department || 'IT',
    jobTitle: user?.jobTitle || '',
  });
  const [prefs, setPrefs] = useState(
    user?.notificationPreferences || {
      ticketCreated: true,
      ticketAssigned: true,
      statusChanged: true,
      comments: true,
      ticketResolved: true,
      ticketReopened: true,
    }
  );
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    api
      .get('/departments')
      .then((res) => {
        if (res.data?.data?.length) setDepartments(res.data.data.map((d) => d.name));
      })
      .catch(() => {});
  }, []);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      setUploadingAvatar(true);
      const fd = new FormData();
      fd.append('profileImage', file);
      const { data } = await api.patch(`/users/${user._id}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateUserLocal(data.data);
      toast.success('Profile picture updated.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profile.name.trim().length < 2) {
      toast.error('Name must be at least 2 characters.');
      return;
    }
    try {
      setSavingProfile(true);
      const { data } = await api.patch(`/users/${user._id}`, profile);
      updateUserLocal(data.data);
      toast.success('Profile details saved.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!passwords.currentPassword || !passwords.newPassword) {
      toast.error('Please fill in both current and new passwords.');
      return;
    }
    if (passwords.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    try {
      setSavingPassword(true);
      await api.patch(`/users/${user._id}`, {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      toast.success('Password updated successfully.');
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSavePrefs = async () => {
    try {
      setSavingPrefs(true);
      const { data } = await api.patch(`/users/${user._id}`, {
        notificationPreferences: prefs,
      });
      updateUserLocal(data.data);
      toast.success('Notification preferences updated.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleLogout = () => {
    logout();
    toast.info('Logged out successfully.');
    navigate('/login');
  };

  return (
    <div className={`${styles.wrap} page-enter`}>
      <div className={styles.header}>
        <h1>Account Settings</h1>
        <p>Update your profile, change your password, and customize notification preferences.</p>
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Profile Information</h3>
        <p className={styles.cardSub}>Only administrators can change account roles.</p>

        <div className={styles.avatarSection}>
          <Avatar name={user?.name} src={user?.profileImage} size="xl" />
          <div className={styles.avatarActions}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h4>{user?.name}</h4>
              <RoleBadge role={user?.role} />
            </div>
            <p>{user?.email}</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileRef.current?.click()}
              disabled={uploadingAvatar}
            >
              <Camera size={14} />
              {uploadingAvatar ? 'Uploading...' : 'Change Photo'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.gif"
              style={{ display: 'none' }}
              onChange={handleAvatarUpload}
            />
          </div>
        </div>

        <form onSubmit={handleSaveProfile}>
          <div className={styles.formGrid}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                className="form-input"
                value={profile.name}
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Department</label>
              <select
                className="form-select"
                value={profile.department}
                onChange={(e) => setProfile((p) => ({ ...p, department: e.target.value }))}
              >
                {departments.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input className="form-input" value={user?.email || ''} disabled />
            </div>

            <div className="form-group">
              <label className="form-label">Job Title</label>
              <input
                className="form-input"
                placeholder="e.g., Product Designer"
                value={profile.jobTitle}
                onChange={(e) => setProfile((p) => ({ ...p, jobTitle: e.target.value }))}
              />
            </div>
          </div>

          <div className={styles.actions}>
            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              <Save size={15} />
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Security &amp; Password</h3>
        <p className={styles.cardSub}>Update your password to keep your account secure.</p>
        <form onSubmit={handleChangePassword}>
          <div className={styles.formGrid}>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="form-label">Current Password</label>
              <input
                type="password"
                className="form-input"
                value={passwords.currentPassword}
                onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
                placeholder="Enter current password"
              />
            </div>
            <div className="form-group">
              <label className="form-label">New Password</label>
              <input
                type="password"
                className="form-input"
                value={passwords.newPassword}
                onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
                placeholder="Minimum 6 characters"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Confirm New Password</label>
              <input
                type="password"
                className="form-input"
                value={passwords.confirmPassword}
                onChange={(e) => setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))}
                placeholder="Re-enter new password"
              />
            </div>
          </div>
          <div className={styles.actions}>
            <button type="submit" className="btn btn-primary" disabled={savingPassword}>
              <Lock size={15} />
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Notification Preferences</h3>
        <p className={styles.cardSub}>Choose which events generate in-app notifications.</p>

        <div className={styles.prefList}>
          {PREF_ITEMS.map((item) => (
            <div key={item.key} className={styles.prefItem}>
              <div>
                <div className={styles.prefTitle}>{item.title}</div>
                <div className={styles.prefDesc}>{item.desc}</div>
              </div>
              <label className={styles.switch}>
                <input
                  type="checkbox"
                  checked={prefs[item.key] !== false}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))
                  }
                />
                <span className={styles.slider} />
              </label>
            </div>
          ))}
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSavePrefs}
            disabled={savingPrefs}
          >
            <Save size={15} />
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </div>

      <div className={styles.card} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h3 className={styles.cardTitle} style={{ marginBottom: 2 }}>Sign out</h3>
          <p className={styles.cardSub} style={{ marginBottom: 0 }}>
            End your current session on this device.
          </p>
        </div>
        <button type="button" className="btn btn-danger-outline" onClick={handleLogout}>
          <LogOut size={15} /> Logout
        </button>
      </div>
    </div>
  );
}
