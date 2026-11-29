import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="not-found">
      <h1>404</h1>
      <p className="muted">This page does not exist.</p>
      <Link to="/" className="button primary">Go to MediCore</Link>
    </div>
  );
}
