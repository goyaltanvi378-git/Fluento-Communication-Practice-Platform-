import { Mic } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Logo({ to = '/', size = 20 }) {
  return (
    <Link to={to} className="logo" aria-label="Fluento home">
      <span className="logo-mark"><Mic size={size} /></span>
      <span>Flu<span className="grad-text">ento</span></span>
    </Link>
  );
}
