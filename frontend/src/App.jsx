import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext.jsx';
import RouteProtegee from './composants/RouteProtegee.jsx';
import RouteGerant from './composants/RouteGerant.jsx';
import Connexion from './pages/Connexion.jsx';
import Caisse from './pages/Caisse.jsx';
import Admin from './pages/Admin.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Route publique */}
          <Route path="/connexion" element={<Connexion />} />

          {/* Caisse : page principale après connexion */}
          <Route path="/" element={<RouteProtegee><Caisse /></RouteProtegee>} />
          <Route path="/caisse" element={<Navigate to="/" replace />} />

          {/* Route réservée au gérant et caissier */}
          <Route path="/admin" element={<RouteGerant><Admin /></RouteGerant>} />

          {/* Toute URL inconnue → caisse */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
