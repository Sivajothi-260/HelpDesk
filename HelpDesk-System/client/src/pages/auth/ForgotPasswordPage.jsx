import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import api, { getErrorMessage } from '../../services/api';
import styles from './AuthPages.module.css';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    try {
      setSubmitting(true);
      const { data } = await api.post('/auth/forgot-password', { email: email.trim() });
      setResult(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className={styles.heading}>
        <h2>Forgot your password?</h2>
        <p>Enter your account email and we&apos;ll generate a password reset link.</p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {error && <div className={styles.alertError}>{error}</div>}
        {result && (
          <div className={styles.alertSuccess}>
            <p>{result.message}</p>
            {result.devResetToken && (
              <div className={styles.devTokenBox}>
                <strong>Reset Link:</strong>{' '}
                <Link
                  to={`/reset-password?token=${result.devResetToken}`}
                  className={styles.link}
                >
                  Open Reset Password Page
                </Link>
              </div>
            )}
          </div>
        )}

        <div className="form-group">
          <label htmlFor="email" className="form-label">Email Address</label>
          <input
            id="email"
            type="email"
            className="form-input"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
          {submitting ? 'Generating link...' : 'Send Reset Link'}
          {!submitting && <Mail size={16} />}
        </button>
      </form>

      <p className={styles.footerText}>
        <Link to="/login" className={styles.link} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <ArrowLeft size={14} /> Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
