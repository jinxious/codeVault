import React, { useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import { BrandMark } from './BrandMark';

export default function Register({ onRegisterSuccess, onSwitchToLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !password || !confirmPassword) {
      setError('Fill in all fields');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || 'Registration failed');
      }

      localStorage.setItem('vault_token', data.token);
      localStorage.setItem('vault_user_email', data.email);
      onRegisterSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-left">
        <div className="brand-row" style={{ padding: 0 }}>
          <BrandMark />
          <span className="brand-name">Code Nest</span>
        </div>

        <div className="auth-hero-copy">
          <h1>Your code snippets, versioned and explained in plain Hinglish</h1>
          <p>
            Keep algorithms, backend utilities, and textbook photos in one quiet workspace with automatic revision snapshots.
          </p>
        </div>

        <div className="code-well" style={{ maxHeight: 'none' }}>
          <div className="code-gutter">{'1\n2\n3\n4\n5'}</div>
          <pre className="code-body">
            <code>
              <span className="token keyword">def</span>{' '}
              <span className="token function">binary_search</span>(nums, target):{'\n'}
              {'    '}lo, hi = <span className="token number">0</span>,{' '}
              <span className="token function">len</span>(nums) -{' '}
              <span className="token number">1</span>{'\n'}
              {'    '}
              <span className="token keyword">while</span> lo &lt;= hi:{'\n'}
              {'        '}mid = lo + (hi - lo) // <span className="token number">2</span>{'\n'}
              {'        '}
              <span className="token keyword">if</span> nums[mid] == target:{' '}
              <span className="token keyword">return</span> mid
            </code>
          </pre>
        </div>
      </div>

      <div className="auth-right">
        <div className="auth-box">
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 500, marginBottom: '4px' }}>
              Create an account
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Start your Code Nest library in seconds
            </p>
          </div>

          {error && <div className="error-banner" style={{ marginBottom: 0 }}>{error}</div>}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="field">
              <label className="field-label">Email</label>
              <div className="field-input-icon-wrap">
                <span className="field-input-icon">
                  <Mail size={16} strokeWidth={1.5} />
                </span>
                <input
                  type="email"
                  className="field-input has-icon"
                  placeholder="student@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label">Password</label>
              <div className="field-input-icon-wrap">
                <span className="field-input-icon">
                  <Lock size={16} strokeWidth={1.5} />
                </span>
                <input
                  type="password"
                  className="field-input has-icon"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label">Confirm password</label>
              <div className="field-input-icon-wrap">
                <span className="field-input-icon">
                  <Lock size={16} strokeWidth={1.5} />
                </span>
                <input
                  type="password"
                  className="field-input has-icon"
                  placeholder="Repeat password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', height: '40px', marginTop: '4px' }}
              disabled={loading}
            >
              {loading ? 'Creating account' : 'Create account'}
            </button>
          </form>

          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', textAlign: 'center' }}>
            Already have an account?{' '}
            <button type="button" onClick={onSwitchToLogin} className="auth-switch-link">
              Sign in
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
