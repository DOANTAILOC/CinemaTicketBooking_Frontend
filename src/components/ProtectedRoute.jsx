import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export default function ProtectedRoute({ children }) {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  
  if (!user || user.role !== 'ADMIN') {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }
  
  return children;
}
