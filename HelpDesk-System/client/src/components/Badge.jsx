import styles from './Badge.module.css';

export function StatusBadge({ status }) {
  const key = (status || '').toLowerCase().replace(/\s+/g, '-');
  return (
    <span className={`${styles.badge} ${styles[`status-${key}`] || styles.neutral}`}>
      <span className={styles.dot} />
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const key = (priority || '').toLowerCase();
  return (
    <span className={`${styles.badge} ${styles[`priority-${key}`] || styles.neutral}`}>
      {priority}
    </span>
  );
}

export function RoleBadge({ role }) {
  const labels = {
    admin: 'Admin',
    technician: 'Technician',
    employee: 'Employee',
  };
  return (
    <span className={`${styles.badge} ${styles[`role-${role}`] || styles.neutral}`}>
      {labels[role] || role}
    </span>
  );
}

export function CategoryBadge({ category }) {
  return <span className={`${styles.badge} ${styles.neutral}`}>{category}</span>;
}
