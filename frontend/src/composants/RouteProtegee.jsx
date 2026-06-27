import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

// Redirige vers /connexion si l'utilisateur n'est pas authentifie.
// Attend la fin du chargement initial pour eviter un flash de redirection.
export default function RouteProtegee({ children }) {
  const { utilisateur, chargement } = useAuth();

  if (chargement) return null;

  if (!utilisateur) {
    return <Navigate to="/connexion" replace />;
  }

  return children;
}
