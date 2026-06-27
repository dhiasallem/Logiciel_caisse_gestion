import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

// Autorise gerant et caissier. Redirige les autres vers /.
export default function RouteGerant({ children }) {
  const { utilisateur, chargement } = useAuth();

  if (chargement) return null;

  if (!utilisateur) return <Navigate to="/connexion" replace />;

  if (!['gerant', 'caissier'].includes(utilisateur.role)) return <Navigate to="/" replace />;

  return children;
}
