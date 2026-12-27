import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../services/api';
import styles from './AuthPages.module.css';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    try {
      setSubmitting(true);
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.name}!`);
      navigate(from, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setError('');
  };

  return (
    <AuthLayout>
      <div className={styles.heading}>
        <h2>Welcome back</h2>
        <p>Sign in to manage IT tickets and track support updates.</p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {error && <div className={styles.alertError}>{error}</div>}

        <div className="form-group">
          <label htmlFor="email" className="form-label">Work Email</label>
          <input
            id="email"
            type="email"
            className="form-input"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div className="form-group">
          <div className={styles.rowBetween}>
            <label htmlFor="password" className="form-label">Password</label>
            <Link to="/forgot-password" className={styles.link}>Forgot password?</Link>
          </div>
          <div className={styles.passwordWrap}>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              className="form-input"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              style={{ paddingRight: 40 }}
              required
            />
            <button
              type="button"
              className={styles.eyeBtn}
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
          {submitting ? 'Signing in...' : 'Sign In'}
          {!submitting && <ArrowRight size={17} />}
        </button>
      </form>

      <div className={styles.demoBox}>
        <div className={styles.demoLabel}>Demo Accounts</div>
        <div className={styles.demoGrid}>
          <button
            type="button"
            className={styles.demoBtn}
            onClick={() => fillDemo('admin@helpdesk.local')}
          >
            Admin
          </button>
          <button
            type="button"
            className={styles.demoBtn}
            onClick={() => fillDemo('tech@helpdesk.local')}
          >
            Technician
          </button>
          <button
            type="button"
            className={styles.demoBtn}
            onClick={() => fillDemo('employee@helpdesk.local')}
          >
            Employee
          </button>
        </div>
      </div>

      <p className={styles.footerText}>
        New employee?{' '}
        <Link to="/register" className={styles.link}>Create an account</Link>
      </p>
    </AuthLayout>
  );
}
