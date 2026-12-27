import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Headset,
  LayoutDashboard,
  Ticket,
  UserCheck,
  PlusCircle,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Search,
  Bell,
  Menu,
  X,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { roleLabel, timeAgo } from '../utils/formatters';
import styles from './DashboardLayout.module.css';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllAsRead, fetchNotifications } =
    useNotifications();
  const toast = useToast();
  const navigate = useNavigate();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    toast.info('You have been logged out.');
    navigate('/login');
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (q) {
      navigate(`/tickets?search=${encodeURIComponent(q)}`);
    } else {
      navigate('/tickets');
    }
    setDrawerOpen(false);
  };

  const handleNotificationClick = async (notif) => {
    if (!notif.isRead) {
      await markAsRead(notif._id);
    }
    setNotifOpen(false);
    if (notif.ticketId?._id) {
      navigate(`/tickets/${notif.ticketId._id}`);
    } else if (notif.ticketId) {
      navigate(`/tickets/${notif.ticketId}`);
    }
  };

  const navClass = ({ isActive }) =>
    `${styles.navItem} ${isActive ? styles.navItemActive : ''}`;

  const isAdmin = user?.role === 'admin';

  return (
    <div className={styles.shell}>
      {drawerOpen && (
        <div className={styles.backdrop} onClick={() => setDrawerOpen(false)} />
      )}

      <aside className={`${styles.sidebar} ${drawerOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.brand}>
          <NavLink to="/dashboard" className={styles.brandLink} onClick={() => setDrawerOpen(false)}>
            <div className={styles.brandIcon}>
              <Headset size={19} />
            </div>
            <span>HelpDesk</span>
          </NavLink>
          <button
            type="button"
            className={styles.closeDrawerBtn}
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
          >
            <X size={19} />
          </button>
        </div>

        <nav className={styles.nav} aria-label="Main navigation">
          <div className={styles.navSection}>Workspace</div>
          <NavLink to="/dashboard" className={navClass} onClick={() => setDrawerOpen(false)}>
            <LayoutDashboard size={18} />
            <span>Overview</span>
          </NavLink>
          <NavLink to="/tickets" end className={navClass} onClick={() => setDrawerOpen(false)}>
            <Ticket size={18} />
            <span>All Tickets</span>
          </NavLink>
          <NavLink to="/my-tickets" className={navClass} onClick={() => setDrawerOpen(false)}>
            <UserCheck size={18} />
            <span>My Tickets</span>
          </NavLink>
          <NavLink to="/tickets/new" className={navClass} onClick={() => setDrawerOpen(false)}>
            <PlusCircle size={18} />
            <span>Create Ticket</span>
          </NavLink>

          {isAdmin && (
            <>
              <div className={styles.navSection}>Administration</div>
              <NavLink to="/team" className={navClass} onClick={() => setDrawerOpen(false)}>
                <Users size={18} />
                <span>Team Management</span>
              </NavLink>
              <NavLink to="/analytics" className={navClass} onClick={() => setDrawerOpen(false)}>
                <BarChart3 size={18} />
                <span>Analytics</span>
              </NavLink>
            </>
          )}

          <div className={styles.navSection}>Account</div>
          <NavLink to="/settings" className={navClass} onClick={() => setDrawerOpen(false)}>
            <Settings size={18} />
            <span>Settings</span>
          </NavLink>
        </nav>

        <div className={styles.sidebarFooter}>
          <button
            type="button"
            className={`${styles.navItem} ${styles.logoutBtn}`}
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.menuBtn}
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <form className={styles.searchForm} onSubmit={handleSearchSubmit}>
              <Search size={16} className={styles.searchIcon} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search tickets by ID, title, or department..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
              />
            </form>
          </div>

          <div className={styles.topbarRight}>
            <div className={styles.dropdownWrap} ref={notifRef}>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  setProfileOpen(false);
                  if (next) fetchNotifications();
                }}
                aria-label="Notifications"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className={styles.notifBadge}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className={styles.dropdown}>
                  <div className={styles.dropdownHeader}>
                    <h4>Notifications ({unreadCount})</h4>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className={styles.markAllBtn}
                        onClick={markAllAsRead}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className={styles.notifList}>
                    {notifications.length === 0 ? (
                      <div className={styles.notifEmpty}>
                        You&apos;re all caught up! No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n._id}
                          type="button"
                          className={`${styles.notifItem} ${!n.isRead ? styles.notifUnread : ''}`}
                          onClick={() => handleNotificationClick(n)}
                        >
                          <span
                            className={`${styles.notifDot} ${n.isRead ? styles.notifDotRead : ''}`}
                          />
                          <div className={styles.notifContent}>
                            <div className={styles.notifMessage}>{n.message}</div>
                            <div className={styles.notifTime}>
                              {n.ticketId?.ticketCode ? `${n.ticketId.ticketCode} • ` : ''}
                              {timeAgo(n.createdAt)}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className={styles.dropdownWrap} ref={profileRef}>
              <button
                type="button"
                className={styles.profileTrigger}
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
              >
                <Avatar name={user?.name} src={user?.profileImage} size="sm" />
                <div className={styles.profileMeta}>
                  <span className={styles.profileName}>{user?.name}</span>
                  <span className={styles.profileRole}>{roleLabel(user?.role)}</span>
                </div>
                <ChevronDown size={15} color="#64748B" />
              </button>

              {profileOpen && (
                <div className={`${styles.dropdown} ${styles.profileDropdown}`}>
                  <div className={styles.menuList}>
                    <button
                      type="button"
                      className={styles.menuItem}
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/settings');
                      }}
                    >
                      <Settings size={16} />
                      Profile &amp; Settings
                    </button>
                    <button
                      type="button"
                      className={styles.menuItem}
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/my-tickets');
                      }}
                    >
                      <UserCheck size={16} />
                      My Tickets
                    </button>
                    <div className={styles.menuDivider} />
                    <button
                      type="button"
                      className={`${styles.menuItem} ${styles.logoutBtn}`}
                      onClick={handleLogout}
                    >
                      <LogOut size={16} />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
