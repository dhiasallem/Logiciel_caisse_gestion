import { useAuth } from '../auth/AuthContext.jsx';
import { useNavigate } from 'react-router-dom';

const TEAL   = '#0d1635';
const ORANGE = '#c9a84c';

const LABELS_ROLE = {
  gerant:   'Gérant',
  caissier: 'Caissier',
  vendeur:  'Vendeur',
};

export default function Accueil() {
  const { utilisateur, deconnexion } = useAuth();
  const navigate = useNavigate();

  function handleDeconnexion() {
    deconnexion();
    navigate('/connexion', { replace: true });
  }

  const roleLabel = LABELS_ROLE[utilisateur?.role] ?? utilisateur?.role;

  return (
    <div style={s.page}>
      <div style={s.carte}>

        {/* Logo ONS */}
        <div style={s.logoBloc}>
          <div style={s.logoONS}>ONS</div>
          <p style={s.logoTagline}>Livres · Cadeaux · Fournitures Scolaires</p>
          <div style={s.divider} />
        </div>

        {/* Bienvenue */}
        <p style={s.bienvenue}>
          Bonjour <strong>{utilisateur?.login}</strong>
          <span style={s.badge}>{roleLabel}</span>
        </p>

        {/* Modules selon le rôle */}
        <div style={s.modules}>
          {/* Caisse — tous les rôles */}
          <button style={s.boutonModule} onClick={() => navigate('/caisse')}>
            <span style={s.moduleIcone}>🛒</span>
            <span>Caisse</span>
          </button>

          {/* Clients & Crédit — caissier uniquement */}
          {utilisateur?.role === 'caissier' && (
            <button style={{ ...s.boutonModule, backgroundColor: '#0a8fa8' }} onClick={() => navigate('/admin')}>
              <span style={s.moduleIcone}>👥</span>
              <span>Clients &amp; Crédit</span>
            </button>
          )}

          {/* Administration complète — gérant uniquement */}
          {utilisateur?.role === 'gerant' && (
            <button style={{ ...s.boutonModule, backgroundColor: '#0a5f77' }} onClick={() => navigate('/admin')}>
              <span style={s.moduleIcone}>⚙</span>
              <span>Administration</span>
            </button>
          )}
        </div>

        <button style={s.boutonDeconnexion} onClick={handleDeconnexion}>
          Déconnexion
        </button>
      </div>
    </div>
  );
}

const s = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #e8f4f8 0%, #f0f2f5 50%, #fef3ec 100%)',
  },
  carte: {
    backgroundColor: '#fff',
    padding: '2.5rem',
    borderRadius: '14px',
    boxShadow: '0 4px 24px rgba(13,122,150,0.13)',
    width: '100%',
    maxWidth: '420px',
    textAlign: 'center',
  },
  logoBloc: { marginBottom: '1.5rem' },
  logoONS: {
    fontSize: '2.6rem',
    fontWeight: '900',
    color: TEAL,
    letterSpacing: '0.15em',
    lineHeight: 1,
    marginBottom: '0.35rem',
  },
  logoTagline: {
    fontSize: '0.7rem',
    fontWeight: '700',
    color: '#555',
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    margin: '0 0 0.75rem',
  },
  divider: {
    width: '40px',
    height: '3px',
    backgroundColor: ORANGE,
    borderRadius: '2px',
    margin: '0 auto',
  },
  bienvenue: {
    fontSize: '1.05rem',
    color: '#333',
    marginBottom: '1.75rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    flexWrap: 'wrap',
  },
  badge: {
    display: 'inline-block',
    backgroundColor: TEAL,
    color: '#fff',
    fontSize: '0.72rem',
    fontWeight: '700',
    padding: '0.2rem 0.65rem',
    borderRadius: '12px',
    verticalAlign: 'middle',
  },
  modules: { display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '2rem' },
  boutonModule: {
    padding: '0.95rem',
    backgroundColor: TEAL,
    color: '#fff',
    border: 'none',
    borderRadius: '9px',
    fontSize: '1rem',
    fontWeight: '700',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.6rem',
  },
  moduleIcone: { fontSize: '1.2rem' },
  boutonDeconnexion: {
    padding: '0.6rem 1.5rem',
    backgroundColor: 'transparent',
    color: '#c0392b',
    border: '1px solid #c0392b',
    borderRadius: '6px',
    fontSize: '0.9rem',
    cursor: 'pointer',
    fontWeight: '600',
  },
};
