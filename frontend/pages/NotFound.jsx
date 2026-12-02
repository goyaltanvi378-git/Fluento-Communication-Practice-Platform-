import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="auth-wrap">
      <div className="glass center col" style={{ alignItems: 'center', padding: '3rem 2rem', maxWidth: 460 }}>
        <div className="stat-value grad-text" style={{ fontSize: '4.5rem' }}>404</div>
        <h2>Page not found</h2>
        <p className="muted">The page you are looking for does not exist or was moved.</p>
        <Link to="/" className="btn btn-primary"><Home size={16} /> Back to home</Link>
      </div>
    </div>
  );
}
