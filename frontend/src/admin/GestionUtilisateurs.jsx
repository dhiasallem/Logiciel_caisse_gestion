import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import {
  UserPlus, Pencil, KeyRound, UserX, UserCheck, X, Eye, EyeOff, CheckCircle,
} from 'lucide-react';
import api from '../api.js';

const MARINE = '#0d1635';
const OR     = '#c9a84c';

const ROLES = [
  { valeur: 'caissier', label: 'Caissier' },
  { valeur: 'gerant',   label: 'Gérant'   },
];

function badgeRole(role) {
  const estGerant = role === 'gerant';
  return (
    <span style={{
      display: 'inline-block',
      padding: '0.18rem 0.65rem',
      borderRadius: '20px',
      fontSize: '0.75rem',
      fontWeight: '700',
      background: estGerant ? MARINE : '#e8f0fe',
      color: estGerant ? '#fff' : '#1a3a8f',
      letterSpacing: '0.04em',
    }}>
      {estGerant ? 'Gérant' : 'Caissier'}
    </span>
  );
}

// ── Modal ajout / modification ──────────────────────────────────────────────
function ModalUtilisateur({ utilisateur: cible, onFermer, onSauvegarde }) {
  const estNouvel = !cible;

  const [nom,       setNom]       = useState(cible?.nom   ?? '');
  const [login,     setLogin]     = useState(cible?.login ?? '');
  const [role,      setRole]      = useState(cible?.role  ?? 'caissier');
  const [mdp,       setMdp]       = useState('');
  const [voirMdp,   setVoirMdp]   = useState(false);
  const [enCours,   setEnCours]   = useState(false);
  const [erreur,    setErreur]    = useState('');

  async function handleSoumission(e) {
    e.preventDefault();
    setErreur('');
    setEnCours(true);
    try {
      if (estNouvel) {
        const { data } = await api.post('/utilisateurs', { nom, login, mot_de_passe: mdp, role });
        onSauvegarde(data, 'cree');
      } else {
        const { data } = await api.put(`/utilisateurs/${cible.id}`, { nom, login, role });
        onSauvegarde(data, 'modifie');
      }
      onFermer();
    } catch (err) {
      setErreur(err.response?.data?.erreur ?? 'Erreur inattendue.');
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div style={s.overlay} onClick={onFermer}>
      <div className="anim-pop" style={s.modal} onClick={e => e.stopPropagation()}>
        <div style={s.modalEntete}>
          <span style={s.modalTitre}>
            {estNouvel ? 'Ajouter un utilisateur' : 'Modifier l\'utilisateur'}
          </span>
          <button style={s.boutonFermer} onClick={onFermer}><X size={17} /></button>
        </div>

        <form onSubmit={handleSoumission} style={s.modalCorps}>
          <div style={s.champGroupe}>
            <label style={s.label}>Nom complet</label>
            <input style={s.champ} value={nom} onChange={e => setNom(e.target.value)}
              placeholder="Ex : Ahmed Ben Ali" required />
          </div>

          <div style={s.champGroupe}>
            <label style={s.label}>Login</label>
            <input style={s.champ} value={login} onChange={e => setLogin(e.target.value)}
              placeholder="Ex : ahmed" required autoComplete="off" />
          </div>

          <div style={s.champGroupe}>
            <label style={s.label}>Rôle</label>
            <select style={s.champ} value={role} onChange={e => setRole(e.target.value)}>
              {ROLES.map(r => (
                <option key={r.valeur} value={r.valeur}>{r.label}</option>
              ))}
            </select>
          </div>

          {estNouvel && (
            <div style={s.champGroupe}>
              <label style={s.label}>Mot de passe (min. 6 caractères)</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input style={s.champ} type={voirMdp ? 'text' : 'password'}
                  value={mdp} onChange={e => setMdp(e.target.value)}
                  placeholder="••••••••" required autoComplete="new-password" />
                <button type="button" style={s.oeil} onClick={() => setVoirMdp(v => !v)}>
                  {voirMdp ? <EyeOff size={15} color="#aaa" /> : <Eye size={15} color="#aaa" />}
                </button>
              </div>
            </div>
          )}

          {erreur && <p className="anim-shake" style={s.erreur}>{erreur}</p>}

          <div style={s.actions}>
            <button type="button" style={s.boutonAnnuler} onClick={onFermer}>Annuler</button>
            <button type="submit"  style={s.boutonValider} disabled={enCours}>
              {enCours ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Modal réinitialisation MDP ───────────────────────────────────────────────
function ModalResetMdp({ cible, onFermer, onSucces }) {
  const [mdp,     setMdp]     = useState('');
  const [voir,    setVoir]    = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur,  setErreur]  = useState('');
  const [succes,  setSucces]  = useState(false);

  async function handleSoumission(e) {
    e.preventDefault();
    if (mdp.length < 6) { setErreur('Minimum 6 caractères.'); return; }
    setEnCours(true);
    try {
      await api.put(`/utilisateurs/${cible.id}/reinitialiser-mdp`, { nouveau_mot_de_passe: mdp });
      setSucces(true);
      setTimeout(() => { onSucces(); onFermer(); }, 1800);
    } catch (err) {
      setErreur(err.response?.data?.erreur ?? 'Erreur inattendue.');
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div style={s.overlay} onClick={onFermer}>
      <div className="anim-pop" style={s.modal} onClick={e => e.stopPropagation()}>
        <div style={s.modalEntete}>
          <span style={s.modalTitre}>Réinitialiser le mot de passe</span>
          <button style={s.boutonFermer} onClick={onFermer}><X size={17} /></button>
        </div>

        {succes ? (
          <div style={s.blocSucces}>
            <CheckCircle size={36} color="#27ae60" strokeWidth={1.5} />
            <p style={{ fontWeight: '700', color: '#1e8449', margin: 0 }}>Mot de passe réinitialisé !</p>
          </div>
        ) : (
          <form onSubmit={handleSoumission} style={s.modalCorps}>
            <p style={s.note}>
              Nouveau mot de passe pour <strong>{cible.nom}</strong> ({cible.login})
            </p>
            <div style={s.champGroupe}>
              <label style={s.label}>Nouveau mot de passe</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input style={s.champ} type={voir ? 'text' : 'password'}
                  value={mdp} onChange={e => setMdp(e.target.value)}
                  placeholder="Min. 6 caractères" required autoFocus autoComplete="new-password" />
                <button type="button" style={s.oeil} onClick={() => setVoir(v => !v)}>
                  {voir ? <EyeOff size={15} color="#aaa" /> : <Eye size={15} color="#aaa" />}
                </button>
              </div>
            </div>

            {erreur && <p className="anim-shake" style={s.erreur}>{erreur}</p>}

            <div style={s.actions}>
              <button type="button" style={s.boutonAnnuler} onClick={onFermer}>Annuler</button>
              <button type="submit"  style={s.boutonValider} disabled={enCours}>
                {enCours ? 'Enregistrement…' : 'Confirmer'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ── Composant principal ──────────────────────────────────────────────────────
export default function GestionUtilisateurs() {
  const { utilisateur: moi } = useAuth();

  const [liste,      setListe]      = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreurPage, setErreurPage] = useState('');

  const [modalAjout,  setModalAjout]  = useState(false);
  const [modalEdit,   setModalEdit]   = useState(null);  // utilisateur cible
  const [modalMdp,    setModalMdp]    = useState(null);  // utilisateur cible
  const [actionEnCours, setActionEnCours] = useState(null); // id en cours

  const charger = useCallback(async () => {
    setChargement(true);
    setErreurPage('');
    try {
      const { data } = await api.get('/utilisateurs');
      setListe(data);
    } catch (err) {
      setErreurPage(err.response?.data?.erreur ?? 'Impossible de charger les utilisateurs.');
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  function onSauvegarde(utilisateurMaj, action) {
    if (action === 'cree') {
      setListe(prev => [...prev, utilisateurMaj]);
    } else {
      setListe(prev => prev.map(u => u.id === utilisateurMaj.id ? utilisateurMaj : u));
    }
  }

  async function toggleActif(utilisateur) {
    setActionEnCours(utilisateur.id);
    try {
      const route = utilisateur.actif ? 'desactiver' : 'reactiver';
      await api.put(`/utilisateurs/${utilisateur.id}/${route}`);
      setListe(prev => prev.map(u =>
        u.id === utilisateur.id ? { ...u, actif: !u.actif } : u
      ));
    } catch (err) {
      alert(err.response?.data?.erreur ?? 'Erreur inattendue.');
    } finally {
      setActionEnCours(null);
    }
  }

  const actifs   = liste.filter(u => u.actif);
  const inactifs = liste.filter(u => !u.actif);

  return (
    <div style={s.page}>
      {/* ── Modals ── */}
      {modalAjout && (
        <ModalUtilisateur
          utilisateur={null}
          onFermer={() => setModalAjout(false)}
          onSauvegarde={onSauvegarde}
        />
      )}
      {modalEdit && (
        <ModalUtilisateur
          utilisateur={modalEdit}
          onFermer={() => setModalEdit(null)}
          onSauvegarde={onSauvegarde}
        />
      )}
      {modalMdp && (
        <ModalResetMdp
          cible={modalMdp}
          onFermer={() => setModalMdp(null)}
          onSucces={() => {}}
        />
      )}

      {/* ── En-tête ── */}
      <div style={s.entete}>
        <div>
          <h2 style={s.titre}>Gestion des utilisateurs</h2>
          <p style={s.sousTitre}>{actifs.length} compte{actifs.length > 1 ? 's' : ''} actif{actifs.length > 1 ? 's' : ''}</p>
        </div>
        <button style={s.boutonAjouter} onClick={() => setModalAjout(true)}>
          <UserPlus size={16} /> Ajouter un utilisateur
        </button>
      </div>

      {erreurPage && <p style={s.erreur}>{erreurPage}</p>}

      {chargement ? (
        <p style={s.chargement}>Chargement…</p>
      ) : (
        <>
          {/* ── Tableau comptes actifs ── */}
          <div style={s.carte}>
            <table style={s.tableau}>
              <thead>
                <tr>
                  <th style={s.th}>Nom</th>
                  <th style={s.th}>Login</th>
                  <th style={s.th}>Rôle</th>
                  <th style={{ ...s.th, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {actifs.map(u => (
                  <tr key={u.id} style={s.tr}>
                    <td style={s.td}>
                      <span style={s.nom}>{u.nom}</span>
                      {u.id === moi?.id && (
                        <span style={s.badgeMoi}>moi</span>
                      )}
                    </td>
                    <td style={{ ...s.td, fontFamily: 'monospace', fontSize: '0.9rem', color: '#555' }}>
                      {u.login}
                    </td>
                    <td style={s.td}>{badgeRole(u.role)}</td>
                    <td style={{ ...s.td, textAlign: 'right' }}>
                      <div style={s.groupeActions}>
                        <button
                          style={s.boutonAction}
                          title="Modifier"
                          onClick={() => setModalEdit(u)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          style={s.boutonAction}
                          title="Réinitialiser le mot de passe"
                          onClick={() => setModalMdp(u)}
                        >
                          <KeyRound size={14} />
                        </button>
                        {u.id !== moi?.id && (
                          <button
                            style={{ ...s.boutonAction, ...s.boutonDanger }}
                            title="Désactiver"
                            disabled={actionEnCours === u.id}
                            onClick={() => toggleActif(u)}
                          >
                            <UserX size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {actifs.length === 0 && (
                  <tr><td colSpan={4} style={s.vide}>Aucun utilisateur actif.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* ── Comptes désactivés ── */}
          {inactifs.length > 0 && (
            <>
              <h3 style={s.sousTitreSection}>Comptes désactivés</h3>
              <div style={s.carte}>
                <table style={s.tableau}>
                  <tbody>
                    {inactifs.map(u => (
                      <tr key={u.id} style={{ ...s.tr, opacity: 0.55 }}>
                        <td style={s.td}><span style={s.nom}>{u.nom}</span></td>
                        <td style={{ ...s.td, fontFamily: 'monospace', fontSize: '0.9rem' }}>{u.login}</td>
                        <td style={s.td}>{badgeRole(u.role)}</td>
                        <td style={{ ...s.td, textAlign: 'right' }}>
                          <button
                            style={{ ...s.boutonAction, ...s.boutonSucces }}
                            title="Réactiver"
                            disabled={actionEnCours === u.id}
                            onClick={() => toggleActif(u)}
                          >
                            <UserCheck size={14} /> Réactiver
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

const s = {
  page: { display: 'flex', flexDirection: 'column', gap: '1rem' },

  entete: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
    flexWrap: 'wrap', gap: '0.75rem',
  },
  titre:       { fontSize: '1.2rem', fontWeight: '800', color: MARINE, margin: 0 },
  sousTitre:   { fontSize: '0.82rem', color: '#888', margin: '0.2rem 0 0' },
  sousTitreSection: { fontSize: '0.88rem', fontWeight: '700', color: '#999', margin: '0.5rem 0 0' },

  boutonAjouter: {
    display: 'inline-flex', alignItems: 'center', gap: '0.45rem',
    padding: '0.55rem 1.1rem',
    background: MARINE, color: '#fff',
    border: 'none', borderRadius: '8px',
    fontSize: '0.88rem', fontWeight: '700', cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(13,22,53,0.2)',
  },

  carte: {
    backgroundColor: '#fff', borderRadius: '12px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.06)', overflow: 'hidden',
  },

  tableau: { width: '100%', borderCollapse: 'collapse' },
  th: {
    padding: '0.75rem 1rem', textAlign: 'left',
    fontSize: '0.72rem', fontWeight: '700', color: '#999',
    textTransform: 'uppercase', letterSpacing: '0.06em',
    borderBottom: '2px solid #f0f0f0', backgroundColor: '#fafbfc',
  },
  tr: { borderBottom: '1px solid #f5f5f5', transition: 'background 0.1s' },
  td: { padding: '0.85rem 1rem', verticalAlign: 'middle' },

  nom:      { fontWeight: '600', color: MARINE, fontSize: '0.93rem' },
  badgeMoi: {
    marginLeft: '0.5rem', fontSize: '0.68rem', fontWeight: '700',
    backgroundColor: '#e8f5e9', color: '#27ae60',
    padding: '0.1rem 0.45rem', borderRadius: '10px',
  },

  groupeActions: { display: 'flex', justifyContent: 'flex-end', gap: '0.4rem' },
  boutonAction: {
    display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
    padding: '0.35rem 0.6rem',
    background: '#f5f5f5', border: '1px solid #e8e8e8',
    borderRadius: '6px', cursor: 'pointer',
    fontSize: '0.8rem', color: '#444',
  },
  boutonDanger: { color: '#c0392b', background: '#fdecea', borderColor: '#f5c6c0' },
  boutonSucces: { color: '#27ae60', background: '#e8f5e9', borderColor: '#b2dfdb' },

  vide:      { textAlign: 'center', padding: '2rem', color: '#bbb', fontSize: '0.9rem' },
  chargement: { textAlign: 'center', padding: '2rem', color: '#aaa' },
  erreur:    { padding: '0.65rem 0.9rem', backgroundColor: '#fdecea', color: '#c0392b', borderRadius: '8px', fontSize: '0.85rem' },

  // ── Modals ──
  overlay: {
    position: 'fixed', inset: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 3000,
  },
  modal: {
    backgroundColor: '#fff', borderRadius: '14px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
    width: '100%', maxWidth: '420px', overflow: 'hidden',
  },
  modalEntete: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '1rem 1.25rem', backgroundColor: '#fafbfc',
    borderBottom: '1px solid #f0f0f0',
  },
  modalTitre:  { fontSize: '0.95rem', fontWeight: '700', color: MARINE },
  boutonFermer: {
    background: 'none', border: 'none', cursor: 'pointer',
    color: '#aaa', display: 'flex', alignItems: 'center',
  },
  modalCorps: {
    padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem',
  },

  champGroupe: { display: 'flex', flexDirection: 'column', gap: '0.3rem' },
  label: {
    fontSize: '0.73rem', fontWeight: '700', color: '#666',
    textTransform: 'uppercase', letterSpacing: '0.05em',
  },
  champ: {
    width: '100%', padding: '0.65rem 0.85rem',
    border: '1.5px solid #e0e0e0', borderRadius: '8px',
    fontSize: '0.92rem', color: MARINE, outline: 'none',
    boxSizing: 'border-box', backgroundColor: '#f8f9fc',
  },
  oeil: {
    position: 'absolute', right: '0.7rem',
    background: 'none', border: 'none', cursor: 'pointer',
    display: 'flex', alignItems: 'center', padding: 0,
  },

  note: {
    fontSize: '0.83rem', color: '#666', lineHeight: 1.5,
    backgroundColor: '#f8f9fc', borderRadius: '8px',
    padding: '0.65rem 0.85rem', margin: 0,
  },

  actions: { display: 'flex', gap: '0.75rem', marginTop: '0.25rem' },
  boutonAnnuler: {
    flex: 1, padding: '0.7rem',
    backgroundColor: '#f5f5f5', color: '#555',
    border: '1px solid #e0e0e0', borderRadius: '8px',
    fontSize: '0.9rem', fontWeight: '600', cursor: 'pointer',
  },
  boutonValider: {
    flex: 1, padding: '0.7rem',
    backgroundColor: MARINE, color: '#fff',
    border: 'none', borderRadius: '8px',
    fontSize: '0.9rem', fontWeight: '700', cursor: 'pointer',
    boxShadow: '0 3px 10px rgba(13,22,53,0.2)',
  },

  blocSucces: {
    padding: '2rem', display: 'flex', flexDirection: 'column',
    alignItems: 'center', gap: '0.6rem',
  },
};
