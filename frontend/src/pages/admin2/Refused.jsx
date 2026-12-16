import { Link } from 'react-router-dom';

export default function Refused() {
  return (
    <div style={{ padding: '40px 20px', textAlign: 'center' }}>
      <h1>Permission Denied</h1>
      <p>You don't have access to this page.</p>
      <Link to="/admin" style={{ color: '#4F2FB8', textDecoration: 'underline' }}>
        Back to home
      </Link>
    </div>
  );
}
