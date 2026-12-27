import styles from './Spinner.module.css';

export default function Spinner({ label = 'Loading...', fullScreen = false, size = 'md' }) {
  return (
    <div className={`${styles.wrap} ${fullScreen ? styles.fullScreen : ''}`}>
      <div className={`${styles.spinner} ${size === 'sm' ? styles.sm : ''}`} />
      {label && <span>{label}</span>}
    </div>
  );
}
