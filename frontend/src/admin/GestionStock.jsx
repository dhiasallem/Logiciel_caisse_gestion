import { useState, useEffect } from 'react';
import api from '../api.js';

export default function GestionStock() {
  const [alertes, setAlertes]           = useState([]);
  const [produits, setProduits]         = useState([]);
  const [mouvements, setMouvements]     = useState([]);
  const [produitHisto, setProduitHisto] = useState('');

  // Formulaire réapprovisionnement
  const [formeEntree, setFormeEntree]   = useState(null); // { produit_id, designation }

  // Formulaire ajustement
  const [formeAjust, setFormeAjust]     = useState({ produit_id: '', nouvelle_quantite: '', motif: '' });

  const [enCours, setEnCours]   = useState(false);
  const [erreur, setErreur]     = useState('');
  const [message, setMessage]   = useState('');

  const chargerAlertes = () =>
    api.get('/stock/alertes').then(r => setAlertes(r.data)).catch(() => {});

  useEffect(() => {
    chargerAlertes();
    api.get('/produits').then(r => setProduits(r.data)).catch(() => {});
  }, []);

  // Réapprovisionnement
  async function soumettreEntree(e) {
    e.preventDefault();
    setErreur(''); setEnCours(true);
    const { produit_id, quantite, prix_achat, motif } = formeEntree;
    try {
      await api.post('/stock/entree', {
        produit_id,
        quantite: Number(quantite),
        prix_achat: prix_achat ? Number(prix_achat) : undefined,
        motif: motif || undefined,
      });
      setMessage(`Réapprovisionnement enregistré.`);
      setFormeEntree(null);
      chargerAlertes();
    } catch (err) {
      setErreur(err.response?.data?.erreur ?? 'Erreur lors du réapprovisionnement.');
    } finally {
      setEnCours(false);
    }
  }

  // Ajustement
  async function soumettreAjustement(e) {
    e.preventDefault();
    setErreur(''); setEnCours(true);
    try {
      const r = await api.post('/stock/ajustement', {
        produit_id:        formeAjust.produit_id,
        nouvelle_quantite: Number(formeAjust.nouvelle_quantite),
        motif:             formeAjust.motif,
      });
      setMessage(`Ajustement effectué (écart : ${r.data.ecart > 0 ? '+' : ''}${r.data.ecart}).`);
      setFormeAjust({ produit_id: '', nouvelle_quantite: '', motif: '' });
      chargerAlertes();
    } catch (err) {
      setErreur(err.response?.data?.erreur ?? 'Erreur lors de l\'ajustement.');
    } finally {
      setEnCours(false);
    }
  }

  // Historique mouvements
  async function chargerHistorique(id) {
    setProduitHisto(id);
    if (!id) { setMouvements([]); return; }
    try {
      const r = await api.get(`/stock/mouvements/${id}`);
      setMouvements(r.data);
    } catch {
      setErreur('Impossible de charger l\'historique.');
    }
  }

  const typeBadge = (type) => {
    const couleurs = { entree: '#27ae60', sortie: '#c0392b', ajustement: '#e67e22' };
    return { color: couleurs[type] ?? '#555', fontWeight: 700, textTransform: 'capitalize' };
  };

  function exporterCSV() {
    const entetes = ['Désignation', 'Catégorie', 'Stock', 'Seuil alerte', 'Prix achat TND', 'Prix vente TND', 'Statut'];
    const lignes = produits.map(p => {
      const stock = Number(p.qte_stock);
      const seuil = Number(p.seuil_alerte ?? 5);
      const statut = stock <= 0 ? 'Épuisé' : stock <= seuil ? 'En alerte' : 'OK';
      return [
        p.designation,
        p.categorie ?? '',
        stock,
        seuil,
        Number(p.prix_achat).toFixed(3),
        Number(p.prix_vente).toFixed(3),
        statut,
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(';');
    });
    const csv = '﻿' + [entetes.join(';'), ...lignes].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={s.colonnes}>
      {/* Colonne gauche */}
      <div style={s.colonneGauche}>

        {erreur  && <p style={s.erreur}>{erreur}</p>}
        {message && <p style={s.succes}>{message}</p>}

        {/* Alertes */}
        <div style={s.section}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
            <h3 style={{ ...s.sousTitre, marginBottom: 0 }}>Produits en alerte de stock ({alertes.length})</h3>
            {produits.length > 0 && (
              <button style={s.boutonCsv} onClick={exporterCSV}>
                ↓ Exporter CSV
              </button>
            )}
          </div>
          {alertes.length === 0 ? (
            <p style={s.vide}>Aucune alerte — tous les stocks sont suffisants.</p>
          ) : (
            <table style={s.tableau}>
              <thead>
                <tr>
                  {['Désignation', 'Stock', 'Seuil', 'Action'].map(h => (
                    <th key={h} style={s.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {alertes.map(p => (
                  <tr key={p.id}>
                    <td style={s.td}>{p.designation}</td>
                    <td style={{ ...s.td, textAlign: 'center', color: '#e67e22', fontWeight: 700 }}>
                      {p.qte_stock}
                    </td>
                    <td style={{ ...s.td, textAlign: 'center' }}>{p.seuil_alerte}</td>
                    <td style={s.td}>
                      <button
                        style={s.boutonAction}
                        onClick={() => {
                          setFormeEntree({ produit_id: p.id, designation: p.designation, quantite: '', prix_achat: '', motif: '' });
                          setErreur(''); setMessage('');
                        }}
                      >
                        Réapprovisionner
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Formulaire réapprovisionnement */}
        {formeEntree && (
          <div style={s.formeBloc}>
            <h3 style={s.sousTitre}>Réapprovisionnement — {formeEntree.designation}</h3>
            <form onSubmit={soumettreEntree} style={s.formeLigne}>
              <div style={s.champGroupe}>
                <label style={s.label}>Quantité *</label>
                <input style={s.champ} type="number" min="1" required
                  value={formeEntree.quantite}
                  onChange={e => setFormeEntree(f => ({ ...f, quantite: e.target.value }))} />
              </div>
              <div style={s.champGroupe}>
                <label style={s.label}>Nouveau prix d'achat</label>
                <input style={s.champ} type="number" step="0.001"
                  value={formeEntree.prix_achat}
                  onChange={e => setFormeEntree(f => ({ ...f, prix_achat: e.target.value }))} />
              </div>
              <div style={{ ...s.champGroupe, flex: 2 }}>
                <label style={s.label}>Motif</label>
                <input style={s.champ} type="text" placeholder="Réapprovisionnement"
                  value={formeEntree.motif}
                  onChange={e => setFormeEntree(f => ({ ...f, motif: e.target.value }))} />
              </div>
              <div style={s.champGroupe}>
                <label style={s.label}>&nbsp;</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button style={s.boutonPrimaire} type="submit" disabled={enCours}>
                    {enCours ? '…' : 'Valider'}
                  </button>
                  <button style={s.boutonSecondaire} type="button" onClick={() => setFormeEntree(null)}>
                    Annuler
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Formulaire ajustement */}
        <div style={s.section}>
          <h3 style={s.sousTitre}>Ajustement d'inventaire</h3>
          <form onSubmit={soumettreAjustement} style={s.formeLigne}>
            <div style={s.champGroupe}>
              <label style={s.label}>Produit *</label>
              <select style={s.champ} required
                value={formeAjust.produit_id}
                onChange={e => setFormeAjust(f => ({ ...f, produit_id: e.target.value }))}>
                <option value="">— Choisir —</option>
                {produits.map(p => (
                  <option key={p.id} value={p.id}>{p.designation}</option>
                ))}
              </select>
            </div>
            <div style={s.champGroupe}>
              <label style={s.label}>Nouvelle quantité *</label>
              <input style={s.champ} type="number" min="0" required
                value={formeAjust.nouvelle_quantite}
                onChange={e => setFormeAjust(f => ({ ...f, nouvelle_quantite: e.target.value }))} />
            </div>
            <div style={{ ...s.champGroupe, flex: 2 }}>
              <label style={s.label}>Motif *</label>
              <input style={s.champ} type="text" required placeholder="Ex. : Inventaire physique"
                value={formeAjust.motif}
                onChange={e => setFormeAjust(f => ({ ...f, motif: e.target.value }))} />
            </div>
            <div style={s.champGroupe}>
              <label style={s.label}>&nbsp;</label>
              <button style={s.boutonPrimaire} type="submit" disabled={enCours}>
                {enCours ? '…' : 'Ajuster'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Colonne droite : historique */}
      <div style={s.colonneDroite}>
        <h3 style={s.sousTitre}>Historique des mouvements</h3>
        <select style={{ ...s.champ, width: '100%', marginBottom: '1rem' }}
          value={produitHisto}
          onChange={e => chargerHistorique(e.target.value)}>
          <option value="">— Choisir un produit —</option>
          {produits.map(p => (
            <option key={p.id} value={p.id}>{p.designation}</option>
          ))}
        </select>

        {mouvements.length === 0 ? (
          <p style={s.vide}>Sélectionner un produit pour voir ses mouvements.</p>
        ) : (
          <table style={s.tableau}>
            <thead>
              <tr>
                {['Date', 'Type', 'Qté', 'Motif'].map(h => (
                  <th key={h} style={s.th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {mouvements.map(m => (
                <tr key={m.id}>
                  <td style={s.td}>
                    {new Date(m.date_mouvement).toLocaleDateString('fr-FR')}
                  </td>
                  <td style={{ ...s.td, ...typeBadge(m.type) }}>{m.type}</td>
                  <td style={{ ...s.td, textAlign: 'center' }}>
                    {m.quantite > 0 ? '+' : ''}{m.quantite}
                  </td>
                  <td style={s.td}>{m.motif}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const s = {
  colonnes: { display: 'flex', gap: '1.5rem', alignItems: 'flex-start' },
  colonneGauche: { flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' },
  colonneDroite: { width: '340px', flexShrink: 0 },
  section: {},
  sousTitre: { fontSize: '0.95rem', fontWeight: '700', color: '#1a1a2e', marginBottom: '0.6rem' },
  formeBloc: {
    backgroundColor: '#fff', borderRadius: '8px',
    padding: '1rem', boxShadow: '0 1px 6px rgba(0,0,0,0.08)',
  },
  formeLigne: { display: 'flex', gap: '0.75rem', alignItems: 'flex-end', flexWrap: 'wrap' },
  champGroupe: { display: 'flex', flexDirection: 'column', gap: '0.3rem', flex: 1 },
  label: { fontSize: '0.75rem', fontWeight: '600', color: '#555', textTransform: 'uppercase' },
  champ: {
    padding: '0.55rem 0.75rem', border: '1px solid #ccc',
    borderRadius: '6px', fontSize: '0.9rem',
  },
  tableau: {
    width: '100%', borderCollapse: 'collapse', backgroundColor: '#fff',
    borderRadius: '8px', boxShadow: '0 1px 6px rgba(0,0,0,0.08)',
  },
  th: {
    padding: '0.55rem 0.75rem', backgroundColor: '#f8f9fa',
    fontSize: '0.75rem', fontWeight: '700', color: '#555',
    textTransform: 'uppercase', borderBottom: '2px solid #e9ecef', textAlign: 'left',
  },
  td: { padding: '0.55rem 0.75rem', borderBottom: '1px solid #f0f0f0', fontSize: '0.88rem' },
  boutonPrimaire: {
    padding: '0.55rem 1rem', backgroundColor: '#1a1a2e', color: '#fff',
    border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '0.88rem',
  },
  boutonSecondaire: {
    padding: '0.55rem 1rem', backgroundColor: 'transparent', color: '#555',
    border: '1px solid #ccc', borderRadius: '6px', cursor: 'pointer', fontSize: '0.88rem',
  },
  boutonAction: {
    padding: '0.3rem 0.75rem', backgroundColor: '#f0f2f5', color: '#1a1a2e',
    border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer', fontSize: '0.82rem',
  },
  erreur: {
    color: '#c0392b', backgroundColor: '#fdecea', padding: '0.6rem 0.85rem',
    borderRadius: '6px', fontSize: '0.88rem',
  },
  succes: {
    color: '#1e8449', backgroundColor: '#eafaf1', padding: '0.6rem 0.85rem',
    borderRadius: '6px', fontSize: '0.88rem',
  },
  vide: { color: '#aaa', fontStyle: 'italic', fontSize: '0.88rem' },
  boutonCsv: {
    padding: '0.35rem 0.85rem', backgroundColor: '#eafaf1', color: '#1e8449',
    border: '1px solid #27ae60', borderRadius: '6px', cursor: 'pointer',
    fontSize: '0.82rem', fontWeight: '600',
  },
};
