import { useState } from 'react';
import api from '../api.js';
import FactureImprimable from '../composants/FactureImprimable.jsx';
import { Search, Printer, X, FileText, ChevronRight, Download } from 'lucide-react';

const MARINE = '#0d1635';
const OR     = '#c9a84c';

const PRESETS = [
  { label: "Aujourd'hui",   debut: () => aujourdHui(), fin: () => aujourdHui() },
  { label: 'Cette semaine', debut: () => debutSemaine(), fin: () => aujourdHui() },
  { label: 'Ce mois',       debut: () => debutMois(),   fin: () => aujourdHui() },
];

function aujourdHui() {
  return new Date().toISOString().slice(0, 10);
}
function debutSemaine() {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay() + (d.getDay() === 0 ? -6 : 1));
  return d.toISOString().slice(0, 10);
}
function debutMois() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function badgeStatut(statut, aCredit) {
  if (statut === 'annulee') return <span style={s.badgeAnnulee}>Annulée</span>;
  if (!aCredit) return <span style={s.badgeComptant}>Comptant</span>;
  if (statut === 'payee')               return <span style={s.badgePayee}>Payée</span>;
  if (statut === 'partiellement_payee') return <span style={s.badgePartiel}>Partiel</span>;
  return <span style={s.badgeCredit}>Crédit</span>;
}

const LIMITE_PAGE = 50;

