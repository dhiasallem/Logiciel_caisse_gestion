import { useState, useEffect } from 'react';
import api from '../api.js';
import { Search, Plus, Pencil, Trash2, Camera } from 'lucide-react';
import ScannerCamera from '../composants/ScannerCamera.jsx';

const CATEGORIES = [
  'Fournitures et accessoires',
  'Papier',
  'Fourniture de bricolage',
  'Cadeau',
  'Cartable et trousse',
];

const FORME_VIDE = {
  code_barre: '', designation: '', categorie: '',
  prix_achat: '', prix_vente: '', qte_stock: '', seuil_alerte: '', image_url: '',
};

export default function GestionProduits() {
  const [produits, setProduits]       = useState([]);
  const [recherche, setRecherche]     = useState('');
  const [forme, setForme]             = useState(null);   // null = fermé
  const [enCours, setEnCours]         = useState(false);
  const [erreur, setErreur]           = useState('');
  const [message, setMessage]         = useState('');
  const [scannerVisible, setScannerVisible]               = useState(false);
  const [scannerRechercheVisible, setScannerRechercheVisible] = useState(false);

  const charger = () =>
    api.get('/produits')
      .then(r => setProduits(r.data))
      .catch(() => setErreur('Impossible de charger les produits.'));

  useEffect(() => { charger(); }, []);

  const terme = recherche.toLowerCase().trim();
  const produitsFiltres = produits.filter(p =>
    p.designation.toLowerCase().includes(terme) ||
    (p.code_barre && p.code_barre.includes(terme))
  );

  function ouvrirNouveauProduit() {
    setForme({ ...FORME_VIDE, _mode: 'creation' });
    setErreur('');
    setMessage('');
  }

  function ouvrirModification(p) {
    setForme({
      _mode: 'modification',
      _id: p.id,
      _version: p.version,
      code_barre:   p.code_barre ?? '',
      designation:  p.designation,
      categorie:    p.categorie ?? '',
      prix_achat:   p.prix_achat,
      prix_vente:   p.prix_vente,
      qte_stock:    p.qte_stock,
      seuil_alerte: p.seuil_alerte,
      image_url:    p.image_url ?? '',
    });
    setErreur('');
    setMessage('');
  }

  async function soumettre(e) {
    e.preventDefault();
    setErreur('');
    setEnCours(true);
    try {
      if (forme._mode === 'creation') {
        await api.post('/produits', {
          code_barre:   forme.code_barre || null,
          designation:  forme.designation,
          categorie:    forme.categorie,
          prix_achat:   Number(forme.prix_achat),
          prix_vente:   Number(forme.prix_vente),
          qte_stock:    Number(forme.qte_stock),
          seuil_alerte: Number(forme.seuil_alerte),
          image_url:    forme.image_url || null,
        });
        setMessage('Produit créé.');
      } else {
        await api.put(`/produits/${forme._id}`, {
          designation:  forme.designation,
          categorie:    forme.categorie,
          prix_achat:   Number(forme.prix_achat),
          prix_vente:   Number(forme.prix_vente),
          seuil_alerte: Number(forme.seuil_alerte),
          version:      forme._version,
          image_url:    forme.image_url || null,
        });
        setMessage('Produit modifié.');
      }
      setForme(null);
      await charger();
    } catch (err) {
      setErreur(err.response?.data?.erreur ?? 'Erreur lors de l\'enregistrement.');
    } finally {
      setEnCours(false);
    }
  }

  async function desactiver(p) {
    if (!window.confirm(`Désactiver « ${p.designation} » ?`)) return;
    setErreur('');
    try {
      await api.delete(`/produits/${p.id}`);
      setMessage('Produit désactivé.');
      await charger();
    } catch (err) {
      setErreur(err.response?.data?.erreur ?? 'Erreur lors de la désactivation.');
    }
  }

  return (
    <div>
      {scannerVisible && (
        <ScannerCamera
          onDetecte={code => {
            setForme(f => ({ ...f, code_barre: code }));
            setScannerVisible(false);
          }}
          onFermer={() => setScannerVisible(false)}
        />
      )}
      {scannerRechercheVisible && (
        <ScannerCamera
          onDetecte={code => {
            setRecherche(code);
            setScannerRechercheVisible(false);
          }}
          onFermer={() => setScannerRechercheVisible(false)}
        />
      )}

      <div style={s.barreActions}>
        <div style={s.champRechercheBloc}>
          <Search size={15} color="#aaa" style={{ flexShrink: 0 }} />
          <input
            style={s.champRecherche}
            placeholder="Rechercher par désignation ou code-barres…"
            value={recherche}
            onChange={e => setRecherche(e.target.value)}
          />
          <button
            type="button"
            style={s.boutonCameraRecherche}
            onClick={() => setScannerRechercheVisible(true)}
            title="Scanner un code-barres"
          >
            <Camera size={16} />
          </button>
        </div>
        <button style={{ ...s.boutonPrimaire, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }} onClick={ouvrirNouveauProduit}>
          <Plus size={15} /> Nouveau produit
        </button>
      </div>

      {erreur  && <p style={s.erreur}>{erreur}</p>}
      {message && <p style={s.succes}>{message}</p>}

      {/* Formulaire création / modification */}
      {forme && (
        <div style={s.formulaireBloc}>
          <h3 style={s.formTitre}>
            {forme._mode === 'creation' ? 'Nouveau produit' : `Modifier — ${forme.designation}`}
          </h3>
          <form onSubmit={soumettre} style={s.grilleForme}>
            {/* Champs texte et nombre */}
            {[
              { champ: 'designation',  label: 'Désignation *', type: 'text',   requis: true },
              { champ: 'prix_achat',   label: 'Prix achat *',  type: 'number', requis: true },
              { champ: 'prix_vente',   label: 'Prix vente *',  type: 'number', requis: true },
              { champ: 'qte_stock',    label: 'Stock initial', type: 'number', requis: false, cache: forme._mode === 'modification' },
              { champ: 'seuil_alerte', label: 'Seuil alerte',  type: 'number', requis: false },
            ].filter(f => !f.cache).map(({ champ, label, type, requis }) => (
              <div key={champ} style={s.champGroupe}>
                <label style={s.label}>{label}</label>
                <input
                  style={s.champ}
                  type={type}
                  step={type === 'number' ? '0.001' : undefined}
                  required={requis}
                  value={forme[champ]}
                  onChange={e => setForme(f => ({ ...f, [champ]: e.target.value }))}
                />
              </div>
            ))}

            {/* Code-barres avec bouton scanner */}
            <div style={s.champGroupe}>
              <label style={s.label}>Code-barres</label>
              <div style={s.champCodeBarre}>
                <input
                  style={{ ...s.champ, flex: 1 }}
                  type="text"
                  placeholder="Scanner ou saisir manuellement"
                  value={forme.code_barre}
                  onChange={e => setForme(f => ({ ...f, code_barre: e.target.value }))}
                />
                <button
                  type="button"
                  style={s.boutonCamera}
                  onClick={() => setScannerVisible(true)}
                  title="Scanner avec la caméra"
                >
                  <Camera size={16} />
                </button>
              </div>
            </div>

            {/* Champ catégorie — liste fixe */}
            <div style={s.champGroupe}>
              <label style={s.label}>Catégorie</label>
              <select
                style={s.champ}
                value={forme.categorie}
                onChange={e => setForme(f => ({ ...f, categorie: e.target.value }))}
              >
                <option value="">— Choisir —</option>
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Avertissement vente à perte */}
            {Number(forme.prix_vente) > 0 && Number(forme.prix_achat) > 0 &&
             Number(forme.prix_vente) <= Number(forme.prix_achat) && (
              <div style={{ ...s.alertePrix, gridColumn: '1 / -1' }}>
                ⚠ Prix de vente ({Number(forme.prix_vente).toFixed(3)}) ≤ prix d'achat ({Number(forme.prix_achat).toFixed(3)}) — vente à perte.
              </div>
            )}

            {/* Champ image URL — pleine largeur */}
            <div style={{ ...s.champGroupe, gridColumn: '1 / -1' }}>
              <label style={s.label}>Image (URL internet)</label>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                <input
                  style={{ ...s.champ, flex: 1 }}
                  type="url"
                  placeholder="https://exemple.com/image.jpg"
                  value={forme.image_url}
                  onChange={e => setForme(f => ({ ...f, image_url: e.target.value }))}
                />
                {forme.image_url && (
                  <img
                    src={forme.image_url}
                    alt="Aperçu"
                    style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 6, border: '1px solid #ddd', flexShrink: 0 }}
                    onError={e => { e.currentTarget.style.display = 'none'; }}
                  />
                )}
              </div>
            </div>
            <div style={s.actionsFormulaire}>
              <button style={s.boutonPrimaire} type="submit" disabled={enCours}>
                {enCours ? 'Enregistrement…' : 'Enregistrer'}
              </button>
              <button style={s.boutonSecondaire} type="button" onClick={() => setForme(null)}>
                Annuler
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Liste des produits */}
      <table style={s.tableau}>
        <thead>
          <tr>
            {['Désignation', 'Code-barres', 'Catégorie', 'Prix vente', 'Stock', 'Seuil', 'Actions'].map(h => (
              <th key={h} style={s.th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {produitsFiltres.length === 0 ? (
            <tr><td colSpan={7} style={s.vide}>Aucun produit trouvé.</td></tr>
          ) : produitsFiltres.map(p => {
            const enAlerte = Number(p.qte_stock) <= Number(p.seuil_alerte);
            return (
              <tr key={p.id} style={enAlerte ? s.ligneAlerte : {}}>
                <td style={s.td}>{p.designation}</td>
                <td style={{ ...s.td, fontFamily: 'monospace', fontSize: '0.82rem', color: p.code_barre ? '#333' : '#ccc' }}>
                  {p.code_barre ?? '—'}
                </td>
                <td style={s.td}>{p.categorie}</td>
                <td style={{ ...s.td, textAlign: 'right' }}>
                  {Number(p.prix_vente).toFixed(3)}
                </td>
                <td style={{ ...s.td, textAlign: 'center', color: enAlerte ? '#e67e22' : undefined, fontWeight: enAlerte ? 700 : undefined }}>
                  {p.qte_stock}
                </td>
                <td style={{ ...s.td, textAlign: 'center' }}>{p.seuil_alerte}</td>
                <td style={{ ...s.td, display: 'flex', gap: '0.5rem' }}>
                  <button style={{ ...s.boutonAction, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }} onClick={() => ouvrirModification(p)}>
                    <Pencil size={13} /> Modifier
                  </button>
                  <button style={{ ...s.boutonDanger, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }} onClick={() => desactiver(p)}>
                    <Trash2 size={13} /> Désactiver
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const s = {
  barreActions: { display: 'flex', gap: '1rem', marginBottom: '1rem', alignItems: 'center' },
  champRechercheBloc: {
    flex: 1, display: 'flex', alignItems: 'center', gap: '0.5rem',
    border: '1px solid #ccc', borderRadius: '6px', padding: '0 0.65rem',
    backgroundColor: '#fff',
  },
  champRecherche: {
    flex: 1, padding: '0.6rem 0', border: 'none', outline: 'none',
    fontSize: '0.95rem', backgroundColor: 'transparent',
  },
  boutonCameraRecherche: {
    background: 'none', border: 'none', cursor: 'pointer', padding: '0.2rem',
    display: 'flex', alignItems: 'center', color: '#0d1635', flexShrink: 0,
  },
  formulaireBloc: {
    backgroundColor: '#fff', borderRadius: '8px',
    padding: '1.25rem', marginBottom: '1.25rem',
    boxShadow: '0 1px 6px rgba(0,0,0,0.08)',
  },
  formTitre: { marginBottom: '1rem', color: '#1a1a2e' },
  grilleForme: {
    display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '0.75rem',
  },
  champGroupe: { display: 'flex', flexDirection: 'column', gap: '0.3rem' },
  label: { fontSize: '0.78rem', fontWeight: '600', color: '#555', textTransform: 'uppercase' },
  champCodeBarre: {
    display: 'flex',
    gap: '0.4rem',
    alignItems: 'center',
  },
  boutonCamera: {
    padding: '0.45rem 0.65rem',
    backgroundColor: '#0d1635',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
  },
  alertePrix: {
    backgroundColor: '#fff8e1',
    border: '1px solid #f9ca24',
    color: '#7d6608',
    padding: '0.5rem 0.85rem',
    borderRadius: '6px',
    fontSize: '0.85rem',
    fontWeight: '600',
  },
  champ: {
    padding: '0.55rem 0.75rem', border: '1px solid #ccc',
    borderRadius: '6px', fontSize: '0.95rem',
  },
  actionsFormulaire: {
    gridColumn: '1 / -1', display: 'flex', gap: '0.75rem', marginTop: '0.25rem',
  },
  tableau: {
    width: '100%', borderCollapse: 'collapse', backgroundColor: '#fff',
    borderRadius: '8px', boxShadow: '0 1px 6px rgba(0,0,0,0.08)', overflow: 'hidden',
  },
  th: {
    padding: '0.65rem 1rem', backgroundColor: '#f8f9fa',
    fontSize: '0.78rem', fontWeight: '700', color: '#555',
    textTransform: 'uppercase', borderBottom: '2px solid #e9ecef', textAlign: 'left',
  },
  td: { padding: '0.65rem 1rem', borderBottom: '1px solid #f0f0f0', fontSize: '0.9rem' },
  ligneAlerte: { backgroundColor: '#fff8e1' },
  boutonPrimaire: {
    padding: '0.55rem 1.1rem', backgroundColor: '#1a1a2e', color: '#fff',
    border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '0.9rem',
  },
  boutonSecondaire: {
    padding: '0.55rem 1.1rem', backgroundColor: 'transparent', color: '#555',
    border: '1px solid #ccc', borderRadius: '6px', cursor: 'pointer', fontSize: '0.9rem',
  },
  boutonAction: {
    padding: '0.3rem 0.75rem', backgroundColor: '#f0f2f5', color: '#1a1a2e',
    border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer', fontSize: '0.85rem',
  },
  boutonDanger: {
    padding: '0.3rem 0.75rem', backgroundColor: 'transparent', color: '#c0392b',
    border: '1px solid #c0392b', borderRadius: '4px', cursor: 'pointer', fontSize: '0.85rem',
  },
  erreur: {
    color: '#c0392b', backgroundColor: '#fdecea', padding: '0.6rem 0.85rem',
    borderRadius: '6px', marginBottom: '0.75rem', fontSize: '0.9rem',
  },
  succes: {
    color: '#1e8449', backgroundColor: '#eafaf1', padding: '0.6rem 0.85rem',
    borderRadius: '6px', marginBottom: '0.75rem', fontSize: '0.9rem',
  },
  vide: { textAlign: 'center', padding: '2rem', color: '#aaa' },
};
