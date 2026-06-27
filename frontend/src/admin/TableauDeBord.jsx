import { useState, useEffect } from 'react';
import { Download } from 'lucide-react';
import api from '../api.js';

function moisCourant() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function optionsMois() {
  const opts = [];
  const d = new Date();
  for (let i = 0; i < 13; i++) {
    const annee = d.getFullYear();
    const mois  = String(d.getMonth() + 1).padStart(2, '0');
    opts.push({ value: `${annee}-${mois}`, label: new Date(annee, d.getMonth()).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) });
    d.setMonth(d.getMonth() - 1);
  }
  return opts;
}

// ── Graphique SVG pur — courbes CA et Marge sur 30 jours ──────────────────
function CourbeCA({ donnees }) {
  const [survol, setSurvol] = useState(null);

  if (!donnees || donnees.length < 2) return null;

  const W = 700, H = 220;
  const ml = 62, mr = 16, mt = 16, mb = 44;
  const lw = W - ml - mr;
  const lh = H - mt - mb;

  const vals = donnees.map(d => Number(d.chiffre_affaires));
  const marges = donnees.map(d => Number(d.marge_beneficiaire));
  const maxY = Math.max(...vals, ...marges, 1);
  const n = donnees.length;

  const px = i => ml + (i / (n - 1)) * lw;
  const py = v => mt + lh - (v / maxY) * lh;

  const pointsCA    = donnees.map((d, i) => `${px(i)},${py(Number(d.chiffre_affaires))}`).join(' ');
  const pointsMarge = donnees.map((d, i) => `${px(i)},${py(Number(d.marge_beneficiaire))}`).join(' ');

  // Zone remplie sous la courbe CA
  const aireCA = `${ml},${mt + lh} ` + donnees.map((d, i) => `${px(i)},${py(Number(d.chiffre_affaires))}`).join(' ') + ` ${px(n - 1)},${mt + lh}`;

  // Graduations Y (4 paliers)
  const paliers = [0, 0.25, 0.5, 0.75, 1].map(f => maxY * f);

  return (
    <div style={{ position: 'relative', userSelect: 'none' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}>
        {/* Grille horizontale */}
        {paliers.map((v, i) => (
          <g key={i}>
            <line x1={ml} y1={py(v)} x2={ml + lw} y2={py(v)}
              stroke="#f0f0f0" strokeWidth="1" />
            <text x={ml - 6} y={py(v) + 4} textAnchor="end"
              fontSize="10" fill="#aaa">
              {v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)}
            </text>
          </g>
        ))}

        {/* Axe X */}
        <line x1={ml} y1={mt + lh} x2={ml + lw} y2={mt + lh} stroke="#e0e0e0" strokeWidth="1" />

        {/* Labels X — un tous les 5 jours */}
        {donnees.map((d, i) => {
          if (i % 5 !== 0 && i !== n - 1) return null;
          return (
            <text key={i} x={px(i)} y={mt + lh + 16} textAnchor="middle"
              fontSize="10" fill="#aaa">
              {new Date(d.jour).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
            </text>
          );
        })}

        {/* Zone CA */}
        <polygon points={aireCA} fill="#0d1635" fillOpacity="0.06" />

        {/* Courbe CA */}
        <polyline points={pointsCA} fill="none" stroke="#0d1635" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

        {/* Courbe Marge */}
        <polyline points={pointsMarge} fill="none" stroke="#27ae60" strokeWidth="2"
          strokeDasharray="5,3" strokeLinejoin="round" strokeLinecap="round" />

        {/* Zones de survol invisibles + points actifs */}
        {donnees.map((d, i) => (
          <g key={i}>
            <rect
              x={px(i) - lw / (2 * (n - 1))}
              y={mt}
              width={lw / (n - 1)}
              height={lh}
              fill="transparent"
              onMouseEnter={() => setSurvol(i)}
              onMouseLeave={() => setSurvol(null)}
              style={{ cursor: 'crosshair' }}
            />
            {survol === i && (
              <>
                <line x1={px(i)} y1={mt} x2={px(i)} y2={mt + lh} stroke="#ccc" strokeWidth="1" strokeDasharray="3,2" />
                <circle cx={px(i)} cy={py(Number(d.chiffre_affaires))} r="4" fill="#0d1635" />
                <circle cx={px(i)} cy={py(Number(d.marge_beneficiaire))} r="4" fill="#27ae60" />
              </>
            )}
          </g>
        ))}
      </svg>

      {/* Légende */}
      <div style={{ display: 'flex', gap: '1.25rem', justifyContent: 'center', marginTop: '4px' }}>
        <span style={{ fontSize: '11px', color: '#0d1635', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
          <svg width="18" height="4"><line x1="0" y1="2" x2="18" y2="2" stroke="#0d1635" strokeWidth="2" /></svg>
          CA
        </span>
        <span style={{ fontSize: '11px', color: '#27ae60', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
          <svg width="18" height="4"><line x1="0" y1="2" x2="18" y2="2" stroke="#27ae60" strokeWidth="2" strokeDasharray="5,3" /></svg>
          Marge
        </span>
      </div>

      {/* Tooltip survol */}
      {survol !== null && (() => {
        const d = donnees[survol];
        return (
          <div style={{
            position: 'absolute',
            top: 8, left: 72,
            backgroundColor: '#1a1a2e', color: '#fff',
            borderRadius: '7px', padding: '0.45rem 0.8rem',
            fontSize: '12px', pointerEvents: 'none', lineHeight: 1.7,
            boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
          }}>
            <strong>{new Date(d.jour).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</strong><br />
            CA : <strong>{Number(d.chiffre_affaires).toFixed(3)} TND</strong><br />
            Marge : <strong style={{ color: '#5dca85' }}>{Number(d.marge_beneficiaire).toFixed(3)} TND</strong><br />
            Factures : <strong>{d.nb_factures}</strong>
          </div>
        );
      })()}
    </div>
  );
}

export default function TableauDeBord() {
  const [resume, setResume]         = useState(null);
  const [caJours, setCaJours]       = useState([]);
  const [erreur, setErreur]         = useState('');
  const [moisRapport, setMoisRapport] = useState(moisCourant);
  const [exportEnCours, setExportEnCours] = useState(false);

  async function exporterRapportMensuel() {
    setExportEnCours(true);
    try {
      const [annee, mois] = moisRapport.split('-');
      const debut = `${annee}-${mois}-01`;
      const dernierJour = new Date(Number(annee), Number(mois), 0).getDate();
      const fin = `${annee}-${mois}-${String(dernierJour).padStart(2, '0')}`;

      // Récupérer toutes les factures du mois (jusqu'à 1000)
      const r = await api.get(`/factures?debut=${debut}&fin=${fin}&limite=1000&page=1`);
      const factures = r.data.factures ?? [];

      if (factures.length === 0) {
        alert('Aucune facture ce mois-ci.');
        return;
      }

      const totalCA     = factures.filter(f => f.statut !== 'annulee').reduce((s, f) => s + Number(f.montant_total), 0);
      const nbAnnulees  = factures.filter(f => f.statut === 'annulee').length;
      const nbCredit    = factures.filter(f => f.a_credit && f.statut !== 'annulee').length;
      const nbComptant  = factures.filter(f => !f.a_credit && f.statut !== 'annulee').length;
      const labelMois   = new Date(Number(annee), Number(mois) - 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

      const lignes = [];
      lignes.push([`"LIBRAIRIE ONS — Rapport mensuel : ${labelMois}"`]);
      lignes.push([`"Exporté le : ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}"`]);
      lignes.push(['']);
      lignes.push(['"=== RÉSUMÉ ==="']);
      lignes.push(['"Nombre de factures"', `"${factures.length - nbAnnulees}"`]);
      lignes.push(['"Factures annulées"', `"${nbAnnulees}"`]);
      lignes.push(['"Ventes comptant"', `"${nbComptant}"`]);
      lignes.push(['"Ventes à crédit"', `"${nbCredit}"`]);
      lignes.push(['"Chiffre d\'affaires"', `"${totalCA.toFixed(3)} TND"`]);
      lignes.push(['']);
      lignes.push(['"=== DÉTAIL DES FACTURES ==="']);
      lignes.push(['"N° Facture"', '"Date"', '"Heure"', '"Vendeur"', '"Client"', '"Mode"', '"Montant (TND)"', '"Remise (%)"', '"Statut"']);

      for (const f of factures) {
        const dt = new Date(f.cree_le);
        const date  = dt.toLocaleDateString('fr-FR');
        const heure = dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        const mode  = f.a_credit ? 'Crédit' : 'Comptant';
        const statut = f.statut === 'annulee' ? 'Annulée'
          : f.statut === 'payee' ? 'Payée'
          : f.statut === 'partiellement_payee' ? 'Partiel'
          : 'Non payée';
        lignes.push([
          `"${f.numero}"`, `"${date}"`, `"${heure}"`,
          `"${f.vendeur_login}"`, `"${f.client_nom ?? ''}"`,
          `"${mode}"`, `"${Number(f.montant_total).toFixed(3)}"`,
          `"${Number(f.remise ?? 0).toFixed(1)}"`, `"${statut}"`,
        ]);
      }

      const csv = '﻿' + lignes.map(l => l.join(';')).join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `rapport_${annee}-${mois}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('Erreur lors de la génération du rapport.');
    } finally {
      setExportEnCours(false);
    }
  }

  useEffect(() => {
    Promise.all([
      api.get('/rapports/resume'),
      api.get('/rapports/chiffre-affaires'),
    ])
      .then(([r1, r2]) => {
        setResume(r1.data);
        setCaJours(r2.data);
      })
      .catch(() => setErreur('Impossible de charger les indicateurs.'));
  }, []);

  if (erreur) return <p style={s.erreur}>{erreur}</p>;
  if (!resume) return <p style={s.chargement}>Chargement…</p>;

  return (
    <div>
      {/* Cartes indicateurs */}
      <div style={s.grille}>
        <Carte
          titre="CA du jour"
          valeur={`${Number(resume.chiffre_affaires_jour).toFixed(3)} TND`}
          couleur="#1a1a2e"
        />
        <Carte
          titre="Marge du jour"
          valeur={`${Number(resume.marge_beneficiaire_jour).toFixed(3)} TND`}
          couleur="#27ae60"
        />
        <Carte
          titre="Alertes stock"
          valeur={resume.nb_produits_en_alerte}
          couleur={resume.nb_produits_en_alerte > 0 ? '#e67e22' : '#27ae60'}
        />
        <Carte
          titre="Crédits en cours"
          valeur={`${Number(resume.total_credits_en_cours).toFixed(3)} TND`}
          couleur={resume.total_credits_en_cours > 0 ? '#c0392b' : '#27ae60'}
        />
      </div>

      {/* Courbe CA / Marge */}
      {caJours.length >= 2 && (
        <div style={s.carteGraphique}>
          <h3 style={{ ...s.sousTitre, marginBottom: '0.5rem' }}>Chiffre d'affaires — 30 derniers jours</h3>
          <CourbeCA donnees={[...caJours].reverse()} />
        </div>
      )}

      {/* Rapport mensuel CSV */}
      <div style={s.blocRapport}>
        <div style={s.rapportTitre}>
          <h3 style={s.sousTitre}>Rapport mensuel</h3>
          <p style={s.rapportDesc}>Export CSV complet de toutes les factures du mois choisi.</p>
        </div>
        <div style={s.rapportControles}>
          <select
            style={s.selectMois}
            value={moisRapport}
            onChange={e => setMoisRapport(e.target.value)}
          >
            {optionsMois().map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <button style={s.boutonExport} onClick={exporterRapportMensuel} disabled={exportEnCours}>
            <Download size={15} /> {exportEnCours ? 'Génération…' : 'Télécharger CSV'}
          </button>
        </div>
      </div>

      {/* Tableau CA des derniers jours */}
      <h3 style={{ ...s.sousTitre, marginTop: '1.5rem' }}>Détail journalier</h3>
      {caJours.length === 0 ? (
        <p style={s.vide}>Aucune donnée sur cette période.</p>
      ) : (
        <table style={s.tableau}>
          <thead>
            <tr>
              {['Date', 'Factures', 'Chiffre d\'affaires', 'Marge'].map(h => (
                <th key={h} style={s.th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {caJours.map(ligne => (
              <tr key={ligne.jour}>
                <td style={s.td}>{new Date(ligne.jour).toLocaleDateString('fr-FR')}</td>
                <td style={{ ...s.td, textAlign: 'center' }}>{ligne.nb_factures}</td>
                <td style={{ ...s.td, textAlign: 'right' }}>
                  {Number(ligne.chiffre_affaires).toFixed(3)} TND
                </td>
                <td style={{ ...s.td, textAlign: 'right', color: '#27ae60' }}>
                  {Number(ligne.marge_beneficiaire).toFixed(3)} TND
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Carte({ titre, valeur, couleur }) {
  return (
    <div style={s.carte}>
      <p style={s.carteTitre}>{titre}</p>
      <p style={{ ...s.carteValeur, color: couleur }}>{valeur}</p>
    </div>
  );
}

const s = {
  grille: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '1rem',
    marginBottom: '2rem',
  },
  carte: {
    backgroundColor: '#fff',
    borderRadius: '8px',
    padding: '1.25rem',
    boxShadow: '0 1px 6px rgba(0,0,0,0.08)',
  },
  carteTitre: {
    fontSize: '0.78rem',
    fontWeight: '700',
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginBottom: '0.5rem',
  },
  carteValeur: {
    fontSize: '1.6rem',
    fontWeight: '800',
    margin: 0,
  },
  sousTitre: {
    fontSize: '1rem',
    color: '#1a1a2e',
    marginBottom: '0.75rem',
  },
  blocRapport: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    backgroundColor: '#fff',
    borderRadius: '8px',
    padding: '1rem 1.25rem',
    boxShadow: '0 1px 6px rgba(0,0,0,0.08)',
    marginTop: '1.5rem',
    marginBottom: '0.5rem',
  },
  rapportTitre: {
    flex: 1,
  },
  rapportDesc: {
    fontSize: '0.82rem',
    color: '#888',
    margin: 0,
  },
  rapportControles: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flexShrink: 0,
  },
  selectMois: {
    padding: '0.45rem 0.75rem',
    borderRadius: '6px',
    border: '1.5px solid #dde',
    fontSize: '0.9rem',
    color: '#1a1a2e',
    backgroundColor: '#fff',
    cursor: 'pointer',
  },
  boutonExport: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.45rem 1rem',
    backgroundColor: '#0d1635',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  tableau: {
    width: '100%',
    borderCollapse: 'collapse',
    backgroundColor: '#fff',
    borderRadius: '8px',
    boxShadow: '0 1px 6px rgba(0,0,0,0.08)',
    overflow: 'hidden',
  },
  th: {
    padding: '0.65rem 1rem',
    backgroundColor: '#f8f9fa',
    fontSize: '0.78rem',
    fontWeight: '700',
    color: '#555',
    textTransform: 'uppercase',
    borderBottom: '2px solid #e9ecef',
    textAlign: 'left',
  },
  td: {
    padding: '0.65rem 1rem',
    borderBottom: '1px solid #f0f0f0',
    fontSize: '0.95rem',
    color: '#1a1a2e',
  },
  erreur: {
    color: '#c0392b',
    backgroundColor: '#fdecea',
    padding: '0.75rem 1rem',
    borderRadius: '6px',
  },
  chargement: { color: '#888' },
  vide: { color: '#aaa', fontStyle: 'italic' },
};
