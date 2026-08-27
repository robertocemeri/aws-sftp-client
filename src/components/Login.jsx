import { useState } from 'react';

export default function Login({ onConnected }) {
  const [form, setForm] = useState({
    host: 's-d6cad3e644c64f29b.server.transfer.us-east-1.amazonaws.com',
    port: '22',
    username: 'Roberto',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await window.sftp.connect(form);
      if (result.success) {
        onConnected({ host: form.host, username: form.username });
      } else {
        setError(result.error || 'Connection failed');
      }
    } catch (err) {
      setError(err.message || 'Connection failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="login-icon">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 20h16a2 2 0 002-2V8a2 2 0 00-2-2h-7.93a2 2 0 01-1.66-.9l-.82-1.2A2 2 0 007.93 3H4a2 2 0 00-2 2v13a2 2 0 002 2z" />
              <path d="M12 10v6" />
              <path d="M9 13l3-3 3 3" />
            </svg>
          </div>
          <h1>S3 Transfer</h1>
          <p className="login-subtitle">Connect to AWS Transfer Family via SFTP</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group flex-grow">
              <label htmlFor="host">Host</label>
              <input
                id="host"
                name="host"
                type="text"
                placeholder="s-xxxxx.server.transfer.region.amazonaws.com"
                value={form.host}
                onChange={handleChange}
                required
                autoFocus
              />
            </div>
            <div className="form-group port-field">
              <label htmlFor="port">Port</label>
              <input
                id="port"
                name="port"
                type="text"
                value={form.port}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              name="username"
              type="text"
              placeholder="Username"
              value={form.username}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="Password"
              value={form.password}
              onChange={handleChange}
              required
            />
          </div>

          {error && <div className="error-message">{error}</div>}

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading ? (
              <span className="btn-loading">
                <span className="spinner" />
                Connecting...
              </span>
            ) : (
              'Connect'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
