import styles from './StatCard.module.css';

export default function StatCard({ label, value, icon: Icon, tone = 'blue', subtext, onClick }) {
  return (
    <div
      className={`${styles.card} ${onClick ? styles.clickable : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
    >
      <div className={styles.top}>
        <div>
          <div className={styles.label}>{label}</div>
          <div className={styles.value}>{value}</div>
        </div>
        {Icon && (
          <div className={`${styles.iconBox} ${styles[tone] || styles.blue}`}>
            <Icon size={20} />
          </div>
        )}
      </div>
      {subtext && <div className={styles.subtext}>{subtext}</div>}
    </div>
  );
}