export default function HistoriqueVentes() {
  const [debut, setDebut]       = useState(aujourdHui());
  const [fin, setFin]           = useState(aujourdHui());
  const [numero, setNumero]     = useState('');
  const [factures, setFactures] = useState(null);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [pages, setPages]       = useState(1);
  const [enCours, setEnCours]   = useState(false);
  const [erreur, setErreur]     = useState('');
  const [apercu, setApercu]     = useState(null);
  const [chargementApercu, setChargementApercu] = useState(false);
  const [confirmAnnulation, setConfirmAnnulation] = useState(false);
  const [annulationEnCours, setAnnulationEnCours] = useState(false);
  const [erreurAnnulation, setErreurAnnulation]   = useState('');

  async function rechercher(e, pageCible = 1) {
    e?.preventDefault();
    setErreur(''); setEnCours(true);
    try {
      const params = new URLSearchParams();
      if (debut)  params.set('debut',  debut);
      if (fin)    params.set('fin',    fin);
      if (numero.trim()) params.set('numero', numero.trim());
      params.set('page',   pageCible);
      params.set('limite', LIMITE_PAGE);
      const r = await api.get(`/factures?${params}`);
      setFactures(r.data.factures);
      setTotal(r.data.total);
      setPage(r.data.page);
      setPages(r.data.pages);
    } catch {
      setErreur('Impossible de charger les factures.');
    } finally {
      setEnCours(false);
    }
  }

  function allerPage(p) {
    if (p < 1 || p > pages) return;
    rechercher(null, p);
  }

  async function annulerFacture() {
    if (!apercu) return;
    setAnnulationEnCours(true);
    setErreurAnnulation('');
    try {
      await api.post(`/factures/${apercu.id}/annuler`);
      setApercu(prev => ({ ...prev, statut: 'annulee' }));
      setConfirmAnnulation(false);
      // Rafraîchir la liste en restant sur la même page
      rechercher(null, page);
    } catch (e) {
      setErreurAnnulation(e.response?.data?.erreur ?? 'Erreur lors de l\'annulation.');
    } finally {
      setAnnulationEnCours(false);
    }
  }

  async function ouvrirApercu(f) {
    setChargementApercu(true);
    setApercu(null);
    try {
      const r = await api.get(`/factures/${f.id}`);
      const data = r.data;
      // Pour les factures crédit : charger le solde actuel du client
      if (data.a_credit && data.client_id) {
        try {
          const soldeR = await api.get(`/clients/${data.client_id}/solde`);
          data._solde_credit = soldeR.data.solde;
        } catch { /* non critique */ }
      }
      setApercu(data);
    } catch {
      setErreur('Impossible de charger les détails de la facture.');
    } finally {
      setChargementApercu(false);
    }
  }

  const totalRecherche = factures
    ? factures.reduce((acc, f) => acc + Number(f.montant_total), 0)
    : 0;

  function exporterCSV() {
    const entete = ['N° Facture', 'Date', 'Heure', 'Vendeur', 'Client', 'Montant TND', 'Remise %', 'Mode', 'Statut'];
    const lignes = factures.map(f => {
      const d = new Date(f.cree_le);
      const date  = d.toLocaleDateString('fr-FR');
      const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const mode  = f.a_credit ? 'Credit' : 'Comptant';
      const statut = f.a_credit
        ? (f.statut === 'payee' ? 'Payee' : f.statut === 'partiellement_payee' ? 'Partiel' : 'Non payee')
        : 'Comptant';
      return [
        f.numero,
        date,
        heure,
        f.vendeur_login,
        f.client_nom ?? '',
        Number(f.montant_total).toFixed(3),
        Number(f.remise ?? 0).toFixed(1),
        mode,
        statut,
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(';');
    });

    // Ligne de total
    lignes.push(['', '', '', '', 'TOTAL', totalRecherche.toFixed(3), '', '', '']
      .map(v => `"${v}"`).join(';'));

    const contenu = '﻿' + [entete.map(h => `"${h}"`).join(';'), ...lignes].join('\r\n');
    const blob = new Blob([contenu], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `ventes_${debut}_${fin}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      {/* Modal aperçu + impression */}
      {(apercu || chargementApercu) && (
        <div style={s.overlay} onClick={() => { setApercu(null); setConfirmAnnulation(false); setErreurAnnulation(''); }}>
          <div style={s.modalApercu} onClick={e => e.stopPropagation()}>
            <div className="no-print" style={s.modalEntete}>
              <span style={s.modalTitre}>
                <FileText size={16} /> {apercu ? `Facture ${apercu.numero}` : 'Chargement…'}
                {apercu?.statut === 'annulee' && <span style={s.badgeAnnulee}>Annulée</span>}
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {apercu && apercu.statut !== 'annulee' && (
                  <button style={s.boutonImprimer} onClick={() => window.print()}>
                    <Printer size={14} /> Imprimer
                  </button>
                )}
                <button style={s.boutonFermer} onClick={() => { setApercu(null); setConfirmAnnulation(false); setErreurAnnulation(''); }}>
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Zone confirmation annulation */}
            {apercu && apercu.statut !== 'annulee' && (
              <div className="no-print" style={s.zoneAnnulation}>
                {!confirmAnnulation ? (
                  <button style={s.boutonAnnuler} onClick={() => { setConfirmAnnulation(true); setErreurAnnulation(''); }}>
                    Annuler cette facture
                  </button>
                ) : (
                  <div style={s.confirmBloc}>
                    <p style={s.confirmTexte}>
                      ⚠ Annuler la facture <strong>{apercu.numero}</strong> ?<br />
                      Le stock sera restitué. Cette action est irréversible.
                    </p>
                    {erreurAnnulation && <p style={s.erreurAnnulation}>{erreurAnnulation}</p>}
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button style={s.boutonConfirmerAnnulation} onClick={annulerFacture} disabled={annulationEnCours}>
                        {annulationEnCours ? 'Annulation…' : 'Confirmer l\'annulation'}
                      </button>
                      <button style={s.boutonRetour} onClick={() => { setConfirmAnnulation(false); setErreurAnnulation(''); }}>
                        Retour
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {chargementApercu && <p style={{ textAlign: 'center', padding: '2rem', color: '#888' }}>Chargement…</p>}
            {apercu && (
              <div style={s.zoneImpression}>
                <FactureImprimable
                  numero={apercu.numero}
                  date={apercu.cree_le}
                  vendeur={apercu.vendeur?.login}
                  client={apercu.client?.nom ?? null}
                  a_credit={apercu.a_credit}
                  remise={apercu.remise ?? 0}
                  lignes={apercu.lignes}
                  montant_total={apercu.montant_total}
                  solde_credit={apercu._solde_credit ?? null}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Formulaire de recherche */}
      <form onSubmit={rechercher} style={s.forme}>

        {/* Presets rapides */}
        <div style={s.presets}>
          {PRESETS.map(p => (
            <button
              key={p.label}
              type="button"
              style={s.preset}
              onClick={() => { setDebut(p.debut()); setFin(p.fin()); }}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Champs */}
        <div style={s.ligneChamps}>
          <div style={s.champGroupe}>
            <label style={s.champLabel}>Du</label>
            <input style={s.champ} type="date" value={debut} onChange={e => setDebut(e.target.value)} />
          </div>
          <div style={s.champGroupe}>
            <label style={s.champLabel}>Au</label>
            <input style={s.champ} type="date" value={fin} onChange={e => setFin(e.target.value)} />
          </div>
          <div style={{ ...s.champGroupe, flex: 2 }}>
            <label style={s.champLabel}>N° facture (optionnel)</label>
            <input
              style={s.champ}
              type="text"
              placeholder="ex : F-2026-"
              value={numero}
              onChange={e => setNumero(e.target.value)}
            />
          </div>
          <button style={s.boutonRecherche} type="submit" disabled={enCours}>
            <Search size={15} /> {enCours ? 'Recherche…' : 'Rechercher'}
          </button>
        </div>
      </form>

      {erreur && <p style={s.erreur}>{erreur}</p>}

      {/* Résultats */}
      {factures !== null && (
        <div style={s.resultats}>
          <div style={s.resumeRecherche}>
            <span style={s.resumeNb}>
              {total} facture{total !== 1 ? 's' : ''}
              {pages > 1 && ` — page ${page}/${pages}`}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              {factures.length > 0 && (
                <span style={s.resumeTotal}>Total : <strong>{totalRecherche.toFixed(3)} TND</strong></span>
              )}
              {total > 0 && (
                <button style={s.boutonCSV} onClick={exporterCSV}>
                  <Download size={14} /> Exporter CSV
                </button>
              )}
            </div>
          </div>

          {factures.length === 0 ? (
            <p style={s.vide}>Aucune facture sur cette période.</p>
          ) : (
            <>
              <div style={s.tableauBloc}>
                <table style={s.tableau}>
                  <thead>
                    <tr>
                      {['N° Facture', 'Date', 'Vendeur', 'Client', 'Montant', 'Statut', ''].map(h => (
                        <th key={h} style={s.th}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {factures.map(f => (
                      <tr
                        key={f.id}
                        style={s.ligne}
                        onClick={() => ouvrirApercu(f)}
                        title="Cliquer pour aperçu et impression"
                      >
                        <td style={{ ...s.td, fontWeight: 700, fontFamily: 'monospace', color: MARINE }}>{f.numero}</td>
                        <td style={s.td}>{new Date(f.cree_le).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                        <td style={s.td}>{f.vendeur_login}</td>
                        <td style={{ ...s.td, color: f.client_nom ? '#333' : '#bbb', fontStyle: f.client_nom ? 'normal' : 'italic' }}>
                          {f.client_nom ?? 'Anonyme'}
                        </td>
                        <td style={{ ...s.td, fontWeight: 700, textAlign: 'right' }}>{Number(f.montant_total).toFixed(3)} TND</td>
                        <td style={s.td}>{badgeStatut(f.statut, f.a_credit)}</td>
                        <td style={{ ...s.td, color: '#bbb' }}><ChevronRight size={15} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pages > 1 && (
                <div style={s.pagination}>
                  <button style={page <= 1 ? s.pageBtnDisabled : s.pageBtn} disabled={page <= 1} onClick={() => allerPage(1)}>«</button>
                  <button style={page <= 1 ? s.pageBtnDisabled : s.pageBtn} disabled={page <= 1} onClick={() => allerPage(page - 1)}>‹</button>

                  {Array.from({ length: pages }, (_, i) => i + 1)
                    .filter(p => p === 1 || p === pages || Math.abs(p - page) <= 2)
                    .reduce((acc, p, idx, arr) => {
                      if (idx > 0 && arr[idx - 1] !== p - 1) acc.push('…');
                      acc.push(p);
                      return acc;
                    }, [])
                    .map((p, idx) => p === '…'
                      ? <span key={`ellipsis-${idx}`} style={s.pageEllipsis}>…</span>
                      : <button key={p} style={p === page ? s.pageBtnActif : s.pageBtn} onClick={() => allerPage(p)}>{p}</button>
                    )
                  }

                  <button style={page >= pages ? s.pageBtnDisabled : s.pageBtn} disabled={page >= pages} onClick={() => allerPage(page + 1)}>›</button>
                  <button style={page >= pages ? s.pageBtnDisabled : s.pageBtn} disabled={page >= pages} onClick={() => allerPage(pages)}>»</button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

const s = {
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    zIndex: 1000,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalApercu: {
    backgroundColor: '#fff',
    borderRadius: '12px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
    width: '420px',
    maxHeight: '90vh',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  modalEntete: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '1rem 1.25rem',
    borderBottom: '1px solid #eee',
    flexShrink: 0,
  },
  modalTitre: {
    fontWeight: 700,
    color: MARINE,
    fontSize: '0.95rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  boutonImprimer: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.4rem 0.9rem',
    backgroundColor: MARINE,
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.85rem',
    fontWeight: 600,
  },
  boutonFermer: {
    background: 'none',
    border: '1px solid #ddd',
    borderRadius: '6px',
    padding: '0.35rem 0.5rem',
    cursor: 'pointer',
    color: '#888',
    display: 'flex',
    alignItems: 'center',
  },
  zoneImpression: {
    overflowY: 'auto',
    padding: '1rem',
  },

  forme: {
    backgroundColor: '#fff',
    borderRadius: '10px',
    padding: '1.25rem',
    boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    marginBottom: '1.25rem',
  },
  presets: {
    display: 'flex',
    gap: '0.4rem',
  },
  preset: {
    padding: '0.3rem 0.75rem',
    border: `1px solid ${OR}`,
    borderRadius: '20px',
    backgroundColor: '#fff',
    color: OR,
    cursor: 'pointer',
    fontSize: '0.8rem',
    fontWeight: 600,
  },
  ligneChamps: {
    display: 'flex',
    gap: '0.75rem',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
  },
  champGroupe: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    flex: 1,
  },
  champLabel: {
    fontSize: '0.75rem',
    fontWeight: 600,
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  champ: {
    padding: '0.5rem 0.65rem',
    border: '1px solid #ccc',
    borderRadius: '6px',
    fontSize: '0.9rem',
    color: '#1a1a2e',
  },
  boutonRecherche: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.55rem 1.25rem',
    backgroundColor: MARINE,
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: 700,
    fontSize: '0.9rem',
    flexShrink: 0,
    alignSelf: 'flex-end',
  },

  resultats: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  resumeRecherche: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: '0.25rem',
  },
  resumeNb: {
    fontSize: '0.85rem',
    color: '#888',
  },
  resumeTotal: {
    fontSize: '0.9rem',
    color: '#555',
  },
  boutonCSV: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.35rem 0.85rem',
    backgroundColor: '#fff',
    color: '#27ae60',
    border: '1.5px solid #27ae60',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.82rem',
    fontWeight: 700,
  },
  vide: {
    textAlign: 'center',
    color: '#bbb',
    padding: '2rem 0',
    fontStyle: 'italic',
  },
  pagination: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '0.3rem',
    padding: '1rem 0 0.5rem',
  },
  pageBtn: {
    minWidth: '32px',
    height: '32px',
    padding: '0 0.4rem',
    border: '1px solid #dde',
    borderRadius: '6px',
    backgroundColor: '#fff',
    color: '#0d1635',
    cursor: 'pointer',
    fontSize: '0.85rem',
    fontWeight: 500,
  },
  pageBtnActif: {
    minWidth: '32px',
    height: '32px',
    padding: '0 0.4rem',
    border: '1px solid #0d1635',
    borderRadius: '6px',
    backgroundColor: '#0d1635',
    color: '#fff',
    cursor: 'default',
    fontSize: '0.85rem',
    fontWeight: 700,
  },
  pageBtnDisabled: {
    minWidth: '32px',
    height: '32px',
    padding: '0 0.4rem',
    border: '1px solid #eee',
    borderRadius: '6px',
    backgroundColor: '#fafafa',
    color: '#ccc',
    cursor: 'default',
    fontSize: '0.85rem',
  },
  pageEllipsis: {
    padding: '0 0.2rem',
    color: '#aaa',
    fontSize: '0.85rem',
    userSelect: 'none',
  },
  tableauBloc: {
    backgroundColor: '#fff',
    borderRadius: '10px',
    boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
    overflow: 'hidden',
  },
  tableau: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  th: {
    padding: '0.75rem 1rem',
    fontSize: '0.75rem',
    fontWeight: 700,
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    textAlign: 'left',
    borderBottom: '2px solid #f0f0f0',
    backgroundColor: '#fafafa',
  },
  ligne: {
    cursor: 'pointer',
    transition: 'background 0.1s',
  },
  td: {
    padding: '0.7rem 1rem',
    fontSize: '0.88rem',
    color: '#333',
    borderBottom: '1px solid #f5f5f5',
  },

  badgeComptant: {
    padding: '0.2rem 0.6rem',
    borderRadius: '20px',
    fontSize: '0.72rem',
    fontWeight: 700,
    backgroundColor: '#e8f4fd',
    color: '#2980b9',
  },
  badgeCredit: {
    padding: '0.2rem 0.6rem',
    borderRadius: '20px',
    fontSize: '0.72rem',
    fontWeight: 700,
    backgroundColor: '#fdecea',
    color: '#c0392b',
  },
  badgePayee: {
    padding: '0.2rem 0.6rem',
    borderRadius: '20px',
    fontSize: '0.72rem',
    fontWeight: 700,
    backgroundColor: '#e8f8f0',
    color: '#27ae60',
  },
  badgePartiel: {
    padding: '0.2rem 0.6rem',
    borderRadius: '20px',
    fontSize: '0.72rem',
    fontWeight: 700,
    backgroundColor: '#fef9e7',
    color: '#e67e22',
  },

  badgeAnnulee: {
    padding: '0.2rem 0.6rem',
    borderRadius: '20px',
    fontSize: '0.72rem',
    fontWeight: 700,
    backgroundColor: '#f0f0f0',
    color: '#888',
  },

  zoneAnnulation: {
    padding: '0.65rem 1.25rem',
    borderBottom: '1px solid #f5f5f5',
    backgroundColor: '#fffbf0',
  },
  boutonAnnuler: {
    padding: '0.35rem 0.85rem',
    backgroundColor: 'transparent',
    color: '#c0392b',
    border: '1.5px solid #e74c3c',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.82rem',
    fontWeight: 600,
  },
  confirmBloc: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  confirmTexte: {
    fontSize: '0.85rem',
    color: '#444',
    margin: 0,
    lineHeight: 1.5,
  },
  erreurAnnulation: {
    backgroundColor: '#fdecea',
    color: '#c0392b',
    padding: '0.4rem 0.65rem',
    borderRadius: '5px',
    fontSize: '0.82rem',
    margin: 0,
  },
  boutonConfirmerAnnulation: {
    padding: '0.4rem 0.9rem',
    backgroundColor: '#c0392b',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.85rem',
    fontWeight: 700,
  },
  boutonRetour: {
    padding: '0.4rem 0.85rem',
    backgroundColor: 'transparent',
    color: '#555',
    border: '1px solid #ccc',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.85rem',
  },

  erreur: {
    backgroundColor: '#fdecea',
    border: '1px solid #f5c6cb',
    color: '#c0392b',
    padding: '0.5rem 0.85rem',
    borderRadius: '6px',
    fontSize: '0.85rem',
  },
};
