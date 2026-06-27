import { useState } from 'react';
import { Eye, EyeOff, Lock, X, CheckCircle } from 'lucide-react';
import api from '../api.js';

const MARINE = '#0d1635';
const OR     = '#c9a84c';

export default function ModalChangerMotDePasse({ onFermer }) {
  const [actuel,    setActuel]    = useState('');
  const [nouveau,   setNouveau]   = useState('');
  const [confirmer, setConfirmer] = useState('');
  const [voirActuel,    setVoirActuel]    = useState(false);
  const [voirNouveau,   setVoirNouveau]   = useState(false);
  const [voirConfirmer, setVoirConfirmer] = useState(false);
  const [enCours,  setEnCours]  = useState(false);
  const [erreur,   setErreur]   = useState('');
  const [succes,   setSucces]   = useState(false);

  async function handleSoumission(e) {
    e.preventDefault();
    setErreur('');

    if (nouveau !== confirmer) {
      setErreur('Les deux nouveaux mots de passe ne correspondent pas.');
      return;
    }
    if (nouveau.length < 6) {
      setErreur('Le nouveau mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    setEnCours(true);
    try {
      await api.put('/auth/changer-mot-de-passe', {
        mot_de_passe_actuel:  actuel,
        nouveau_mot_de_passe: nouveau,
      });
      setSucces(true);
      setTimeout(onFermer, 2000);
    } catch (err) {
      setErreur(err.response?.data?.erreur ?? 'Erreur lors du changement de mot de passe.');
    } finally {
      setEnCours(false);
    }
  }

  const force = (() => {
    if (nouveau.length === 0) return null;
    if (nouveau.length < 6)  return { label: 'Trop court', couleur: '#c0392b', largeur: '25%' };
    if (nouveau.length < 8)  return { label: 'Faible',     couleur: '#e67e22', largeur: '50%' };
    if (!/[0-9]/.test(nouveau) || !/[A-Z]/.test(nouveau))
                             return { label: 'Moyen',      couleur: '#f39c12', largeur: '75%' };
    return                          { label: 'Fort',       couleur: '#27ae60', largeur: '100%' };
  })();

  return (
    <div style={s.overlay} onClick={onFermer}>
      <div className="anim-pop" style={s.modal} onClick={e => e.stopPropagation()}>

        {/* En-tête */}
        <div style={s.entete}>
          <div style={s.enteteGauche}>
            <Lock size={18} color={MARINE} />
            <span style={s.titre}>Changer le mot de passe</span>
          </div>
          <button style={s.boutonFermer} onClick={onFermer}><X size={18} /></button>
        </div>

        {succes ? (
          <div style={s.blocSucces}>
            <CheckCircle size={40} color="#27ae60" strokeWidth={1.5} />
            <p style={s.succes}>Mot de passe modifié avec succès !</p>
            <p style={s.succesNote}>La fenêtre va se fermer…</p>
          </div>
        ) : (
          <form onSubmit={handleSoumission} style={s.formulaire}>

            {/* Mot de passe actuel */}
            <div style={s.champGroupe}>
              <label style={s.label}>Mot de passe actuel</label>
              <div style={s.wrapInput}>
                <input
                  style={s.input}
                  type={voirActuel ? 'text' : 'password'}
                  value={actuel}
                  onChange={e => setActuel(e.target.value)}
                  autoFocus
                  required
                  placeholder="••••••••"
                />
                <button type="button" style={s.oeil} onClick={() => setVoirActuel(v => !v)}>
                  {voirActuel ? <EyeOff size={15} color="#aaa" /> : <Eye size={15} color="#aaa" />}
                </button>
              </div>
            </div>

            {/* Nouveau mot de passe */}
            <div style={s.champGroupe}>
              <label style={s.label}>Nouveau mot de passe</label>
              <div style={s.wrapInput}>
                <input
                  style={s.input}
                  type={voirNouveau ? 'text' : 'password'}
                  value={nouveau}
                  onChange={e => setNouveau(e.target.value)}
                  required
                  placeholder="Min. 6 caractères"
                />
                <button type="button" style={s.oeil} onClick={() => setVoirNouveau(v => !v)}>
                  {voirNouveau ? <EyeOff size={15} color="#aaa" /> : <Eye size={15} color="#aaa" />}
                </button>
              </div>

              {/* Indicateur de force */}
              {force && (
                <div style={s.forceBarre}>
                  <div style={{ ...s.forceRemplissage, width: force.largeur, backgroundColor: force.couleur }} />
                  <span style={{ ...s.forceLabel, color: force.couleur }}>{force.label}</span>
                </div>
              )}
            </div>

            {/* Confirmer */}
            <div style={s.champGroupe}>
              <label style={s.label}>Confirmer le nouveau mot de passe</label>
              <div style={s.wrapInput}>
                <input
                  style={{
                    ...s.input,
                    borderColor: confirmer && nouveau !== confirmer ? '#c0392b'
                               : confirmer && nouveau === confirmer ? '#27ae60' : undefined,
                  }}
                  type={voirConfirmer ? 'text' : 'password'}
                  value={confirmer}
                  onChange={e => setConfirmer(e.target.value)}
                  required
                  placeholder="Répétez le nouveau mot de passe"
                />
                <button type="button" style={s.oeil} onClick={() => setVoirConfirmer(v => !v)}>
                  {voirConfirmer ? <EyeOff size={15} color="#aaa" /> : <Eye size={15} color="#aaa" />}
                </button>
              </div>
            </div>

            {erreur && <p className="anim-shake" style={s.erreur}>{erreur}</p>}

            <div style={s.actions}>
              <button type="button" style={s.boutonAnnuler} onClick={onFermer}>
                Annuler
              </button>
              <button type="submit" style={s.boutonValider} disabled={enCours}>
                {enCours ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

const s = {
  overlay: {
    position: 'fixed', inset: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 3000,
  },
  modal: {
    backgroundColor: '#fff', borderRadius: '14px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
    width: '100%', maxWidth: '420px', overflow: 'hidden',
  },
  entete: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '1.1rem 1.4rem',
    borderBottom: '1px solid #f0f0f0',
    backgroundColor: '#fafbfc',
  },
  enteteGauche: { display: 'flex', alignItems: 'center', gap: '0.6rem' },
  titre: { fontSize: '1rem', fontWeight: '700', color: MARINE },
  boutonFermer: {
    background: 'none', border: 'none', cursor: 'pointer',
    color: '#aaa', padding: '0.2rem', display: 'flex', alignItems: 'center',
  },

  formulaire: {
    padding: '1.4rem',
    display: 'flex', flexDirection: 'column', gap: '1rem',
  },
  champGroupe: { display: 'flex', flexDirection: 'column', gap: '0.35rem' },
  label: {
    fontSize: '0.78rem', fontWeight: '700', color: '#555',
    textTransform: 'uppercase', letterSpacing: '0.05em',
  },
  wrapInput: { position: 'relative', display: 'flex', alignItems: 'center' },
  input: {
    width: '100%', padding: '0.65rem 2.2rem 0.65rem 0.85rem',
    border: '1.5px solid #e0e0e0', borderRadius: '8px',
    fontSize: '0.95rem', color: MARINE, outline: 'none',
    boxSizing: 'border-box', transition: 'border-color 0.15s',
  },
  oeil: {
    position: 'absolute', right: '0.7rem',
    background: 'none', border: 'none', cursor: 'pointer',
    display: 'flex', alignItems: 'center', padding: 0,
  },

  // Indicateur de force
  forceBarre: {
    display: 'flex', alignItems: 'center', gap: '0.6rem', marginTop: '0.3rem',
  },
  forceRemplissage: {
    height: '4px', borderRadius: '2px',
    flex: 1, transition: 'width 0.3s ease, background-color 0.3s ease',
    maxWidth: '100%',
  },
  forceLabel: { fontSize: '0.72rem', fontWeight: '700', minWidth: '55px', textAlign: 'right' },

  erreur: {
    fontSize: '0.85rem', color: '#c0392b',
    backgroundColor: '#fdecea', borderRadius: '7px',
    padding: '0.55rem 0.85rem',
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
    boxShadow: '0 3px 10px rgba(13,22,53,0.25)',
  },

  // Écran succès
  blocSucces: {
    padding: '2.5rem 1.5rem',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem',
  },
  succes: { fontSize: '1rem', fontWeight: '700', color: '#1e8449', margin: 0 },
  succesNote: { fontSize: '0.82rem', color: '#aaa', margin: 0 },
};
