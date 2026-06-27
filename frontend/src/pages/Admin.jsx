import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import TableauDeBord from '../admin/TableauDeBord.jsx';
import GestionProduits from '../admin/GestionProduits.jsx';
import GestionStock from '../admin/GestionStock.jsx';
import GestionClients from '../admin/GestionClients.jsx';
import {
  ShoppingCart, Settings, Users, LogOut,
  LayoutDashboard, Package, Warehouse, KeyRound, UserCog, History, ClipboardList,
} from 'lucide-react';
import ModalChangerMotDePasse from '../composants/ModalChangerMotDePasse.jsx';
import IndicateurServeur from '../composants/IndicateurServeur.jsx';
import GestionUtilisateurs from '../admin/GestionUtilisateurs.jsx';
import HistoriqueVentes from '../admin/HistoriqueVentes.jsx';
import GestionDevis from '../admin/GestionDevis.jsx';

const ONGLETS_GERANT = [
  { id: 'dashboard',     label: 'Tableau de bord',   icone: <LayoutDashboard size={15} /> },
  { id: 'produits',      label: 'Produits',           icone: <Package size={15} /> },
  { id: 'stock',         label: 'Stock',              icone: <Warehouse size={15} /> },
  { id: 'clients',       label: 'Clients & Crédit',   icone: <Users size={15} /> },
  { id: 'utilisateurs',  label: 'Utilisateurs',       icone: <UserCog size={15} /> },
  { id: 'historique',   label: 'Historique',          icone: <History size={15} /> },
  { id: 'devis',        label: 'Devis',               icone: <ClipboardList size={15} /> },
];

const ONGLETS_CAISSIER = [
  { id: 'clients', label: 'Clients & Crédit', icone: <Users size={15} /> },
];

export default function Admin() {
  const { utilisateur, deconnexion } = useAuth();
  const navigate = useNavigate();

  const estCaissier = utilisateur?.role === 'caissier';
  const onglets = estCaissier ? ONGLETS_CAISSIER : ONGLETS_GERANT;

  const [onglet, setOnglet] = useState(estCaissier ? 'clients' : 'dashboard');
  const [mdpVisible, setMdpVisible] = useState(false);

  // Raccourcis Alt+1/2/3/4 pour changer d'onglet
  useEffect(() => {
    function handleTouche(e) {
      if (!e.altKey) return;
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < onglets.length) {
        e.preventDefault();
        setOnglet(onglets[idx].id);
      }
    }
    window.addEventListener('keydown', handleTouche);
    return () => window.removeEventListener('keydown', handleTouche);
  }, [onglets]);

  function handleDeconnexion() {
    deconnexion();
    navigate('/connexion', { replace: true });
  }

  return (
    <div style={s.page}>
      {mdpVisible && (
        <ModalChangerMotDePasse onFermer={() => setMdpVisible(false)} />
      )}

      {/* En-tête */}
      <div style={s.entete}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
          <span className="logo-ons" style={{ fontWeight: '900', fontSize: '1.3rem', letterSpacing: '0.15em', color: '#c9a84c' }}>ONS</span>
          <span style={{ width: '1px', height: '22px', backgroundColor: 'rgba(255,255,255,0.3)' }} />
          <span style={s.titreEntete}><Settings size={16} strokeWidth={1.75} /> Administration</span>
        </div>
        <span style={s.infoUtilisateur}>
          <IndicateurServeur />
          <span style={s.nomUtilisateur}>{utilisateur?.login}</span>
          <button style={s.boutonLien} onClick={() => navigate('/')}><ShoppingCart size={14} /> Caisse</button>
          <button style={s.boutonMdp} onClick={() => setMdpVisible(true)} title="Changer le mot de passe">
              <KeyRound size={14} />
            </button>
          <button style={s.boutonDeconnexion} onClick={handleDeconnexion}><LogOut size={14} /> Déconnexion</button>
        </span>
      </div>

      {/* Onglets */}
      <div style={s.barreOnglets}>
        {onglets.map(o => (
          <button
            key={o.id}
            style={onglet === o.id ? s.ongletActif : s.onglet}
            onClick={() => setOnglet(o.id)}
          >
            {o.icone} {o.label}
          </button>
        ))}
      </div>

      {/* Contenu */}
      <div key={onglet} className="anim-fade-in" style={s.contenu}>
        {onglet === 'dashboard'    && <TableauDeBord />}
        {onglet === 'produits'     && <GestionProduits />}
        {onglet === 'stock'        && <GestionStock />}
        {onglet === 'clients'      && <GestionClients />}
        {onglet === 'utilisateurs' && <GestionUtilisateurs />}
        {onglet === 'historique'   && <HistoriqueVentes />}
        {onglet === 'devis'        && <GestionDevis />}
      </div>
    </div>
  );
}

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
  },
  titreEntete: { fontSize: '1.1rem', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', opacity: 0.95 },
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
  barreOnglets: {
    display: 'flex',
    backgroundColor: '#fff',
    borderBottom: '2px solid #e9ecef',
    padding: '0 1.5rem',
  },
  onglet: {
    padding: '0.85rem 1.25rem',
    border: 'none',
    borderBottom: '3px solid transparent',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    fontSize: '0.9rem',
    color: '#555',
    fontWeight: '500',
    marginBottom: '-2px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  ongletActif: {
    padding: '0.85rem 1.25rem',
    border: 'none',
    borderBottom: '3px solid #0d1635',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    fontSize: '0.9rem',
    color: '#0d1635',
    fontWeight: '700',
    marginBottom: '-2px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  contenu: {
    padding: '1.5rem',
    flex: 1,
  },
};
