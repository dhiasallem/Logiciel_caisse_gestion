import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { Star, Eye, EyeOff, X, CheckCircle, KeyRound } from 'lucide-react';
import api from '../api.js';

const MARINE = '#0d1635';
const OR     = '#c9a84c';

export default function Connexion() {
  const { connexion } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const sessionExpiree = location.state?.raison === 'inactivite';

  const [login, setLogin]           = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur]         = useState('');
  const [enCours, setEnCours]       = useState(false);
  const [voirMDP, setVoirMDP]       = useState(false);
  const [mdpOublie, setMdpOublie]   = useState(false);

  // États du formulaire "mot de passe oublié"
  const [oLoginCible,   setOLoginCible]   = useState('');
  const [oNouveauMdp,   setONouveauMdp]   = useState('');
  const [oConfirmerMdp, setOConfirmerMdp] = useState('');
  const [oMdpGerant,    setOMdpGerant]    = useState('');
  const [oVoirNouv,     setOVoirNouv]     = useState(false);
  const [oVoirGerant,   setOVoirGerant]   = useState(false);
  const [oEnCours,      setOEnCours]      = useState(false);
  const [oErreur,       setOErreur]       = useState('');
  const [oSucces,       setOSucces]       = useState(false);

  async function handleReinitialiser(e) {
    e.preventDefault();
    setOErreur('');
    if (oNouveauMdp !== oConfirmerMdp) {
      setOErreur('Les deux mots de passe ne correspondent pas.');
      return;
    }
    if (oNouveauMdp.length < 6) {
      setOErreur('Le nouveau mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setOEnCours(true);
    try {
      await api.post('/auth/reinitialiser-mot-de-passe', {
        login:               oLoginCible,
        nouveau_mot_de_passe: oNouveauMdp,
        mot_de_passe_gerant:  oMdpGerant,
      });
      setOSucces(true);
      setTimeout(() => { setMdpOublie(false); setOSucces(false); setOLoginCible(''); setONouveauMdp(''); setOConfirmerMdp(''); setOMdpGerant(''); }, 2500);
    } catch (err) {
      setOErreur(err.response?.data?.erreur ?? 'Erreur lors de la réinitialisation.');
    } finally {
      setOEnCours(false);
    }
  }

  async function handleSoumission(e) {
    e.preventDefault();
    setErreur('');
    setEnCours(true);
    try {
      await connexion(login, motDePasse);
      navigate('/caisse', { replace: true });
    } catch (err) {
      if (err.response) {
        setErreur(err.response.data?.erreur ?? 'Identifiants incorrects.');
      } else {
        setErreur("Impossible de contacter le serveur. Vérifiez que l'API est démarrée.");
      }
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div style={s.page}>
      {/* Overlay sombre sur le fond photo */}
      <div style={s.overlay} />

      {/* Carte principale */}
      <div className="anim-pop" style={s.carte}>

        {/* ── Section marine – logo ── */}
        <div style={s.bandeauLogo}>
          <p style={s.surTitre}>VOTRE ESPACE PROFESSIONNEL</p>

          <img src="/logo.png" alt="Librairie ONS" style={s.logoImage} />

          <div style={s.dividerOr} />
        </div>

        {/* ── Section formulaire ── */}
        <div style={s.formeBloc}>
          <p style={s.titreConnexion}>Connexion</p>

          <form onSubmit={handleSoumission} style={s.formulaire}>

            {/* Login */}
            <label style={s.label}>Login</label>
            <div style={s.wrapChamp}>
              <input
                style={s.champ}
                type="text"
                value={login}
                onChange={e => setLogin(e.target.value)}
                autoComplete="username"
                autoFocus
                required
              />
              <Star size={15} color={MARINE} style={s.iconeChamp} fill={MARINE} />
            </div>

            {/* Mot de passe */}
            <label style={s.label}>Mot de passe</label>
            <div style={s.wrapChamp}>
              <input
                style={s.champ}
                type={voirMDP ? 'text' : 'password'}
                value={motDePasse}
                onChange={e => setMotDePasse(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                style={s.boutonOeil}
                onClick={() => setVoirMDP(v => !v)}
                tabIndex={-1}
              >
                {voirMDP
                  ? <EyeOff size={15} color={MARINE} />
                  : <Eye size={15} color={MARINE} />
                }
              </button>
            </div>

            {sessionExpiree && (
              <p style={s.avertissementSession}>
                ⏱ Session expirée après 30 min d'inactivité.
              </p>
            )}
            {erreur && <p className="anim-shake" style={s.erreur}>{erreur}</p>}

            {/* Bouton connexion */}
            <button style={s.boutonOr} type="submit" disabled={enCours}>
              {enCours ? 'Connexion…' : 'SE CONNECTER'}
            </button>

            {/* Lien mot de passe oublié */}
            <button type="button" style={s.lienOublie} onClick={() => setMdpOublie(true)}>
              Mot de passe oublié ?
            </button>
          </form>
        </div>
      </div>

      {/* ── Modal réinitialisation ── */}
      {mdpOublie && (
        <div style={s.overlayModal} onClick={() => setMdpOublie(false)}>
          <div className="anim-pop" style={s.modal} onClick={e => e.stopPropagation()}>

            <div style={s.modalEntete}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <KeyRound size={17} color={MARINE} />
                <span style={s.modalTitre}>Réinitialiser le mot de passe</span>
              </div>
              <button style={s.modalFermer} onClick={() => setMdpOublie(false)}><X size={17} /></button>
            </div>

            {oSucces ? (
              <div style={s.modalSucces}>
                <CheckCircle size={38} color="#27ae60" strokeWidth={1.5} />
                <p style={{ fontWeight: '700', color: '#1e8449', margin: 0 }}>Mot de passe réinitialisé !</p>
                <p style={{ fontSize: '0.8rem', color: '#aaa', margin: 0 }}>Vous pouvez maintenant vous connecter.</p>
              </div>
            ) : (
              <form onSubmit={handleReinitialiser} style={s.modalForme}>
                <p style={s.modalNote}>
                  Entrez votre login et un nouveau mot de passe.<br/>
                  Le <strong>mot de passe du gérant</strong> est requis pour autoriser la réinitialisation.
                </p>

                {[
                  { label: 'Votre login',            val: oLoginCible,   set: setOLoginCible,   type: 'text',     voir: null,        setVoir: null },
                  { label: 'Nouveau mot de passe',   val: oNouveauMdp,   set: setONouveauMdp,   type: oVoirNouv ? 'text' : 'password',   voir: oVoirNouv,   setVoir: setOVoirNouv },
                  { label: 'Confirmer',               val: oConfirmerMdp, set: setOConfirmerMdp, type: oVoirNouv ? 'text' : 'password',   voir: oVoirNouv,   setVoir: null },
                  { label: 'Mot de passe du gérant', val: oMdpGerant,    set: setOMdpGerant,    type: oVoirGerant ? 'text' : 'password', voir: oVoirGerant, setVoir: setOVoirGerant },
                ].map(({ label, val, set, type, voir, setVoir }) => (
                  <div key={label} style={s.champGroupe}>
                    <label style={s.modalLabel}>{label}</label>
                    <div style={s.wrapChamp}>
                      <input style={s.modalChamp} type={type} value={val}
                        onChange={e => set(e.target.value)} required />
                      {setVoir && (
                        <button type="button" style={s.boutonOeil} onClick={() => setVoir(v => !v)}>
                          {voir ? <EyeOff size={14} color="#aaa" /> : <Eye size={14} color="#aaa" />}
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {oErreur && <p className="anim-shake" style={s.erreur}>{oErreur}</p>}

                <button style={s.boutonOr} type="submit" disabled={oEnCours}>
                  {oEnCours ? 'Réinitialisation…' : 'RÉINITIALISER'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <div style={s.footer}>
        <p style={s.footerNom}>LIBRAIRIE ONS</p>
        <p style={s.footerSous}>Fournitures Scolaires · Cadeaux · Livres</p>
      </div>
    </div>
  );
}

const s = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '1.25rem',
    backgroundImage: 'url(/background.jpg)',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    // Fallback si pas d'image
    backgroundColor: '#2a3a5c',
    position: 'relative',
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(5, 10, 30, 0.55)',
    backdropFilter: 'blur(3px)',
    WebkitBackdropFilter: 'blur(3px)',
  },

  // ── Carte ──
  carte: {
    position: 'relative',
    zIndex: 1,
    backgroundColor: '#fff',
    borderRadius: '20px',
    boxShadow: '0 24px 80px rgba(0,0,0,0.5)',
    width: '100%',
    maxWidth: '370px',
    overflow: 'hidden',
  },

  // ── Bandeau marine ──
  bandeauLogo: {
    backgroundColor: '#fff',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '0.75rem 1.5rem 0',
  },
  surTitre: {
    fontSize: '0.65rem',
    fontWeight: '700',
    color: MARINE,
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    margin: '0 0 0.4rem',
  },
  logoImage: {
    width: '200px',
    height: '200px',
    objectFit: 'contain',
  },
  dividerOr: {
    width: '120px',
    height: '2px',
    backgroundColor: OR,
    borderRadius: '2px',
    margin: '0.1rem auto 0.4rem',
  },
  tagline: {
    fontSize: '0.63rem',
    fontWeight: '600',
    color: 'rgba(255,255,255,0.6)',
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    margin: '0 0 0.25rem',
  },

  // ── Formulaire ──
  formeBloc: {
    padding: '0.35rem 1.75rem 1.25rem',
  },
  titreConnexion: {
    textAlign: 'center',
    fontSize: '1.15rem',
    fontWeight: '800',
    color: MARINE,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    margin: '0 0 1.25rem',
  },
  formulaire: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.3rem',
  },
  label: {
    fontSize: '0.75rem',
    fontWeight: '700',
    color: '#666',
    textTransform: 'uppercase',
    letterSpacing: '0.07em',
    marginTop: '0.5rem',
  },
  wrapChamp: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  champ: {
    width: '100%',
    padding: '0.7rem 2.2rem 0.7rem 0.9rem',
    border: '1.5px solid #e8e8e8',
    borderRadius: '9px',
    fontSize: '0.95rem',
    color: MARINE,
    backgroundColor: '#f8f9fc',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.15s, box-shadow 0.15s',
  },
  iconeChamp: {
    position: 'absolute',
    right: '0.75rem',
    pointerEvents: 'none',
  },
  boutonOeil: {
    position: 'absolute',
    right: '0.65rem',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '0.2rem',
    display: 'flex',
    alignItems: 'center',
  },
  boutonOr: {
    marginTop: '1.25rem',
    padding: '0.85rem',
    background: `linear-gradient(135deg, #1a2f6e 0%, ${MARINE} 50%, #0a1228 100%)`,
    color: '#fff',
    border: 'none',
    borderRadius: '10px',
    fontSize: '0.9rem',
    cursor: 'pointer',
    fontWeight: '800',
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    boxShadow: '0 4px 18px rgba(13,22,53,0.35)',
    transition: 'opacity 0.15s, transform 0.1s',
  },

  avertissementSession: {
    color: '#7d6608',
    fontSize: '0.83rem',
    padding: '0.55rem 0.8rem',
    backgroundColor: '#fff8e1',
    border: '1px solid #f9ca24',
    borderRadius: '6px',
    textAlign: 'center',
    marginBottom: '0.25rem',
  },
  erreur: {
    color: '#c0392b',
    fontSize: '0.83rem',
    padding: '0.55rem 0.8rem',
    backgroundColor: '#fdecea',
    borderRadius: '7px',
    marginTop: '0.4rem',
  },

  lienOublie: {
    background: 'none', border: 'none', cursor: 'pointer',
    color: '#888', fontSize: '0.78rem', textAlign: 'center',
    marginTop: '0.6rem', textDecoration: 'underline',
    padding: 0, transition: 'color 0.15s',
  },

  // ── Modal réinitialisation ──
  overlayModal: {
    position: 'fixed', inset: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 2000,
  },
  modal: {
    backgroundColor: '#fff', borderRadius: '14px',
    boxShadow: '0 24px 60px rgba(0,0,0,0.4)',
    width: '100%', maxWidth: '400px', overflow: 'hidden',
  },
  modalEntete: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '1rem 1.25rem', backgroundColor: '#fafbfc',
    borderBottom: '1px solid #f0f0f0',
  },
  modalTitre: { fontSize: '0.95rem', fontWeight: '700', color: MARINE },
  modalFermer: {
    background: 'none', border: 'none', cursor: 'pointer',
    color: '#aaa', display: 'flex', alignItems: 'center',
  },
  modalForme: {
    padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem',
  },
  modalNote: {
    fontSize: '0.8rem', color: '#666', lineHeight: 1.5,
    backgroundColor: '#f8f9fc', borderRadius: '8px',
    padding: '0.65rem 0.85rem', margin: 0,
  },
  champGroupe: { display: 'flex', flexDirection: 'column', gap: '0.25rem' },
  modalLabel: {
    fontSize: '0.73rem', fontWeight: '700', color: '#555',
    textTransform: 'uppercase', letterSpacing: '0.05em',
  },
  modalChamp: {
    width: '100%', padding: '0.65rem 2.2rem 0.65rem 0.85rem',
    border: '1.5px solid #e0e0e0', borderRadius: '8px',
    fontSize: '0.9rem', color: MARINE, outline: 'none',
    boxSizing: 'border-box', backgroundColor: '#f8f9fc',
  },
  modalSucces: {
    padding: '2rem', display: 'flex', flexDirection: 'column',
    alignItems: 'center', gap: '0.6rem', textAlign: 'center',
  },

  // ── Actions secondaires ──
  actionsSecondaires: {
    display: 'flex',
    justifyContent: 'center',
    gap: '1.5rem',
    marginTop: '1.1rem',
    paddingTop: '0.9rem',
    borderTop: '1px solid #f0f0f0',
  },
  boutonAction: {
    background: 'none',
    border: '1px solid #e8e8e8',
    borderRadius: '8px',
    padding: '0.4rem 0.85rem',
    cursor: 'pointer',
    fontSize: '0.78rem',
    color: MARINE,
    fontWeight: '600',
    display: 'flex',
    alignItems: 'center',
    gap: '0.35rem',
  },

  // ── Footer ──
  footer: {
    position: 'relative',
    zIndex: 1,
    textAlign: 'center',
  },
  footerNom: {
    fontSize: '0.8rem',
    fontWeight: '800',
    color: 'rgba(255,255,255,0.9)',
    letterSpacing: '0.15em',
    margin: '0 0 0.2rem',
  },
  footerSous: {
    fontSize: '0.7rem',
    color: 'rgba(255,255,255,0.5)',
    letterSpacing: '0.06em',
    margin: 0,
  },
};
