// components/Navbar.jsx
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
      <Link to="/" className="text-xl font-bold text-brand-600">
        🩺 MediMind
      </Link>
      <div className="flex items-center gap-4 text-sm">
        {user ? (
          <>
            <Link to="/" className="hover:text-brand-600">Dashboard</Link>
            <Link to="/predict" className="hover:text-brand-600">Predict</Link>
            <Link to="/chat" className="hover:text-brand-600">Ask AI</Link>
            <span className="text-slate-500">Hi, {user.name}</span>
            <button
              onClick={handleLogout}
              className="px-3 py-1 rounded bg-slate-100 hover:bg-slate-200"
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="hover:text-brand-600">Login</Link>
            <Link
              to="/register"
              className="px-3 py-1 rounded bg-brand-600 text-white hover:bg-brand-700"
            >
              Sign up
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
