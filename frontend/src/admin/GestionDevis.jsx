import { useState, useEffect } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import api from '../api.js';
import DevisImprimable from '../composants/DevisImprimable.jsx';
import { Search, Printer, X, FileText, ChevronRight, CheckCircle, XCircle, Clock, ShoppingCart } from 'lucide-react';

const MARINE = '#0d1635';
const OR     = '#c9a84c';

const STATUTS = [
  { val: 'tous',        label: 'Tous' },
  { val: 'en_attente',  label: 'En attente' },
  { val: 'accepte',     label: 'Acceptés' },
  { val: 'refuse',      label: 'Refusés' },
  { val: 'expire',      label: 'Expirés' },
];

function badgeStatut(statut) {
  const map = {
    en_attente: { label: 'En attente', style: s.badgeAttente },
    accepte:    { label: 'Accepté',    style: s.badgeAccepte },
    refuse:     { label: 'Refusé',     style: s.badgeRefuse },
    expire:     { label: 'Expiré',     style: s.badgeExpire },
  };
  const b = map[statut] ?? { label: statut, style: {} };
  return <span style={b.style}>{b.label}</span>;
}

function aujourdHui() { return new Date().toISOString().slice(0, 10); }
function debutMois()   { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`; }

export default function GestionDevis() {
  const { utilisateur } = useAuth();
  const [devis, setDevis]       = useState(null);
  const [filtre, setFiltre]     = useState({ debut: debutMois(), fin: aujourdHui(), statut: 'tous', numero: '' });
  const [enCours, setEnCours]   = useState(false);
  const [erreur, setErreur]     = useState('');
  const [apercu, setApercu]     = useState(null);   // devis complet pour modal
  const [chargement, setChargement] = useState(false);
  const [modal, setModal]       = useState(null);   // 'statut' | 'convertir'
  const [clients, setClients]   = useState([]);
  const [clientConv, setClientConv]   = useState('');
  const [creditConv, setCreditConv]   = useState(false);
  const [convEnCours, setConvEnCours] = useState(false);
  const [convMessage, setConvMessage] = useState('');

  useEffect(() => { rechercher(); }, []);
  useEffect(() => {
    if (modal === 'convertir' && clients.length === 0) {
      api.get('/clients').then(r => setClients(r.data)).catch(() => {});
    }
  }, [modal]);

  async function rechercher() {
    setErreur(''); setEnCours(true);
    try {
      const p = new URLSearchParams();
      if (filtre.debut)  p.set('debut',  filtre.debut);
      if (filtre.fin)    p.set('fin',    filtre.fin);
      if (filtre.statut !== 'tous') p.set('statut', filtre.statut);
      if (filtre.numero.trim()) p.set('numero', filtre.numero.trim());
      const r = await api.get(`/devis?${p}`);
      setDevis(r.data);
    } catch { setErreur('Impossible de charger les devis.'); }
    finally { setEnCours(false); }
  }

  async function ouvrirApercu(d) {
    setApercu(null); setModal(null); setChargement(true);
    try {
      const r = await api.get(`/devis/${d.id}`);
      setApercu(r.data);
    } catch { setErreur('Impossible de charger le devis.'); }
    finally { setChargement(false); }
  }

  async function changerStatut(statut) {
    if (!apercu) return;
    setErreur('');
    try {
      await api.put(`/devis/${apercu.id}/statut`, { statut });
      setApercu(prev => ({ ...prev, statut }));
      setDevis(prev => prev.map(d => d.id === apercu.id ? { ...d, statut } : d));
      setModal(null);
    } catch (err) { setErreur(err.response?.data?.erreur ?? 'Erreur.'); }
  }

  async function convertirEnVente() {
    if (!apercu) return;
    setErreur(''); setConvEnCours(true); setConvMessage('');
    try {
      const r = await api.post(`/devis/${apercu.id}/convertir`, {
        user_id:         utilisateur.id,
        a_credit:        creditConv,
        client_id_vente: creditConv ? clientConv : null,
      });
      setConvMessage(`Vente créée : facture ${r.data.numero} — ${Number(r.data.montant_total).toFixed(3)} TND`);
      setApercu(prev => ({ ...prev, statut: 'accepte' }));
      setDevis(prev => prev.map(d => d.id === apercu.id ? { ...d, statut: 'accepte' } : d));
    } catch (err) { setErreur(err.response?.data?.erreur ?? 'Erreur lors de la conversion.'); }
    finally { setConvEnCours(false); }
  }

  const clientNomAffiche = apercu
    ? (apercu.client_nom_base || apercu.client_nom || null)
    : null;

  return (
    <div>
      {/* ── Modal aperçu ── */}
      {(apercu || chargement) && (
        <div style={s.overlay} onClick={() => { setApercu(null); setModal(null); setConvMessage(''); }}>
          <div style={s.modalApercu} onClick={e => e.stopPropagation()}>

            {/* Entete modal */}
            <div className="no-print" style={s.modalEntete}>
              <span style={s.modalTitre}><FileText size={16} /> {apercu ? `Devis ${apercu.numero}` : 'Chargement…'}</span>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                {apercu && badgeStatut(apercu.statut)}
                {apercu && <button style={s.boutonImprimer} onClick={() => window.print()}><Printer size={14} /> Imprimer</button>}
                <button style={s.boutonFermer} onClick={() => { setApercu(null); setModal(null); setConvMessage(''); }}><X size={16} /></button>
              </div>
            </div>

            {chargement && <p style={{ textAlign: 'center', padding: '2rem', color: '#888' }}>Chargement…</p>}

            {/* Actions statut */}
            {apercu && !modal && !convMessage && (
              <div className="no-print" style={s.actionsStatut}>
                {apercu.statut === 'en_attente' && <>
                  <button style={s.boutonAccepter} onClick={() => setModal('statut_accepte')}><CheckCircle size={14} /> Marquer accepté</button>
                  <button style={s.boutonRefuser}  onClick={() => changerStatut('refuse')}><XCircle size={14} /> Marquer refusé</button>
                  <button style={s.boutonExpirer}  onClick={() => changerStatut('expire')}><Clock size={14} /> Marquer expiré</button>
                  <button style={s.boutonConvertir} onClick={() => setModal('convertir')}><ShoppingCart size={14} /> Convertir en vente</button>
                </>}
                {apercu.statut === 'accepte' && (
                  <button style={s.boutonConvertir} onClick={() => setModal('convertir')}><ShoppingCart size={14} /> Créer une nouvelle vente</button>
                )}
              </div>
            )}

            {/* Sous-modal : confirmation accepté + conversion */}
            {apercu && modal === 'statut_accepte' && (
              <div className="no-print" style={s.sousModal}>
                <p style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>Marquer ce devis comme accepté sans créer de vente ?</p>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button style={s.boutonAccepter} onClick={() => changerStatut('accepte')}><CheckCircle size={14} /> Confirmer</button>
                  <button style={s.boutonFermerSecondaire} onClick={() => setModal(null)}>Annuler</button>
                </div>
              </div>
            )}

            {apercu && modal === 'convertir' && !convMessage && (
              <div className="no-print" style={s.sousModal}>
                <p style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.75rem' }}>Convertir en vente réelle</p>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <button style={creditConv ? s.boutonModeInactif : s.boutonModeActif} onClick={() => setCreditConv(false)}>Comptant</button>
                  <button style={creditConv ? s.boutonModeActif : s.boutonModeInactif} onClick={() => setCreditConv(true)}>À crédit</button>
                </div>
                {creditConv && (
                  <select style={s.select} value={clientConv} onChange={e => setClientConv(e.target.value)}>
                    <option value="">— Sélectionner un client —</option>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.nom}{c.telephone ? ` — ${c.telephone}` : ''}</option>)}
                  </select>
                )}
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                  <button style={s.boutonConvertir} onClick={convertirEnVente} disabled={convEnCours || (creditConv && !clientConv)}>
                    <ShoppingCart size={14} /> {convEnCours ? 'En cours…' : 'Créer la vente'}
                  </button>
                  <button style={s.boutonFermerSecondaire} onClick={() => setModal(null)}>Annuler</button>
                </div>
              </div>
            )}

            {convMessage && (
              <div className="no-print" style={s.convSucces}>
                <CheckCircle size={18} color="#27ae60" />
                <span>{convMessage}</span>
              </div>
            )}

            {erreur && <p className="no-print" style={s.erreurInline}>{erreur}</p>}

            {/* Aperçu imprimable */}
            {apercu && (
              <div style={s.zoneImpression}>
                <DevisImprimable
                  numero={apercu.numero}
                  date={apercu.cree_le}
                  vendeur={apercu.vendeur_login}
                  clientNom={clientNomAffiche}
                  remise={apercu.remise ?? 0}
                  lignes={apercu.lignes ?? []}
                  montant_total={apercu.montant_total}
                  note={apercu.note}
                  valable_jusqu={apercu.valable_jusqu}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Filtres ── */}
      <div style={s.forme}>
        <div style={s.filtreStatuts}>
          {STATUTS.map(st => (
            <button key={st.val} type="button"
              style={filtre.statut === st.val ? s.filtreStatutActif : s.filtreStatut}
              onClick={() => setFiltre(f => ({ ...f, statut: st.val }))}
            >{st.label}</button>
          ))}
        </div>
        <div style={s.ligneChamps}>
          <div style={s.champGroupe}>
            <label style={s.champLabel}>Du</label>
            <input style={s.champ} type="date" value={filtre.debut} onChange={e => setFiltre(f => ({ ...f, debut: e.target.value }))} />
          </div>
          <div style={s.champGroupe}>
            <label style={s.champLabel}>Au</label>
            <input style={s.champ} type="date" value={filtre.fin} onChange={e => setFiltre(f => ({ ...f, fin: e.target.value }))} />
          </div>
          <div style={{ ...s.champGroupe, flex: 2 }}>
            <label style={s.champLabel}>N° devis</label>
            <input style={s.champ} type="text" placeholder="D-2026-" value={filtre.numero} onChange={e => setFiltre(f => ({ ...f, numero: e.target.value }))} />
          </div>
          <button style={s.boutonRecherche} onClick={rechercher} disabled={enCours}>
            <Search size={15} /> {enCours ? 'Recherche…' : 'Rechercher'}
          </button>
        </div>
      </div>

      {erreur && !apercu && <p style={s.erreur}>{erreur}</p>}

      {/* ── Tableau ── */}
      {devis !== null && (
        devis.length === 0 ? (
          <p style={s.vide}>Aucun devis sur cette période.</p>
        ) : (
          <div style={s.tableauBloc}>
            <table style={s.tableau}>
              <thead>
                <tr>{['N° Devis','Date','Vendeur','Client','Montant','Valable jusqu\'au','Statut',''].map(h => (
                  <th key={h} style={s.th}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {devis.map(d => (
                  <tr key={d.id} style={s.ligne} onClick={() => ouvrirApercu(d)}>
                    <td style={{ ...s.td, fontWeight: 700, fontFamily: 'monospace', color: MARINE }}>{d.numero}</td>
                    <td style={s.td}>{new Date(d.cree_le).toLocaleString('fr-FR',{ dateStyle:'short', timeStyle:'short' })}</td>
                    <td style={s.td}>{d.vendeur_login}</td>
                    <td style={{ ...s.td, color: (d.client_nom_base || d.client_nom) ? '#333' : '#bbb', fontStyle: (d.client_nom_base || d.client_nom) ? 'normal' : 'italic' }}>
                      {d.client_nom_base || d.client_nom || 'Anonyme'}
                    </td>
                    <td style={{ ...s.td, fontWeight: 700, textAlign: 'right' }}>{Number(d.montant_total).toFixed(3)} TND</td>
                    <td style={{ ...s.td, color: d.valable_jusqu ? '#555' : '#bbb' }}>
                      {d.valable_jusqu ? new Date(d.valable_jusqu).toLocaleDateString('fr-FR') : '—'}
                    </td>
                    <td style={s.td}>{badgeStatut(d.statut)}</td>
                    <td style={{ ...s.td, color: '#bbb' }}><ChevronRight size={15} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}

const s = {
  overlay: { position:'fixed', inset:0, backgroundColor:'rgba(0,0,0,0.55)', zIndex:1000, display:'flex', alignItems:'center', justifyContent:'center' },
  modalApercu: { backgroundColor:'#fff', borderRadius:'12px', boxShadow:'0 20px 60px rgba(0,0,0,0.3)', width:'460px', maxHeight:'92vh', display:'flex', flexDirection:'column', overflow:'hidden' },
  modalEntete: { display:'flex', justifyContent:'space-between', alignItems:'center', padding:'1rem 1.25rem', borderBottom:'1px solid #eee', flexShrink:0, gap:'0.5rem' },
  modalTitre:  { fontWeight:700, color:MARINE, fontSize:'0.95rem', display:'flex', alignItems:'center', gap:'0.4rem' },
  actionsStatut: { display:'flex', gap:'0.4rem', flexWrap:'wrap', padding:'0.75rem 1.25rem', borderBottom:'1px solid #f0f0f0', flexShrink:0 },
  sousModal: { padding:'0.75rem 1.25rem', borderBottom:'1px solid #f0f0f0', backgroundColor:'#fafafa', flexShrink:0 },
  zoneImpression: { overflowY:'auto', padding:'1rem' },
  convSucces: { display:'flex', alignItems:'center', gap:'0.5rem', padding:'0.75rem 1.25rem', color:'#27ae60', fontWeight:600, fontSize:'0.9rem', borderBottom:'1px solid #e8f8f0', backgroundColor:'#f0fdf4', flexShrink:0 },
  erreurInline: { margin:'0.5rem 1.25rem', padding:'0.4rem 0.75rem', backgroundColor:'#fdecea', color:'#c0392b', borderRadius:'6px', fontSize:'0.85rem' },

  boutonImprimer: { display:'inline-flex', alignItems:'center', gap:'0.35rem', padding:'0.35rem 0.75rem', backgroundColor:MARINE, color:'#fff', border:'none', borderRadius:'6px', cursor:'pointer', fontSize:'0.82rem', fontWeight:600 },
  boutonFermer:   { background:'none', border:'1px solid #ddd', borderRadius:'6px', padding:'0.35rem 0.5rem', cursor:'pointer', color:'#888', display:'flex', alignItems:'center' },
  boutonAccepter: { display:'inline-flex', alignItems:'center', gap:'0.3rem', padding:'0.35rem 0.75rem', backgroundColor:'#27ae60', color:'#fff', border:'none', borderRadius:'6px', cursor:'pointer', fontSize:'0.82rem', fontWeight:600 },
  boutonRefuser:  { display:'inline-flex', alignItems:'center', gap:'0.3rem', padding:'0.35rem 0.75rem', backgroundColor:'#e74c3c', color:'#fff', border:'none', borderRadius:'6px', cursor:'pointer', fontSize:'0.82rem', fontWeight:600 },
  boutonExpirer:  { display:'inline-flex', alignItems:'center', gap:'0.3rem', padding:'0.35rem 0.75rem', backgroundColor:'#95a5a6', color:'#fff', border:'none', borderRadius:'6px', cursor:'pointer', fontSize:'0.82rem', fontWeight:600 },
  boutonConvertir:{ display:'inline-flex', alignItems:'center', gap:'0.3rem', padding:'0.35rem 0.85rem', background:`linear-gradient(135deg,#b8962e,${OR})`, color:'#fff', border:'none', borderRadius:'6px', cursor:'pointer', fontSize:'0.82rem', fontWeight:700 },
  boutonFermerSecondaire: { padding:'0.35rem 0.75rem', backgroundColor:'#f5f5f5', border:'1px solid #ddd', borderRadius:'6px', cursor:'pointer', fontSize:'0.82rem', color:'#555' },
  boutonModeActif:   { flex:1, padding:'0.4rem', backgroundColor:MARINE, color:'#fff', border:'none', borderRadius:'6px', cursor:'pointer', fontWeight:600, fontSize:'0.82rem' },
  boutonModeInactif: { flex:1, padding:'0.4rem', backgroundColor:'#fff', color:'#555', border:'1.5px solid #e0e0e0', borderRadius:'6px', cursor:'pointer', fontWeight:600, fontSize:'0.82rem' },
  select: { width:'100%', padding:'0.5rem 0.65rem', border:'1px solid #ccc', borderRadius:'6px', fontSize:'0.9rem' },

  forme: { backgroundColor:'#fff', borderRadius:'10px', padding:'1.25rem', boxShadow:'0 1px 4px rgba(0,0,0,0.07)', display:'flex', flexDirection:'column', gap:'0.75rem', marginBottom:'1.25rem' },
  filtreStatuts: { display:'flex', gap:'0.4rem', flexWrap:'wrap' },
  filtreStatut:     { padding:'0.28rem 0.75rem', border:`1px solid #ddd`, borderRadius:'20px', backgroundColor:'#f5f5f5', color:'#555', cursor:'pointer', fontSize:'0.8rem', fontWeight:500 },
  filtreStatutActif:{ padding:'0.28rem 0.75rem', border:`1px solid ${OR}`, borderRadius:'20px', backgroundColor:OR, color:'#fff', cursor:'pointer', fontSize:'0.8rem', fontWeight:700 },
  ligneChamps: { display:'flex', gap:'0.75rem', alignItems:'flex-end', flexWrap:'wrap' },
  champGroupe: { display:'flex', flexDirection:'column', gap:'0.25rem', flex:1 },
  champLabel:  { fontSize:'0.75rem', fontWeight:600, color:'#888', textTransform:'uppercase', letterSpacing:'0.04em' },
  champ:       { padding:'0.5rem 0.65rem', border:'1px solid #ccc', borderRadius:'6px', fontSize:'0.9rem' },
  boutonRecherche: { display:'inline-flex', alignItems:'center', gap:'0.4rem', padding:'0.55rem 1.25rem', backgroundColor:MARINE, color:'#fff', border:'none', borderRadius:'6px', cursor:'pointer', fontWeight:700, fontSize:'0.9rem', flexShrink:0, alignSelf:'flex-end' },

  tableauBloc: { backgroundColor:'#fff', borderRadius:'10px', boxShadow:'0 1px 4px rgba(0,0,0,0.07)', overflow:'hidden' },
  tableau: { width:'100%', borderCollapse:'collapse' },
  th: { padding:'0.75rem 1rem', fontSize:'0.75rem', fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:'0.04em', textAlign:'left', borderBottom:'2px solid #f0f0f0', backgroundColor:'#fafafa' },
  ligne: { cursor:'pointer' },
  td:   { padding:'0.7rem 1rem', fontSize:'0.88rem', color:'#333', borderBottom:'1px solid #f5f5f5' },

  badgeAttente: { padding:'0.2rem 0.6rem', borderRadius:'20px', fontSize:'0.72rem', fontWeight:700, backgroundColor:'#fef9e7', color:'#e67e22' },
  badgeAccepte: { padding:'0.2rem 0.6rem', borderRadius:'20px', fontSize:'0.72rem', fontWeight:700, backgroundColor:'#e8f8f0', color:'#27ae60' },
  badgeRefuse:  { padding:'0.2rem 0.6rem', borderRadius:'20px', fontSize:'0.72rem', fontWeight:700, backgroundColor:'#fdecea', color:'#c0392b' },
  badgeExpire:  { padding:'0.2rem 0.6rem', borderRadius:'20px', fontSize:'0.72rem', fontWeight:700, backgroundColor:'#f5f5f5',  color:'#95a5a6' },

  vide:   { textAlign:'center', color:'#bbb', padding:'2rem 0', fontStyle:'italic' },
  erreur: { backgroundColor:'#fdecea', border:'1px solid #f5c6cb', color:'#c0392b', padding:'0.5rem 0.85rem', borderRadius:'6px', fontSize:'0.85rem' },
};
