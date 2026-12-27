import { getInitials } from '../utils/formatters';
import { getAssetUrl } from '../services/api';
import styles from './Avatar.module.css';

export default function Avatar({ name, src, size = 'md', className = '' }) {
  const sizeClass = styles[size] || styles.md;
  return (
    <div className={`${styles.avatar} ${sizeClass} ${className}`} title={name}>
      {src ? (
        <img src={getAssetUrl(src)} alt={name || 'User'} />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}
