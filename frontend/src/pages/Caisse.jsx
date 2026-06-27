import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import api from '../api.js';
import FactureImprimable from '../composants/FactureImprimable.jsx';
import DevisImprimable from '../composants/DevisImprimable.jsx';
import ScannerCamera from '../composants/ScannerCamera.jsx';
import {
  Search, Camera, Keyboard, ShoppingCart, Settings, Users, LogOut,
  X, Pencil, FileText, Wrench, Gift, BookOpen, Package,
  Printer, CheckCircle, Trash2, Plus, Bookmark, CreditCard, KeyRound, ClipboardList,
} from 'lucide-react';
import ModalChangerMotDePasse from '../composants/ModalChangerMotDePasse.jsx';
import IndicateurServeur from '../composants/IndicateurServeur.jsx';
import { jouerBip, jouerBipErreur } from '../utils/bip.js';

function IconeCategorie({ categorie, size = 20, color = '#0d1635' }) {
  const p = { size, color, strokeWidth: 1.75 };
  switch (categorie) {
    case 'Fournitures et accessoires': return <Pencil {...p} />;
    case 'Papier':                     return <FileText {...p} />;
    case 'Fourniture de bricolage':    return <Wrench {...p} />;
    case 'Cadeau':                     return <Gift {...p} />;
    case 'Cartable et trousse':        return <BookOpen {...p} />;
    default:                           return <Package {...p} />;
  }
}

function ImageProduit({ imageUrl, categorie, designation }) {
  const [erreur, setErreur] = useState(false);
  if (!imageUrl || erreur) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '90px', opacity: 0.55 }}>
        <IconeCategorie categorie={categorie} size={42} />
      </div>
    );
  }
  return (
    <img
      src={imageUrl}
      alt={designation}
      style={{ width: '100%', height: '90px', objectFit: 'cover', display: 'block' }}
      onError={() => setErreur(true)}
    />
  );
}

