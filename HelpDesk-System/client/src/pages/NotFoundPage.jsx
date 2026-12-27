import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import EmptyState from '../components/EmptyState';

export default function NotFoundPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC' }}>
      <EmptyState
        icon={Compass}
        title="404 — Page Not Found"
        description="The page you're looking for doesn't exist or may have been moved."
        action={
          <Link to="/dashboard" className="btn btn-primary">
            Return to Dashboard
          </Link>
        }
      />
    </div>
  );
}
