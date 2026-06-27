import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api.js';

const DELAI_INACTIVITE_MS = 30 * 60 * 1000; // 30 minutes
const AVERTISSEMENT_MS    =  5 * 60 * 1000; // avertir 5 min avant

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [utilisateur, setUtilisateur]     = useState(null);
  const [chargement, setChargement]       = useState(true);
  const [avertissement, setAvertissement] = useState(false); // popup "5 min restantes"
  const navigate   = useNavigate();
  const timerExp   = useRef(null); // timer déconnexion
  const timerAvt   = useRef(null); // timer avertissement

  // Au demarrage : restaurer la session depuis localStorage
  useEffect(() => {
    const jeton = localStorage.getItem('jeton');
    const utilisateurSauvegarde = localStorage.getItem('utilisateur');
    if (jeton && utilisateurSauvegarde) {
      setUtilisateur(JSON.parse(utilisateurSauvegarde));
    }
    setChargement(false);
  }, []);

  function deconnexion(raison) {
    clearTimeout(timerExp.current);
    clearTimeout(timerAvt.current);
    localStorage.removeItem('jeton');
    localStorage.removeItem('utilisateur');
    setUtilisateur(null);
    setAvertissement(false);
    if (raison) {
      navigate('/connexion', { state: { raison } });
    }
  }

  // Relancer les deux timers à chaque activité détectée
  const reinitialiserTimer = useCallback(() => {
    if (!localStorage.getItem('jeton')) return;
    setAvertissement(false);
    clearTimeout(timerExp.current);
    clearTimeout(timerAvt.current);

    // Avertissement 5 min avant l'expiration
    timerAvt.current = setTimeout(() => {
      setAvertissement(true);
    }, DELAI_INACTIVITE_MS - AVERTISSEMENT_MS);

    // Déconnexion automatique
    timerExp.current = setTimeout(() => {
      deconnexion('inactivite');
    }, DELAI_INACTIVITE_MS);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Attacher/détacher les écouteurs d'activité quand la session change
  useEffect(() => {
    if (!utilisateur) {
      clearTimeout(timerExp.current);
      clearTimeout(timerAvt.current);
      setAvertissement(false);
      return;
    }

    const evenements = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'];
    evenements.forEach(ev => window.addEventListener(ev, reinitialiserTimer, { passive: true }));
    reinitialiserTimer(); // démarrer immédiatement à la connexion

    return () => {
      evenements.forEach(ev => window.removeEventListener(ev, reinitialiserTimer));
      clearTimeout(timerExp.current);
      clearTimeout(timerAvt.current);
    };
  }, [utilisateur, reinitialiserTimer]);

  async function connexion(login, mot_de_passe) {
    const reponse = await api.post('/auth/login', { login, mot_de_passe });
    const { jeton, utilisateur: infos } = reponse.data;
    localStorage.setItem('jeton', jeton);
    localStorage.setItem('utilisateur', JSON.stringify(infos));
    setUtilisateur(infos);
    return infos;
  }

  return (
    <AuthContext.Provider value={{ utilisateur, chargement, connexion, deconnexion, avertissement, reinitialiserTimer }}>
      {/* Popup avertissement inactivité */}
      {avertissement && (
        <div style={s.overlay}>
          <div style={s.popup}>
            <p style={s.popupIcone}>⏱</p>
            <p style={s.popupTitre}>Session bientôt expirée</p>
            <p style={s.popupTexte}>
              Vous serez déconnecté dans <strong>5 minutes</strong> en raison d'inactivité.
            </p>
            <button style={s.boutonContinuer} onClick={reinitialiserTimer}>
              Continuer la session
            </button>
          </div>
        </div>
      )}
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

const s = {
  overlay: {
    position: 'fixed', inset: 0, zIndex: 9999,
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  popup: {
    backgroundColor: '#fff', borderRadius: '14px',
    padding: '2rem 2.5rem', textAlign: 'center',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
    maxWidth: '360px', width: '90%',
  },
  popupIcone: { fontSize: '2.5rem', margin: '0 0 0.5rem' },
  popupTitre: { fontSize: '1.1rem', fontWeight: '800', color: '#1a1a2e', margin: '0 0 0.5rem' },
  popupTexte:  { fontSize: '0.9rem', color: '#555', lineHeight: 1.6, margin: '0 0 1.25rem' },
  boutonContinuer: {
    padding: '0.65rem 2rem', backgroundColor: '#0d1635',
    color: '#fff', border: 'none', borderRadius: '8px',
    cursor: 'pointer', fontWeight: '700', fontSize: '0.95rem',
    width: '100%',
  },
};