export default function Caisse() {
  const { utilisateur, deconnexion } = useAuth();
  const navigate = useNavigate();

  const [recherche, setRecherche]             = useState('');
  const [tousLesProduits, setTousLesProduits] = useState([]);
  const [masquerEpuises, setMasquerEpuises]     = useState(() => localStorage.getItem('masquerEpuises') === 'true');
  const [categorieActive, setCategorieActive]   = useState(null); // null = tout afficher
  const champRef = useRef(null);

  const [panier, setPanier] = useState([]);

  const [remise, setRemise]             = useState(0);
  const [modeCredit, setModeCredit]     = useState(false);
  const [clients, setClients]           = useState([]);
  const [clientChoisi, setClientChoisi] = useState('');
  const [montantRecu, setMontantRecu]   = useState('');
  const [soldeClient, setSoldeClient]   = useState(null);

  const [enCours, setEnCours]           = useState(false);
  const [erreur, setErreur]             = useState('');
  const [alerte, setAlerte]             = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [devisConfirmation, setDevisConfirmation] = useState(null);
  const [aideVisible, setAideVisible]               = useState(false);
  const [scannerVisible, setScannerVisible]         = useState(false);
  const [mdpVisible, setMdpVisible]                 = useState(false);

  // Charger tous les produits au montage
  useEffect(() => {
    api.get('/produits')
      .then(r => setTousLesProduits(r.data))
      .catch(() => setErreur('Impossible de charger les produits.'));
    champRef.current?.focus();
  }, []);

  // Raccourcis clavier globaux
  useEffect(() => {
    function handleRaccourci(e) {
      const cible = e.target.tagName;
      const dansChamp = ['INPUT', 'SELECT', 'TEXTAREA'].includes(cible);

      // F1 — afficher/masquer l'aide
      if (e.key === 'F1') {
        e.preventDefault();
        setAideVisible(v => !v);
        return;
      }

      // F2 — focus la barre de recherche
      if (e.key === 'F2') {
        e.preventDefault();
        champRef.current?.focus();
        champRef.current?.select();
        return;
      }

      // Ctrl+B — ouvrir/fermer le scanner caméra (B = Barcode)
      if (e.key === 'b' && e.ctrlKey) {
        e.preventDefault();
        setScannerVisible(v => !v);
        return;
      }

      // Echap — fermer le scanner, l'aide, ou vider la recherche
      if (e.key === 'Escape') {
        if (scannerVisible) { setScannerVisible(false); return; }
        if (aideVisible) { setAideVisible(false); return; }
        setRecherche('');
        champRef.current?.focus();
        return;
      }

      // F10 — valider la vente
      if (e.key === 'F10') {
        e.preventDefault();
        if (!enCours && panier.length > 0) validerVente();
        return;
      }

      // Ctrl+Suppr — vider le panier
      if (e.key === 'Delete' && e.ctrlKey) {
        e.preventDefault();
        viderPanier();
        return;
      }

      // + ou = — augmenter la remise de 5%
      if (!dansChamp && (e.key === '+' || e.key === '=')) {
        setRemise(v => Math.min(100, v + 5));
        return;
      }

      // - — diminuer la remise de 5%
      if (!dansChamp && e.key === '-') {
        setRemise(v => Math.max(0, v - 5));
        return;
      }

      // 0 — réinitialiser la remise à 0
      if (!dansChamp && e.key === '0') {
        setRemise(0);
        return;
      }
    }

    window.addEventListener('keydown', handleRaccourci);
    return () => window.removeEventListener('keydown', handleRaccourci);
  }, [aideVisible, scannerVisible, enCours, panier]);

  // Filtrage local par designation / categorie / stock
  const produitsFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();
    return tousLesProduits.filter(p => {
      if (masquerEpuises && Number(p.qte_stock) <= 0) return false;
      if (categorieActive && p.categorie !== categorieActive) return false;
      if (!terme) return true;
      return (
        p.designation.toLowerCase().includes(terme) ||
        (p.code_barre || '').toLowerCase().includes(terme)
      );
    });
  }, [recherche, tousLesProduits, masquerEpuises, categorieActive]);

  // Catégories disponibles pour les chips (issues des produits chargés)
  const categoriesDisponibles = useMemo(() => {
    const ordre = [
      'Fournitures et accessoires', 'Papier', 'Fourniture de bricolage',
      'Cartable et trousse', 'Cadeau',
    ];
    const cats = [...new Set(tousLesProduits.map(p => p.categorie || 'Autres'))];
    return [...ordre.filter(c => cats.includes(c)), ...cats.filter(c => !ordre.includes(c))];
  }, [tousLesProduits]);

  // Groupement par categorie (ordre des categories defini)
  const ORDRE_CATEGORIES = [
    'Fournitures et accessoires',
    'Papier',
    'Fourniture de bricolage',
    'Cartable et trousse',
    'Cadeau',
  ];

  const produitsParCategorie = useMemo(() => {
    const groupes = {};
    for (const p of produitsFiltres) {
      const cat = p.categorie || 'Autres';
      if (!groupes[cat]) groupes[cat] = [];
      groupes[cat].push(p);
    }
    // Trier les categories selon l'ordre defini, puis les autres en fin
    const catsOrdonnees = [
      ...ORDRE_CATEGORIES.filter(c => groupes[c]),
      ...Object.keys(groupes).filter(c => !ORDRE_CATEGORIES.includes(c)),
    ];
    return catsOrdonnees.map(cat => ({ categorie: cat, produits: groupes[cat] }));
  }, [produitsFiltres]);

  // Recharger les clients a chaque activation du mode credit
  useEffect(() => {
    if (modeCredit) {
      api.get('/clients')
        .then(r => setClients(r.data))
        .catch(() => setErreur('Impossible de charger la liste des clients.'));
    }
  }, [modeCredit]);

  // Charger le solde du client selectionne
  useEffect(() => {
    if (!clientChoisi) { setSoldeClient(null); return; }
    api.get(`/clients/${clientChoisi}/solde`)
      .then(r => setSoldeClient(r.data))
      .catch(() => setSoldeClient(null));
  }, [clientChoisi]);

  // --- Gestion du panier ---

  const ajouterAuPanier = useCallback((produit) => {
    setErreur('');
    setAlerte('');
    setPanier(prev => {
      const existant = prev.find(l => l.produit_id === produit.id);
      if (existant) {
        if (existant.quantite >= produit.qte_stock) {
          setAlerte(`Stock insuffisant pour « ${produit.designation} » (disponible : ${produit.qte_stock}).`);
          return prev;
        }
        return prev.map(l =>
          l.produit_id === produit.id
            ? { ...l, quantite: l.quantite + 1 }
            : l
        );
      }
      if (produit.qte_stock <= 0) {
        setAlerte(`« ${produit.designation} » est en rupture de stock.`);
        return prev;
      }
      return [...prev, {
        produit_id:  produit.id,
        designation: produit.designation,
        prix_vente:  Number(produit.prix_vente),
        qte_stock:   Number(produit.qte_stock),
        quantite:    1,
      }];
    });
  }, []);

  // Scan caméra : quand un code est détecté, on cherche le produit
  async function handleCodeCamera(code) {
    setScannerVisible(false);
    setErreur('');
    setAlerte('');
    try {
      const r = await api.get(`/produits/code-barre/${encodeURIComponent(code)}`);
      jouerBip();
      ajouterAuPanier(r.data);
    } catch (err) {
      jouerBipErreur();
      if (err.response?.status === 404) {
        setAlerte(`Code-barres « ${code} » introuvable dans le catalogue.`);
      } else {
        setErreur('Erreur lors de la recherche du produit.');
      }
    }
  }

  // Scan code-barres : recherche exacte sur Entree
  async function handleTouche(e) {
    if (e.key !== 'Enter') return;
    const code = recherche.trim();
    if (!code) return;
    setErreur('');
    setAlerte('');
    try {
      const r = await api.get(`/produits/code-barre/${encodeURIComponent(code)}`);
      jouerBip();
      ajouterAuPanier(r.data);
      setRecherche('');
    } catch (err) {
      if (err.response?.status === 404) {
        // Pas de code-barres exact : les cartes filtrées restent visibles, pas de bip
      } else {
        jouerBipErreur();
        setErreur('Erreur lors de la recherche du produit.');
      }
    }
  }

  function changerQuantite(produit_id, valeur) {
    const qte = parseInt(valeur, 10);
    if (isNaN(qte) || qte < 1) return;
    setPanier(prev => prev.map(l => {
      if (l.produit_id !== produit_id) return l;
      if (qte > l.qte_stock) {
        setAlerte(`Stock insuffisant pour « ${l.designation} » (max : ${l.qte_stock}).`);
        return { ...l, quantite: l.qte_stock };
      }
      return { ...l, quantite: qte };
    }));
  }

  function supprimerLigne(produit_id) {
    setPanier(prev => prev.filter(l => l.produit_id !== produit_id));
  }

  function viderPanier() {
    setPanier([]);
    setRemise(0);
    setModeCredit(false);
    setClientChoisi('');
    setSoldeClient(null);
    setMontantRecu('');
    setErreur('');
    setAlerte('');
    setConfirmation(null);
    setDevisConfirmation(null);
    champRef.current?.focus();
  }

  const sousTotalFront = panier.reduce((acc, l) => acc + l.prix_vente * l.quantite, 0);
  const totalFront = sousTotalFront * (1 - remise / 100);

  // --- Validation de la vente ---

  async function validerVente() {
    setErreur('');
    setAlerte('');
    if (panier.length === 0) { setAlerte('Le panier est vide.'); return; }
    if (modeCredit && !clientChoisi) {
      setAlerte('Veuillez sélectionner un client pour une vente à crédit.');
      return;
    }
    setEnCours(true);
    try {
      const r = await api.post('/ventes', {
        user_id:   utilisateur.id,
        client_id: modeCredit ? clientChoisi : null,
        a_credit:  modeCredit,
        remise:    Number(remise),
        lignes:    panier.map(l => ({ produit_id: l.produit_id, quantite: l.quantite })),
      });
      const data = r.data;
      // Pour les ventes à crédit : récupérer le nouveau solde du client
      if (modeCredit && clientChoisi) {
        try {
          const soldeR = await api.get(`/clients/${clientChoisi}/solde`);
          data._solde_credit = soldeR.data.solde;
        } catch { /* solde non critique */ }
      }
      setConfirmation(data);
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        deconnexion();
        navigate('/connexion', { replace: true });
      } else {
        setErreur(err.response?.data?.erreur ?? 'Erreur lors de la validation de la vente.');
      }
    } finally {
      setEnCours(false);
    }
  }

  async function creerDevis() {
    setErreur(''); setAlerte('');
    if (panier.length === 0) { setAlerte('Le panier est vide.'); return; }
    setEnCours(true);
    try {
      const r = await api.post('/devis', {
        user_id:    utilisateur.id,
        client_id:  modeCredit ? clientChoisi || null : null,
        remise:     Number(remise),
        lignes:     panier.map(l => ({ produit_id: l.produit_id, quantite: l.quantite })),
      });
      setDevisConfirmation({ ...r.data, lignes: panier });
    } catch (err) {
      setErreur(err.response?.data?.erreur ?? 'Erreur lors de la création du devis.');
    } finally {
      setEnCours(false);
    }
  }

  // --- Ecran de confirmation apres vente reussie ---

  if (confirmation) {
    const clientNom = modeCredit
      ? clients.find(c => c.id === clientChoisi)?.nom ?? null
      : null;

    const lignesFacture = panier.map(l => ({
      designation:   l.designation,
      quantite:      l.quantite,
      prix_unitaire: l.prix_vente,
      sous_total:    l.prix_vente * l.quantite,
    }));

    return (
      <div style={s.page}>
        <div className="no-print" style={s.confirmationActions}>
          <div className="anim-pop" style={{ ...s.card, textAlign: 'center', maxWidth: 380 }}>
            <div style={s.checkmark}>
              <CheckCircle size={48} color="#27ae60" strokeWidth={1.5} />
            </div>
            <h2 style={{ color: '#1a1a2e', marginBottom: '0.5rem' }}>Vente enregistrée</h2>
            <p style={{ color: '#555', marginBottom: '0.5rem' }}>
              Facture <strong>{confirmation.numero}</strong>
            </p>
            <p style={s.totalConfirmation}>
              {Number(confirmation.montant_total).toFixed(3)} TND
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button style={s.boutonImprimer} onClick={() => window.print()}>
                <Printer size={15} /> Imprimer la facture
              </button>
              <button style={s.boutonPrimaire} onClick={viderPanier}>
                Nouvelle vente
              </button>
            </div>
          </div>
        </div>
        <FactureImprimable
          numero={confirmation.numero}
          date={new Date()}
          vendeur={utilisateur.login}
          client={clientNom}
          a_credit={modeCredit}
          remise={confirmation.remise}
          lignes={lignesFacture}
          montant_total={confirmation.montant_total}
          solde_credit={confirmation._solde_credit ?? null}
        />
      </div>
    );
  }

  // --- Ecran de confirmation apres devis cree ---

  if (devisConfirmation) {
    const clientNomDevis = modeCredit
      ? clients.find(c => c.id === clientChoisi)?.nom ?? null
      : null;
    const lignesDevis = devisConfirmation.lignes.map(l => ({
      designation:   l.designation,
      quantite:      l.quantite,
      prix_unitaire: l.prix_vente,
      sous_total:    l.prix_vente * l.quantite,
    }));
    return (
      <div style={s.page}>
        <div className="no-print" style={s.confirmationActions}>
          <div className="anim-pop" style={{ ...s.card, textAlign: 'center', maxWidth: 380 }}>
            <div style={s.checkmark}>
              <ClipboardList size={48} color="#c9a84c" strokeWidth={1.5} />
            </div>
            <h2 style={{ color: '#1a1a2e', marginBottom: '0.5rem' }}>Devis créé</h2>
            <p style={{ color: '#555', marginBottom: '0.5rem' }}>
              N° <strong>{devisConfirmation.numero}</strong>
            </p>
            <p style={s.totalConfirmation}>
              {Number(devisConfirmation.montant_total).toFixed(3)} TND
            </p>
            {devisConfirmation.valable_jusqu && (
              <p style={{ color: '#888', fontSize: '0.85rem', marginBottom: '1rem' }}>
                Valable jusqu'au {new Date(devisConfirmation.valable_jusqu).toLocaleDateString('fr-FR')}
              </p>
            )}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button style={s.boutonImprimer} onClick={() => window.print()}>
                <Printer size={15} /> Imprimer le devis
              </button>
              <button style={s.boutonPrimaire} onClick={viderPanier}>
                Nouvelle vente
              </button>
            </div>
          </div>
        </div>
        <DevisImprimable
          numero={devisConfirmation.numero}
          date={new Date()}
          vendeur={utilisateur.login}
          clientNom={clientNomDevis}
          remise={devisConfirmation.remise}
          lignes={lignesDevis}
          montant_total={devisConfirmation.montant_total}
          valable_jusqu={devisConfirmation.valable_jusqu}
        />
      </div>
    );
  }

  // --- Ecran principal ---

  return (
    <div style={s.page}>

      {/* Modal changement mot de passe */}
      {mdpVisible && (
        <ModalChangerMotDePasse onFermer={() => setMdpVisible(false)} />
      )}

      {/* Scanner caméra */}
      {scannerVisible && (
        <ScannerCamera
          onDetecte={handleCodeCamera}
          onFermer={() => setScannerVisible(false)}
        />
      )}

      {/* Overlay raccourcis clavier */}
      {aideVisible && (
        <div style={s.overlayAide} onClick={() => setAideVisible(false)}>
          <div className="anim-pop" style={s.carteAide} onClick={e => e.stopPropagation()}>
            <div style={s.aideTitre}>
              ⌨ Raccourcis clavier
              <button style={s.aideClose} onClick={() => setAideVisible(false)}>✕</button>
            </div>
            <div style={s.aideGrille}>
              {[
                { touche: 'F2',         desc: 'Focus la barre de recherche' },
                { touche: 'Ctrl+B',     desc: 'Ouvrir le scanner caméra' },
                { touche: 'Entrée',     desc: 'Scanner un code-barres (clavier)' },
                { touche: 'Échap',      desc: 'Vider la recherche / fermer' },
                { touche: 'F10',        desc: 'Valider la vente' },
                { touche: 'Ctrl+Suppr', desc: 'Vider le panier' },
                { touche: '+  /  =',    desc: 'Augmenter la remise de 5 %' },
                { touche: '−',          desc: 'Diminuer la remise de 5 %' },
                { touche: '0',          desc: 'Réinitialiser la remise' },
                { touche: 'F1',         desc: 'Afficher / masquer cette aide' },
              ].map(({ touche, desc }) => (
                <div key={touche} style={s.aideLigne}>
                  <kbd style={s.kbd}>{touche}</kbd>
                  <span style={s.aideDesc}>{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* En-tete */}
      <div style={s.entete}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
          <span className="logo-ons" style={{ fontWeight: '900', fontSize: '1.3rem', letterSpacing: '0.15em', color: '#c9a84c' }}>ONS</span>
          <span style={{ width: '1px', height: '22px', backgroundColor: 'rgba(255,255,255,0.3)' }} />
          <span style={s.titreEntete}><ShoppingCart size={17} strokeWidth={2} /> Caisse</span>
        </div>
        <span style={s.infoUtilisateur}>
          <IndicateurServeur />
          <button style={s.boutonAide} onClick={() => setAideVisible(v => !v)} title="Raccourcis clavier (F1)">
            <Keyboard size={14} /> F1
          </button>
          <span style={s.nomUtilisateur}>{utilisateur?.login}</span>
          {utilisateur?.role === 'gerant' && (
            <button style={s.boutonLien} onClick={() => navigate('/admin')}>
              <Settings size={14} /> Administration
            </button>
          )}
          {utilisateur?.role === 'caissier' && (
            <button style={s.boutonLien} onClick={() => navigate('/admin')}>
              <Users size={14} /> Clients &amp; Crédit
            </button>
          )}
          <button style={s.boutonMdp} onClick={() => setMdpVisible(true)} title="Changer le mot de passe">
            <KeyRound size={14} />
          </button>
          <button style={s.boutonDeconnexion} onClick={() => { deconnexion(); navigate('/connexion'); }}>
            <LogOut size={14} /> Déconnexion
          </button>
        </span>
      </div>

      <div style={s.corps}>

        {/* ========== COLONNE GAUCHE : catalogue ========== */}
        <div style={s.colonneGauche}>

          {/* Barre de recherche / scan */}
          <div style={s.barreRecherche}>
            <span style={s.iconeRecherche}><Search size={16} color="#aaa" /></span>
            <input
              ref={champRef}
              style={s.champRecherche}
              type="text"
              placeholder="Rechercher ou scanner un code-barres (Entrée)"
              value={recherche}
              onChange={e => { setRecherche(e.target.value); setAlerte(''); }}
              onKeyDown={handleTouche}
              autoFocus
            />
            {recherche && (
              <button
                style={s.boutonEffacer}
                onClick={() => { setRecherche(''); champRef.current?.focus(); }}
              >
                <X size={14} />
              </button>
            )}
            <button
              style={s.boutonCamera}
              onClick={() => setScannerVisible(v => !v)}
              title="Scanner avec la caméra (Ctrl+B)"
            >
              <Camera size={18} color="#0d1635" />
            </button>
          </div>

          {/* Messages */}
          {alerte && <p key={alerte} className="anim-slide-down" style={s.alerte}>{alerte}</p>}
          {erreur  && <p key={erreur}  className="anim-shake"      style={s.erreur}>{erreur}</p>}

          {/* Chips de filtre par catégorie */}
          {categoriesDisponibles.length > 0 && (
            <div style={s.barreChips}>
              <button
                style={categorieActive === null ? s.chipActif : s.chip}
                onClick={() => setCategorieActive(null)}
              >
                Tout
              </button>
              {categoriesDisponibles.map(cat => (
                <button
                  key={cat}
                  style={categorieActive === cat ? s.chipActif : s.chip}
                  onClick={() => setCategorieActive(prev => prev === cat ? null : cat)}
                >
                  <IconeCategorie categorie={cat} size={13} color={categorieActive === cat ? '#fff' : '#0d1635'} />
                  {cat}
                </button>
              ))}
            </div>
          )}

          {/* Compteur + toggle épuisés */}
          <div style={s.barreCompteur}>
            <p style={s.compteur}>
              {produitsFiltres.length} produit{produitsFiltres.length !== 1 ? 's' : ''}
              {recherche ? ` pour « ${recherche} »` : categorieActive ? ` — ${categorieActive}` : ' disponibles'}
            </p>
            <button
              style={masquerEpuises ? s.toggleEpuisesActif : s.toggleEpuises}
              onClick={() => setMasquerEpuises(v => {
                const next = !v;
                localStorage.setItem('masquerEpuises', next);
                return next;
              })}
              title="Masquer les produits épuisés"
            >
              {masquerEpuises ? '● Épuisés masqués' : '○ Afficher tout'}
            </button>
          </div>

          {/* Catalogue organisé par catégorie */}
          {produitsFiltres.length === 0 ? (
            <p style={s.aucunResultat}>Aucun produit trouvé.</p>
          ) : (
            <div style={s.catalogue}>
              {produitsParCategorie.map(({ categorie, produits }) => (
                <div key={categorie} style={s.sectionCategorie}>

                  {/* En-tête de catégorie */}
                  <div style={s.enteteCategorie}>
                    <span style={s.iconeEnteteCat}><IconeCategorie categorie={categorie} size={16} color="#0d1635" /></span>
                    <span style={s.nomCategorie}>{categorie}</span>
                    <span style={s.badgeCategorie}>{produits.length} article{produits.length > 1 ? 's' : ''}</span>
                  </div>

                  {/* Grille des cartes de cette catégorie */}
                  <div style={s.grille}>
                    {produits.map((p, idx) => {
                          const enRupture = Number(p.qte_stock) <= 0;
                          const dansLePanier = panier.find(l => l.produit_id === p.id);
                          const stagger = `s${Math.min(idx + 1, 10)}`;
                          const couleurStock = enRupture ? '#c0392b'
                            : Number(p.qte_stock) <= (p.seuil_alerte || 5) ? '#e67e22' : '#27ae60';
                          return (
                            <div
                              key={p.id}
                              className={`carte-produit anim-card ${stagger}${enRupture ? ' en-rupture' : ''}${dansLePanier ? ' en-panier' : ''}`}
                              style={{
                                ...s.carteProduit,
                                ...(enRupture ? s.carteRupture : {}),
                                ...(dansLePanier ? s.carteEnPanier : {}),
                              }}
                              onClick={() => !enRupture && ajouterAuPanier(p)}
                              title={enRupture ? 'Rupture de stock' : `Ajouter ${p.designation} au panier`}
                            >
                              {/* Icône bookmark haut gauche */}
                              <div style={s.bookmarkIcone}>
                                <Bookmark
                                  size={14}
                                  color={dansLePanier ? '#c9a84c' : '#ccc'}
                                  fill={dansLePanier ? '#c9a84c' : 'none'}
                                />
                              </div>

                              {dansLePanier && (
                                <div style={s.badgePanier}>×{dansLePanier.quantite}</div>
                              )}

                              <div style={s.zoneImage}>
                                <ImageProduit
                                  imageUrl={p.image_url}
                                  categorie={p.categorie}
                                  designation={p.designation}
                                />
                              </div>

                              <div style={s.infoCarte}>
                                <p style={s.designationCarte}>{p.designation}</p>
                                <p style={s.prixCarte}>{Number(p.prix_vente).toFixed(3)} TND</p>
                                <p style={{ ...s.stockCarte, color: couleurStock }}>
                                  <span style={{ ...s.pointStock, backgroundColor: couleurStock }} />
                                  {enRupture ? 'Épuisé' : `Stock : ${p.qte_stock}`}
                                </p>
                              </div>
                            </div>
                          );
                        })}

                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ========== COLONNE DROITE : panier + paiement ========== */}
        <div style={s.colonneDroite}>
          <div style={s.panneauDroit}>

            {/* Sous-total + remise + total */}
            <div style={s.blocTotal}>
              {remise > 0 ? (
                <>
                  <div style={s.ligneTotal}>
                    <span style={s.labelSousTotal}>Sous-total</span>
                    <span style={s.montantSousTotal}>{sousTotalFront.toFixed(3)} TND</span>
                  </div>
                  <div style={s.ligneTotal}>
                    <span style={s.labelRemise}>Remise {remise} %</span>
                    <span style={s.montantRemise}>− {(sousTotalFront * remise / 100).toFixed(3)} TND</span>
                  </div>
                  <div style={{ ...s.ligneTotal, borderTop: '1px solid #e0e0e0', paddingTop: '0.5rem', marginTop: '0.25rem' }}>
                    <span style={s.labelTotal}>Total</span>
                    <span style={s.montantTotal}>{totalFront.toFixed(3)} TND</span>
                  </div>
                </>
              ) : (
                <div style={s.ligneTotal}>
                  <span style={s.labelTotal}>Total</span>
                  <span style={s.montantTotal}>{totalFront.toFixed(3)} TND</span>
                </div>
              )}
            </div>

            {/* Remise */}
            <div style={s.section}>
              <label style={s.label}>Remise</label>

              {/* Boutons rapides */}
              <div style={s.ligneRemiseInput}>
                {[0, 5, 10, 15, 20].map(pct => (
                  <button
                    key={pct}
                    style={remise === pct ? s.remiseBoutonActif : s.remiseBouton}
                    type="button"
                    onClick={() => setRemise(pct)}
                  >
                    {pct === 0 ? 'Aucune' : `${pct} %`}
                  </button>
                ))}
              </div>

              {/* Saisie personnalisée */}
              <div style={s.remisePersonnaliseeBloc}>
                <span style={s.remisePersonnaliseeLabel}>Personnalisée :</span>
                <div style={s.remisePersonnaliseeChamp}>
                  <input
                    style={s.remiseInputGrand}
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={remise}
                    onChange={e => {
                      const v = Math.min(100, Math.max(0, Number(e.target.value)));
                      setRemise(v);
                    }}
                  />
                  <span style={s.remisePourcent}>%</span>
                </div>
              </div>
            </div>

            {/* Mode de paiement */}
            <div style={s.section}>
              <label style={s.label}>Mode de paiement</label>
              <div style={s.groupeBoutons}>
                <button
                  style={modeCredit ? s.boutonModeInactif : s.boutonModeActif}
                  onClick={() => { setModeCredit(false); setClientChoisi(''); setSoldeClient(null); }}
                >
                  <ShoppingCart size={14} /> Comptant
                </button>
                <button
                  style={modeCredit ? s.boutonModeActif : s.boutonModeInactif}
                  onClick={() => setModeCredit(true)}
                >
                  <CreditCard size={14} /> À crédit
                </button>
              </div>
            </div>

            {/* Monnaie a rendre — comptant uniquement */}
            {!modeCredit && (
              <div style={s.section}>
                <label style={s.label}>Montant reçu</label>
                <div style={s.monnaieBloc}>
                  <div style={s.monnaieChampBloc}>
                    <input
                      style={s.monnaieInput}
                      type="number"
                      min={0}
                      step={0.5}
                      placeholder="0.000"
                      value={montantRecu}
                      onChange={e => setMontantRecu(e.target.value)}
                    />
                    <span style={s.monnaieSuffixe}>TND</span>
                  </div>
                  {montantRecu !== '' && (() => {
                    const rendu = Number(montantRecu) - totalFront;
                    const suffisant = rendu >= 0;
                    return (
                      <div style={{ ...s.monnaieRendu, backgroundColor: suffisant ? '#e8f8f0' : '#fdecea', borderColor: suffisant ? '#27ae60' : '#e74c3c' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: suffisant ? '#27ae60' : '#c0392b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          {suffisant ? 'Monnaie à rendre' : 'Montant insuffisant'}
                        </span>
                        <span style={{ fontSize: '1.4rem', fontWeight: 800, color: suffisant ? '#1a7a47' : '#c0392b' }}>
                          {suffisant ? rendu.toFixed(3) : `manque ${Math.abs(rendu).toFixed(3)}`} TND
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Choix du client si credit */}
            {modeCredit && (
              <div style={s.section}>
                <label style={s.label}>Client</label>
                <select
                  style={s.select}
                  value={clientChoisi}
                  onChange={e => setClientChoisi(e.target.value)}
                >
                  <option value="">— Sélectionner un client —</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nom}{c.telephone ? ` — ${c.telephone}` : ''}
                    </option>
                  ))}
                </select>
                {soldeClient && (
                  <div style={Number(soldeClient.solde) > 0 ? s.soldeClientDette : s.soldeClientOk}>
                    <div style={s.soldeClientLigne}>
                      <span style={s.soldeClientLabel}>Solde crédit</span>
                      <span style={s.soldeClientMontant}>
                        {Number(soldeClient.solde) > 0 ? '− ' : ''}{Math.abs(Number(soldeClient.solde)).toFixed(3)} TND
                      </span>
                    </div>
                    {Number(soldeClient.solde) > 0 && (
                      <p style={s.soldeClientAvertissement}>⚠ Ce client a une dette en cours</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Lignes du panier — cette section s'étire et défile en interne */}
            <div style={{ ...s.section, flex: 1, minHeight: 0, overflow: 'hidden' }}>
              <label style={s.label}>
                Panier ({panier.length} article{panier.length !== 1 ? 's' : ''})
              </label>
              {panier.length === 0 ? (
                <div style={s.panierVideBloc}>
                  <ShoppingCart size={38} color="#ddd" strokeWidth={1.5} />
                  <p style={s.panierVide}>Cliquez sur une carte pour ajouter</p>
                </div>
              ) : (
                <div style={s.listePanier}>
                  {panier.map(ligne => (
                    <div key={ligne.produit_id} className="anim-slide-right" style={s.lignePanier}>
                      <div style={s.lignePanierInfo}>
                        <span style={s.lignePanierNom}>{ligne.designation}</span>
                        <span style={s.lignePanierPrix}>
                          {(ligne.prix_vente * ligne.quantite).toFixed(3)} TND
                        </span>
                      </div>
                      <div style={s.lignePanierControles}>
                        <input
                          style={s.inputQte}
                          type="number"
                          min={1}
                          max={ligne.qte_stock}
                          value={ligne.quantite}
                          onChange={e => changerQuantite(ligne.produit_id, e.target.value)}
                        />
                        <span style={s.lignePanierPU}>× {ligne.prix_vente.toFixed(3)}</span>
                        <button
                          style={s.boutonSupprimer}
                          onClick={() => supprimerLigne(ligne.produit_id)}
                          title="Supprimer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <button
              style={{
                ...s.boutonPrimaire,
                opacity: (enCours || panier.length === 0) ? 0.6 : 1,
                cursor:  (enCours || panier.length === 0) ? 'not-allowed' : 'pointer',
              }}
              onClick={validerVente}
              disabled={enCours || panier.length === 0}
            >
              {enCours ? 'Enregistrement…' : <><CheckCircle size={16} /> Valider la vente</>}
            </button>

            <button
              style={{
                ...s.boutonDevis,
                opacity: (enCours || panier.length === 0) ? 0.6 : 1,
                cursor:  (enCours || panier.length === 0) ? 'not-allowed' : 'pointer',
              }}
              onClick={creerDevis}
              disabled={enCours || panier.length === 0}
            >
              <ClipboardList size={15} /> Créer un devis
            </button>

            <button
              style={s.boutonAnnuler}
              onClick={viderPanier}
              disabled={enCours}
            >
              <Trash2 size={15} /> Vider le panier
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const s = {
  page: {
    minHeight: '100vh',
    backgroundColor: '#f0f2f5',
    display: 'flex',
    flexDirection: 'column',
  },
  entete: {
    backgroundColor: '#0d1635',
    color: '#fff',
    padding: '0.75rem 1.5rem',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexShrink: 0,
    position: 'sticky',
    top: 0,
    zIndex: 100,
  },
  titreEntete: {
    fontSize: '1.1rem',
    fontWeight: '600',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    opacity: 0.95,
  },
  infoUtilisateur: {
    fontSize: '0.9rem',
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  nomUtilisateur: {
    fontSize: '0.85rem',
    fontWeight: '600',
    opacity: 0.85,
  },
  boutonLien: {
    background: 'none',
    border: '1px solid rgba(255,255,255,0.4)',
    color: '#fff',
    cursor: 'pointer',
    fontSize: '0.85rem',
    padding: '0.25rem 0.75rem',
    borderRadius: '4px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
  },
  boutonMdp: {
    background: 'rgba(255,255,255,0.1)',
    border: '1px solid rgba(255,255,255,0.3)',
    color: '#fff',
    cursor: 'pointer',
    padding: '0.25rem 0.5rem',
    borderRadius: '4px',
    display: 'inline-flex',
    alignItems: 'center',
  },
  boutonDeconnexion: {
    background: 'none',
    border: '1px solid rgba(255,100,100,0.6)',
    color: '#ffaaaa',
    cursor: 'pointer',
    fontSize: '0.85rem',
    padding: '0.25rem 0.75rem',
    borderRadius: '4px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
  },
  boutonAide: {
    background: 'rgba(255,255,255,0.15)',
    border: '1px solid rgba(255,255,255,0.4)',
    color: '#fff',
    cursor: 'pointer',
    fontSize: '0.8rem',
    fontWeight: '700',
    padding: '0.22rem 0.7rem',
    borderRadius: '4px',
    letterSpacing: '0.02em',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
  },

  // Overlay raccourcis clavier
  overlayAide: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    zIndex: 1000,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carteAide: {
    backgroundColor: '#fff',
    borderRadius: '14px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
    padding: '1.75rem',
    width: '100%',
    maxWidth: '460px',
  },
  aideTitre: {
    fontSize: '1rem',
    fontWeight: '700',
    color: '#0d1635',
    marginBottom: '1.25rem',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  aideClose: {
    background: 'none',
    border: 'none',
    fontSize: '1.2rem',
    cursor: 'pointer',
    color: '#aaa',
    padding: '0.1rem 0.3rem',
  },
  aideGrille: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  aideLigne: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    padding: '0.45rem 0.65rem',
    borderRadius: '7px',
    backgroundColor: '#f8f9fa',
  },
  kbd: {
    display: 'inline-block',
    minWidth: '95px',
    textAlign: 'center',
    backgroundColor: '#1a2b3c',
    color: '#fff',
    fontSize: '0.75rem',
    fontWeight: '700',
    fontFamily: 'monospace',
    padding: '0.28rem 0.6rem',
    borderRadius: '5px',
    letterSpacing: '0.03em',
    flexShrink: 0,
  },
  aideDesc: {
    fontSize: '0.88rem',
    color: '#444',
  },

  corps: {
    display: 'flex',
    gap: '1rem',
    padding: '1rem',
    flex: 1,
    alignItems: 'flex-start',
  },

  // Colonne gauche (catalogue)
  colonneGauche: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    minWidth: 0,
  },

  barreRecherche: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#fff',
    border: '1.5px solid #e0e0e0',
    borderRadius: '10px',
    padding: '0.55rem 0.85rem',
    gap: '0.5rem',
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
  },
  iconeRecherche: { fontSize: '1.1rem', flexShrink: 0 },
  champRecherche: {
    flex: 1,
    border: 'none',
    outline: 'none',
    fontSize: '1rem',
    color: '#1a1a2e',
    backgroundColor: 'transparent',
  },
  boutonEffacer: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: '#aaa',
    fontSize: '0.9rem',
    padding: '0 0.25rem',
    flexShrink: 0,
  },

  boutonCamera: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '1.2rem',
    padding: '0 0.3rem',
    flexShrink: 0,
    opacity: 0.75,
    transition: 'opacity 0.15s',
  },

  barreCompteur: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  barreChips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.4rem',
    padding: '0.5rem 0.75rem 0.25rem',
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    background: '#f4f6f8',
    border: '1px solid #dde',
    borderRadius: '20px',
    padding: '0.25rem 0.75rem',
    fontSize: '0.78rem',
    color: '#0d1635',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    fontWeight: '500',
    transition: 'background 0.15s, border-color 0.15s',
  },
  chipActif: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    background: '#0d1635',
    border: '1px solid #0d1635',
    borderRadius: '20px',
    padding: '0.25rem 0.75rem',
    fontSize: '0.78rem',
    color: '#fff',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    fontWeight: '600',
  },

  toggleEpuises: {
    background: 'none',
    border: '1px solid #ddd',
    borderRadius: '20px',
    padding: '0.2rem 0.65rem',
    fontSize: '0.75rem',
    color: '#999',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  toggleEpuisesActif: {
    background: '#fdf2f2',
    border: '1px solid #e74c3c',
    borderRadius: '20px',
    padding: '0.2rem 0.65rem',
    fontSize: '0.75rem',
    color: '#c0392b',
    fontWeight: '600',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },

  compteur: {
    fontSize: '0.8rem',
    color: '#888',
    margin: 0,
    paddingLeft: '0.25rem',
  },

  catalogue: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  sectionCategorie: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.6rem',
  },
  enteteCategorie: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    padding: '0.45rem 0.85rem',
    backgroundColor: '#fff',
    borderRadius: '8px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
    borderLeft: '4px solid #0d1635',
  },
  iconeEnteteCat: {
    fontSize: '1.2rem',
    lineHeight: 1,
  },
  nomCategorie: {
    fontSize: '0.92rem',
    fontWeight: '700',
    color: '#0d1635',
    flex: 1,
  },
  badgeCategorie: {
    fontSize: '0.72rem',
    fontWeight: '600',
    color: '#c9a84c',
    border: '1px solid #c9a84c',
    borderRadius: '20px',
    padding: '0.15rem 0.65rem',
    letterSpacing: '0.03em',
  },
  grille: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
    gap: '0.75rem',
  },

  carteProduit: {
    backgroundColor: '#fff',
    borderRadius: '10px',
    boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
    cursor: 'pointer',
    overflow: 'hidden',
    position: 'relative',
    border: '2px solid transparent',
    display: 'flex',
    flexDirection: 'column',
    transition: 'transform 0.1s, box-shadow 0.1s',
  },
  carteRupture: {
    opacity: 0.45,
    cursor: 'not-allowed',
  },
  carteEnPanier: {
    border: '2px solid #27ae60',
    boxShadow: '0 2px 10px rgba(39,174,96,0.25)',
  },

  bookmarkIcone: {
    position: 'absolute',
    top: '6px',
    left: '6px',
    zIndex: 2,
    lineHeight: 1,
  },
  badgePanier: {
    position: 'absolute',
    top: '6px',
    right: '6px',
    backgroundColor: '#0d1635',
    color: '#fff',
    fontSize: '0.7rem',
    fontWeight: '700',
    borderRadius: '20px',
    padding: '2px 7px',
    zIndex: 2,
  },

  zoneImage: {
    backgroundColor: '#f8f9fa',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '90px',
    overflow: 'hidden',
  },

  infoCarte: {
    padding: '0.6rem 0.65rem 0.75rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.2rem',
    flex: 1,
  },
  designationCarte: {
    margin: 0,
    fontSize: '0.82rem',
    fontWeight: '600',
    color: '#1a1a2e',
    lineHeight: 1.3,
    wordBreak: 'break-word',
  },
  prixCarte: {
    margin: '0.2rem 0 0',
    fontSize: '0.95rem',
    fontWeight: '700',
    color: '#1a1a2e',
  },
  stockCarte: {
    margin: 0,
    fontSize: '0.72rem',
    fontWeight: '600',
    display: 'flex',
    alignItems: 'center',
    gap: '0.3rem',
  },
  pointStock: {
    display: 'inline-block',
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    flexShrink: 0,
  },

  aucunResultat: {
    color: '#aaa',
    textAlign: 'center',
    gridColumn: '1 / -1',
    padding: '2rem 0',
  },

  // Colonne droite (panier + paiement)
  colonneDroite: {
    width: '300px',
    flexShrink: 0,
    position: 'sticky',
    top: 'calc(82px + 1rem)',
    alignSelf: 'flex-start',
    height: 'calc(100vh - 82px - 2rem)',
  },
  panneauDroit: {
    backgroundColor: '#fff',
    borderRadius: '10px',
    boxShadow: '0 1px 6px rgba(0,0,0,0.09)',
    padding: '0.75rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    height: '100%',
    overflow: 'hidden',
  },

  blocTotal: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.15rem',
    paddingBottom: '0.4rem',
    borderBottom: '2px solid #f0f0f0',
    flexShrink: 0,
  },
  ligneTotal: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  labelSousTotal: {
    fontSize: '0.8rem',
    color: '#999',
  },
  montantSousTotal: {
    fontSize: '0.9rem',
    color: '#999',
    textDecoration: 'line-through',
  },
  labelRemise: {
    fontSize: '0.8rem',
    fontWeight: '600',
    color: '#c9a84c',
  },
  montantRemise: {
    fontSize: '0.85rem',
    fontWeight: '700',
    color: '#c9a84c',
  },
  labelTotal: {
    fontSize: '0.85rem',
    fontWeight: '700',
    color: '#555',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  montantTotal: {
    fontSize: '1.45rem',
    fontWeight: '800',
    color: '#1a1a2e',
  },

  // Remise
  ligneRemiseInput: {
    display: 'flex',
    gap: '0.3rem',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  remiseBouton: {
    padding: '0.18rem 0.45rem',
    border: '1px solid #ddd',
    borderRadius: '5px',
    backgroundColor: '#f5f5f5',
    color: '#555',
    cursor: 'pointer',
    fontSize: '0.76rem',
    fontWeight: '500',
  },
  remiseBoutonActif: {
    padding: '0.18rem 0.45rem',
    border: '1px solid #c9a84c',
    borderRadius: '5px',
    background: 'linear-gradient(135deg, #b8962e, #c9a84c)',
    color: '#fff',
    cursor: 'pointer',
    fontSize: '0.76rem',
    fontWeight: '700',
    boxShadow: '0 2px 6px rgba(201,168,76,0.35)',
  },
  remisePersonnaliseeBloc: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8f9fa',
    borderRadius: '7px',
    padding: '0.28rem 0.65rem',
    marginTop: '0.2rem',
    border: '1px solid #e9ecef',
  },
  remisePersonnaliseeLabel: {
    fontSize: '0.8rem',
    fontWeight: '600',
    color: '#555',
  },
  remisePersonnaliseeChamp: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
  remiseInputGrand: {
    width: '60px',
    padding: '0.22rem 0.4rem',
    border: '1.5px solid #0d1635',
    borderRadius: '6px',
    fontSize: '0.9rem',
    fontWeight: '700',
    textAlign: 'center',
    color: '#0d1635',
    outline: 'none',
  },
  remisePourcent: {
    fontSize: '0.9rem',
    fontWeight: '700',
    color: '#0d1635',
  },

  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    flexShrink: 0,
  },
  label: {
    fontSize: '0.75rem',
    fontWeight: '600',
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },

  monnaieBloc: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.4rem',
  },
  monnaieChampBloc: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  monnaieInput: {
    flex: 1,
    padding: '0.28rem 0.5rem',
    border: '1.5px solid #0d1635',
    borderRadius: '6px',
    fontSize: '0.9rem',
    fontWeight: '700',
    color: '#0d1635',
    outline: 'none',
    textAlign: 'right',
  },
  monnaieSuffixe: {
    fontSize: '0.85rem',
    fontWeight: '600',
    color: '#888',
  },
  monnaieRendu: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.05rem',
    padding: '0.3rem 0.65rem',
    borderRadius: '8px',
    border: '1.5px solid',
    textAlign: 'center',
  },

  groupeBoutons: { display: 'flex', gap: '0.5rem' },
  boutonModeActif: {
    flex: 1,
    padding: '0.4rem',
    backgroundColor: '#0d1635',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: '600',
    fontSize: '0.82rem',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.35rem',
  },
  boutonModeInactif: {
    flex: 1,
    padding: '0.4rem',
    backgroundColor: '#fff',
    color: '#555',
    border: '1.5px solid #e0e0e0',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: '600',
    fontSize: '0.82rem',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.35rem',
  },

  select: {
    padding: '0.6rem 0.75rem',
    border: '1px solid #ccc',
    borderRadius: '6px',
    fontSize: '0.9rem',
    width: '100%',
  },

  soldeClientOk: {
    borderRadius: '7px',
    padding: '0.4rem 0.65rem',
    backgroundColor: '#edfaf1',
    border: '1.5px solid #27ae60',
  },
  soldeClientDette: {
    borderRadius: '7px',
    padding: '0.4rem 0.65rem',
    backgroundColor: '#fdf2f2',
    border: '1.5px solid #e74c3c',
  },
  soldeClientLigne: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  soldeClientLabel: {
    fontSize: '0.75rem',
    fontWeight: '600',
    color: '#555',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  soldeClientMontant: {
    fontSize: '1rem',
    fontWeight: '800',
  },
  soldeClientAvertissement: {
    margin: '0.2rem 0 0',
    fontSize: '0.72rem',
    color: '#c0392b',
    fontWeight: '600',
  },

  panierVideBloc: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.5rem 0',
  },
  panierVide: {
    color: '#bbb',
    fontSize: '0.82rem',
    textAlign: 'center',
    fontStyle: 'italic',
    margin: 0,
  },
  listePanier: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.4rem',
    overflowY: 'auto',
    flex: 1,
    minHeight: 0,
  },
  lignePanier: {
    backgroundColor: '#f8f9fa',
    borderRadius: '6px',
    padding: '0.5rem 0.65rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.3rem',
  },
  lignePanierInfo: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '0.5rem',
  },
  lignePanierNom: {
    fontSize: '0.82rem',
    fontWeight: '600',
    color: '#1a1a2e',
    flex: 1,
    lineHeight: 1.3,
  },
  lignePanierPrix: {
    fontSize: '0.82rem',
    fontWeight: '700',
    color: '#1a1a2e',
    whiteSpace: 'nowrap',
  },
  lignePanierControles: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  inputQte: {
    width: '52px',
    padding: '0.2rem 0.35rem',
    border: '1px solid #ccc',
    borderRadius: '4px',
    fontSize: '0.85rem',
    textAlign: 'center',
  },
  lignePanierPU: {
    fontSize: '0.75rem',
    color: '#aaa',
    flex: 1,
  },
  boutonSupprimer: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '0.9rem',
    padding: '0.1rem 0.25rem',
    borderRadius: '4px',
    color: '#c0392b',
  },

  boutonPrimaire: {
    padding: '0.6rem',
    background: 'linear-gradient(135deg, #b8962e, #c9a84c, #dbb96a)',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.95rem',
    fontWeight: '800',
    cursor: 'pointer',
    width: '100%',
    letterSpacing: '0.04em',
    boxShadow: '0 4px 14px rgba(201,168,76,0.35)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
  },
  boutonDevis: {
    padding: '0.45rem',
    backgroundColor: 'transparent',
    color: '#c9a84c',
    border: '1.5px solid #c9a84c',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: '700',
    cursor: 'pointer',
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.4rem',
  },
  boutonAnnuler: {
    padding: '0.4rem',
    backgroundColor: 'transparent',
    color: '#c0392b',
    border: '1.5px solid #c0392b',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: '600',
    cursor: 'pointer',
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.4rem',
  },

  // Ecran de confirmation
  confirmationActions: {
    display: 'flex',
    justifyContent: 'center',
    padding: '2rem 1rem 1rem',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: '8px',
    boxShadow: '0 1px 6px rgba(0,0,0,0.09)',
    padding: '1.25rem',
  },
  checkmark: { fontSize: '3.5rem', color: '#27ae60', marginBottom: '0.5rem' },
  totalConfirmation: {
    fontSize: '2rem',
    fontWeight: '800',
    color: '#1a1a2e',
    margin: '0.5rem 0 1.5rem',
  },
  boutonImprimer: {
    padding: '0.85rem 1.25rem',
    backgroundColor: '#2980b9',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    fontSize: '1rem',
    fontWeight: '700',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
  },

  alerte: {
    backgroundColor: '#fff8e1',
    border: '1px solid #f9ca24',
    color: '#7d6608',
    padding: '0.5rem 0.85rem',
    borderRadius: '6px',
    fontSize: '0.85rem',
    margin: 0,
  },
  erreur: {
    backgroundColor: '#fdecea',
    border: '1px solid #f5c6cb',
    color: '#c0392b',
    padding: '0.5rem 0.85rem',
    borderRadius: '6px',
    fontSize: '0.85rem',
    margin: 0,
  },
};
