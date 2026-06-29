import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Gates a route behind authentication (and optionally specific roles).
 * - While the session is being restored, renders nothing (avoids flicker).
 * - Unauthenticated → redirect to /login, remembering where we came from.
 * - Authenticated but wrong role → redirect to the dashboard home.
 */
export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return null;

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (roles && roles.length && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
