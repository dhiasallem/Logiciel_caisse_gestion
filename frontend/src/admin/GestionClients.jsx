import { useState, useEffect } from 'react';
import api from '../api.js';
import FactureImprimable from '../composants/FactureImprimable.jsx';
import {
  Search, Plus, Pencil, Trash2, Printer, ChevronDown, ChevronRight,
  User, Phone, MapPin, CreditCard, FileText,
} from 'lucide-react';

const MARINE = '#0d1635';
const OR     = '#c9a84c';

const FORME_VIDE = { nom: '', telephone: '', adresse: '' };

export default function GestionClients() {
  const [clients, setClients]             = useState([]);
  const [recherche, setRecherche]         = useState('');
  const [clientActif, setClientActif]     = useState(null);
  const [solde, setSolde]                 = useState(null);
  const [factures, setFactures]           = useState([]);
  const [forme, setForme]                 = useState(null);
  const [formePaiement, setFormePaiement] = useState({ montant: '' });
  const [factureImpression, setFactureImpression] = useState(null);
  const [enCours, setEnCours]             = useState(false);
  const [erreur, setErreur]               = useState('');
  const [message, setMessage]             = useState('');

  // Détail facture accordéon
  const [factureOuverte, setFactureOuverte] = useState(null);
  const [detailsCache, setDetailsCache]     = useState({});
  const [chargementDetail, setChargementDetail] = useState(false);

  const charger = () =>
    api.get('/clients').then(r => setClients(r.data)).catch(() => {});

  useEffect(() => { charger(); }, []);

  async function selectionnerClient(c) {
    setClientActif(c);
    setErreur(''); setMessage('');
    setSolde(null); setFactures([]);
    setFactureOuverte(null);
    try {
      const [r1, r2] = await Promise.all([
        api.get(`/clients/${c.id}/solde`).catch(() => ({ data: null })),
        api.get(`/clients/${c.id}/factures`),
      ]);
      setSolde(r1.data);
      setFactures(r2.data);
    } catch {
      setErreur('Impossible de charger les données du client.');
    }
  }

  async function toggleDetailFacture(factureId) {
    // Fermer si déjà ouvert
    if (factureOuverte === factureId) {
      setFactureOuverte(null);
      return;
    }
    setFactureOuverte(factureId);
    // Charger si pas en cache
    if (!detailsCache[factureId]) {
      setChargementDetail(true);
      try {
        const r = await api.get(`/factures/${factureId}`);
        setDetailsCache(prev => ({ ...prev, [factureId]: r.data }));
      } catch {
        setErreur('Impossible de charger les détails de la facture.');
        setFactureOuverte(null);
      } finally {
        setChargementDetail(false);
      }
    }
  }

  function ouvrirNouveauClient() {
    setForme({ ...FORME_VIDE, _mode: 'creation' });
    setClientActif(null); setErreur(''); setMessage('');
  }

  function ouvrirModificationClient(c) {
    setForme({
      _mode: 'modification', _id: c.id, _version: c.version,
      nom: c.nom, telephone: c.telephone ?? '', adresse: c.adresse ?? '',
    });
    setErreur(''); setMessage('');
  }

  async function soumettreClient(e) {
    e.preventDefault();
    setErreur(''); setEnCours(true);
    try {
      if (forme._mode === 'creation') {
        await api.post('/clients', { nom: forme.nom, telephone: forme.telephone || null, adresse: forme.adresse || null });
        setMessage('Client créé.');
      } else {
        await api.put(`/clients/${forme._id}`, {
          nom: forme.nom, telephone: forme.telephone || null,
          adresse: forme.adresse || null, version: forme._version,
        });
        setMessage('Client modifié.');
      }
      setForme(null);
      await charger();
    } catch (err) {
      setErreur(err.response?.data?.erreur ?? "Erreur lors de l'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  async function desactiverClient(c) {
    if (!window.confirm(`Désactiver le client « ${c.nom} » ?`)) return;
    setErreur('');
    try {
      await api.delete(`/clients/${c.id}`);
      setMessage('Client désactivé.');
      if (clientActif?.id === c.id) setClientActif(null);
      await charger();
    } catch (err) {
      setErreur(err.response?.data?.erreur ?? 'Erreur lors de la désactivation.');
    }
  }

  async function reimprimer(factureId) {
    setErreur('');
    try {
      const detail = detailsCache[factureId] ?? (await api.get(`/factures/${factureId}`)).data;
      setFactureImpression(detail);
      setTimeout(() => window.print(), 100);
    } catch {
      setErreur('Impossible de charger la facture pour impression.');
    }
  }

  async function soumettrePaiement(e) {
    e.preventDefault();
    setErreur(''); setEnCours(true);
    try {
      await api.post(`/clients/${clientActif.id}/paiements`, {
        montant: Number(formePaiement.montant),
      });
      setMessage('Paiement enregistré.');
      setFormePaiement({ montant: '' });
      setDetailsCache({});
      await selectionnerClient(clientActif);
    } catch (err) {
      setErreur(err.response?.data?.erreur ?? 'Erreur lors du paiement.');
    } finally {
      setEnCours(false);
    }
  }

  function formaterDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('fr-TN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  const clientsFiltres = clients.filter(c =>
    c.nom.toLowerCase().includes(recherche.toLowerCase())
  );

  return (
    <div>
      {factureImpression && (
        <FactureImprimable
          numero={factureImpression.numero}
          date={factureImpression.cree_le}
          vendeur={factureImpression.vendeur?.login}
          client={factureImpression.client?.nom ?? null}
          a_credit={factureImpression.a_credit}
          remise={factureImpression.remise ?? 0}
          lignes={factureImpression.lignes}
          montant_total={factureImpression.montant_total}
          solde_credit={factureImpression.a_credit && solde ? Number(solde.solde) : null}
        />
      )}

      <div style={s.colonnes}>

        {/* ── Colonne gauche : liste clients ── */}
        <div style={s.colonneGauche}>
          <div style={s.barreActions}>
            <div style={s.wrapRecherche}>
              <Search size={15} color="#aaa" style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
              <input
                style={s.champRecherche}
                placeholder="Rechercher un client…"
                value={recherche}
                onChange={e => setRecherche(e.target.value)}
              />
            </div>
            <button style={s.boutonPrimaire} onClick={ouvrirNouveauClient}>
              <Plus size={14} /> Nouveau client
            </button>
          </div>

          {erreur  && <p className="anim-shake"     style={s.erreur}>{erreur}</p>}
          {message && <p className="anim-slide-down" style={s.succes}>{message}</p>}

          {forme && (
            <div className="anim-slide-down" style={s.formeBloc}>
              <h3 style={s.sousTitre}>
                {forme._mode === 'creation' ? 'Nouveau client' : `Modifier — ${forme.nom}`}
              </h3>
              <form onSubmit={soumettreClient} style={s.grilleForme}>
                {[
                  { champ: 'nom',       label: 'Nom *',     requis: true },
                  { champ: 'telephone', label: 'Téléphone', requis: false },
                  { champ: 'adresse',   label: 'Adresse',   requis: false },
                ].map(({ champ, label, requis }) => (
                  <div key={champ} style={s.champGroupe}>
                    <label style={s.label}>{label}</label>
                    <input style={s.champ} type="text" required={requis}
                      value={forme[champ]}
                      onChange={e => setForme(f => ({ ...f, [champ]: e.target.value }))} />
                  </div>
                ))}
                <div style={s.actionsFormulaire}>
                  <button style={s.boutonPrimaire} type="submit" disabled={enCours}>
                    {enCours ? '…' : 'Enregistrer'}
                  </button>
                  <button style={s.boutonSecondaire} type="button" onClick={() => setForme(null)}>
                    Annuler
                  </button>
                </div>
              </form>
            </div>
          )}

          <table style={s.tableau}>
            <thead>
              <tr>
                {['Nom', 'Téléphone', 'Actions'].map(h => <th key={h} style={s.th}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {clientsFiltres.length === 0 ? (
                <tr><td colSpan={3} style={s.vide}>Aucun client trouvé.</td></tr>
              ) : clientsFiltres.map(c => (
                <tr key={c.id} style={clientActif?.id === c.id ? s.ligneSelectionnee : {}}>
                  <td style={s.td}><User size={13} style={{ marginRight: 5, opacity: 0.5 }} />{c.nom}</td>
                  <td style={s.td}>{c.telephone ?? '—'}</td>
                  <td style={{ ...s.td, display: 'flex', gap: '0.4rem' }}>
                    <button style={s.boutonAction} onClick={() => selectionnerClient(c)}>
                      <CreditCard size={13} /> Crédit
                    </button>
                    <button style={s.boutonAction} onClick={() => ouvrirModificationClient(c)}>
                      <Pencil size={13} />
                    </button>
                    <button style={s.boutonDanger} onClick={() => desactiverClient(c)}>
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ── Colonne droite : détail client ── */}
        <div style={s.colonneDroite}>
          {!clientActif ? (
            <div style={s.panneauVide}>
              <CreditCard size={32} color="#ddd" />
              <p style={{ ...s.vide, marginTop: '0.75rem' }}>
                Sélectionnez un client pour voir son carnet de crédit
              </p>
            </div>
          ) : (
            <div className="anim-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

              {/* Carte identité client */}
              <div style={s.carteClient}>
                <p style={s.clientNom}>{clientActif.nom}</p>
                {clientActif.telephone && (
                  <p style={s.infoClient}><Phone size={12} /> {clientActif.telephone}</p>
                )}
                {clientActif.adresse && (
                  <p style={s.infoClient}><MapPin size={12} /> {clientActif.adresse}</p>
                )}
              </div>

              {/* Solde */}
              {solde && (
                <div style={s.carteSolde}>
                  <p style={s.soldeTitre}>Solde crédit</p>
                  <p style={{ ...s.soldeValeur, color: Number(solde.solde) > 0 ? '#c0392b' : '#27ae60' }}>
                    {Number(solde.solde).toFixed(3)} TND
                  </p>
                  <p style={s.soldeDetail}>
                    Dû : {Number(solde.total_du).toFixed(3)} TND &nbsp;|&nbsp; Payé : {Number(solde.total_paye).toFixed(3)} TND
                  </p>
                </div>
              )}

              {/* Factures avec accordéon */}
              <div style={s.formeBloc}>
                <h4 style={s.sousTitre}>
                  <FileText size={14} /> Factures à crédit ({factures.length})
                </h4>
                {factures.length > 0 && (
                  <p style={s.noteInfo}>Les plus anciennes apparaissent en premier — elles seront réglées en priorité.</p>
                )}

                {factures.length === 0 ? (
                  <p style={s.vide}>Aucune facture en attente.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {factures.map(f => {
                      const ouvert = factureOuverte === f.id;
                      const detail = detailsCache[f.id];
                      return (
                        <div key={f.id} style={{ ...s.factureItem, ...(ouvert ? s.factureItemOuverte : {}) }}>

                          {/* En-tête de la facture (cliquable) */}
                          <div style={s.factureEntete} onClick={() => toggleDetailFacture(f.id)}>
                            <div style={s.factureEnteteGauche}>
                              <span style={s.factureNumero}>
                                {ouvert
                                  ? <ChevronDown size={14} color={MARINE} />
                                  : <ChevronRight size={14} color="#888" />
                                }
                                {f.numero}
                              </span>
                              <span style={{
                                ...s.factureStatut,
                                backgroundColor: f.statut === 'non_payee' ? '#fdecea' : '#fff8e1',
                                color: f.statut === 'non_payee' ? '#c0392b' : '#e67e22',
                              }}>
                                {f.statut === 'non_payee' ? 'Non payée' : 'Partielle'}
                              </span>
                            </div>
                            <div style={s.factureEnteteDroite}>
                              <div style={{ textAlign: 'right' }}>
                                <div style={s.factureMontant}>{Number(f.reste_du ?? f.montant_total).toFixed(3)} TND</div>
                                {f.reste_du && Number(f.reste_du) !== Number(f.montant_total) && (
                                  <div style={s.factureMontantTotal}>sur {Number(f.montant_total).toFixed(3)}</div>
                                )}
                              </div>
                              <button
                                style={s.boutonImprimer}
                                onClick={e => { e.stopPropagation(); reimprimer(f.id); }}
                                title="Imprimer"
                              >
                                <Printer size={13} />
                              </button>
                            </div>
                          </div>

                          {/* Détail accordéon */}
                          {ouvert && (
                            <div className="anim-fade-in" style={s.factureDetail}>
                              {chargementDetail && !detail ? (
                                <p style={s.vide}>Chargement…</p>
                              ) : detail ? (
                                <>
                                  <div style={s.detailMeta}>
                                    <span>📅 {formaterDate(detail.cree_le)}</span>
                                    <span>👤 {detail.vendeur?.login}</span>
                                    {Number(detail.remise) > 0 && (
                                      <span style={{ color: '#e67e22', fontWeight: 600 }}>
                                        Remise {detail.remise} %
                                      </span>
                                    )}
                                  </div>

                                  <table style={s.tableauDetail}>
                                    <thead>
                                      <tr>
                                        <th style={s.thDetail}>Article</th>
                                        <th style={{ ...s.thDetail, textAlign: 'center' }}>Qté</th>
                                        <th style={{ ...s.thDetail, textAlign: 'right' }}>Prix unit.</th>
                                        <th style={{ ...s.thDetail, textAlign: 'right' }}>Sous-total</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {detail.lignes.map((l, i) => (
                                        <tr key={i}>
                                          <td style={s.tdDetail}>{l.designation}</td>
                                          <td style={{ ...s.tdDetail, textAlign: 'center' }}>{l.quantite}</td>
                                          <td style={{ ...s.tdDetail, textAlign: 'right' }}>{Number(l.prix_unitaire).toFixed(3)}</td>
                                          <td style={{ ...s.tdDetail, textAlign: 'right', fontWeight: 600 }}>{Number(l.sous_total).toFixed(3)}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                    <tfoot>
                                      <tr>
                                        <td colSpan={3} style={{ ...s.tdDetail, fontWeight: 700, textAlign: 'right', borderTop: '2px solid #e9ecef' }}>
                                          Total
                                        </td>
                                        <td style={{ ...s.tdDetail, fontWeight: 700, textAlign: 'right', color: MARINE, borderTop: '2px solid #e9ecef' }}>
                                          {Number(detail.montant_total).toFixed(3)} TND
                                        </td>
                                      </tr>
                                    </tfoot>
                                  </table>
                                </>
                              ) : null}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Formulaire paiement */}
              <div style={s.formeBloc}>
                <h4 style={s.sousTitre}><CreditCard size={14} /> Enregistrer un paiement</h4>
                <p style={s.noteInfo}>
                  Le montant est appliqué automatiquement sur les factures les plus anciennes en premier.
                </p>
                <form onSubmit={soumettrePaiement} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <div style={s.champGroupe}>
                    <label style={s.label}>Montant (TND) *</label>
                    <input style={s.champ} type="number" step="0.001" min="0.001" required
                      value={formePaiement.montant}
                      onChange={e => setFormePaiement(f => ({ ...f, montant: e.target.value }))} />
                  </div>
                  <button style={s.boutonPrimaire} type="submit" disabled={enCours}>
                    {enCours ? 'Enregistrement…' : 'Valider le paiement'}
                  </button>
                </form>
              </div>

            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const s = {
  colonnes:      { display: 'flex', gap: '1.5rem', alignItems: 'flex-start' },
  colonneGauche: { flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' },
  colonneDroite: { width: '360px', flexShrink: 0 },

  barreActions: { display: 'flex', gap: '1rem', alignItems: 'center' },
  wrapRecherche: { flex: 1, position: 'relative' },
  champRecherche: {
    width: '100%', padding: '0.6rem 0.85rem 0.6rem 2.2rem',
    border: '1px solid #ccc', borderRadius: '6px', fontSize: '0.95rem',
    boxSizing: 'border-box',
  },

  formeBloc: {
    backgroundColor: '#fff', borderRadius: '10px',
    padding: '1rem', boxShadow: '0 1px 8px rgba(0,0,0,0.08)',
  },
  grilleForme: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' },
  actionsFormulaire: { gridColumn: '1 / -1', display: 'flex', gap: '0.75rem' },
  champGroupe: { display: 'flex', flexDirection: 'column', gap: '0.3rem' },
  label: { fontSize: '0.73rem', fontWeight: '700', color: '#666', textTransform: 'uppercase' },
  champ: { padding: '0.55rem 0.75rem', border: '1px solid #ccc', borderRadius: '6px', fontSize: '0.9rem' },

  tableau: {
    width: '100%', borderCollapse: 'collapse', backgroundColor: '#fff',
    borderRadius: '8px', boxShadow: '0 1px 6px rgba(0,0,0,0.08)', overflow: 'hidden',
  },
  th: {
    padding: '0.55rem 0.75rem', backgroundColor: '#f8f9fa',
    fontSize: '0.73rem', fontWeight: '700', color: '#555',
    textTransform: 'uppercase', borderBottom: '2px solid #e9ecef', textAlign: 'left',
  },
  td: {
    padding: '0.55rem 0.75rem', borderBottom: '1px solid #f0f0f0',
    fontSize: '0.88rem', verticalAlign: 'middle',
  },
  ligneSelectionnee: { backgroundColor: '#f0f2f8' },

  panneauVide: {
    backgroundColor: '#fff', borderRadius: '10px', padding: '2.5rem',
    boxShadow: '0 1px 6px rgba(0,0,0,0.08)', textAlign: 'center',
  },
  carteClient: {
    backgroundColor: '#fff', borderRadius: '10px',
    padding: '1rem 1.25rem', boxShadow: '0 1px 8px rgba(0,0,0,0.08)',
    borderLeft: `4px solid ${OR}`,
  },
  clientNom: { fontWeight: '800', fontSize: '1.05rem', color: MARINE, margin: '0 0 0.3rem' },
  infoClient: {
    fontSize: '0.85rem', color: '#666', margin: '0.2rem 0',
    display: 'flex', alignItems: 'center', gap: '0.4rem',
  },

  carteSolde: {
    backgroundColor: MARINE, borderRadius: '10px',
    padding: '1rem', textAlign: 'center',
    boxShadow: '0 2px 12px rgba(13,22,53,0.2)',
  },
  soldeTitre: {
    fontSize: '0.72rem', fontWeight: '700', color: 'rgba(255,255,255,0.6)',
    textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 0.3rem',
  },
  soldeValeur: { fontSize: '2rem', fontWeight: '900', margin: '0 0 0.25rem' },
  soldeDetail: { fontSize: '0.75rem', color: 'rgba(255,255,255,0.55)', margin: 0 },

  sousTitre: {
    fontSize: '0.88rem', fontWeight: '700', color: MARINE,
    marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem',
  },

  // Facture accordéon
  factureItem: {
    border: '1px solid #e9ecef', borderRadius: '8px',
    overflow: 'hidden', backgroundColor: '#fff',
    transition: 'box-shadow 0.2s ease',
  },
  factureItemOuverte: {
    boxShadow: '0 4px 16px rgba(13,22,53,0.1)',
    borderColor: '#c5cde8',
  },
  factureEntete: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '0.6rem 0.85rem', cursor: 'pointer',
    transition: 'background-color 0.15s',
    userSelect: 'none',
  },
  factureEnteteGauche: { display: 'flex', alignItems: 'center', gap: '0.6rem' },
  factureEnteteDroite: { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  factureNumero: {
    fontWeight: '700', fontSize: '0.88rem', color: MARINE,
    display: 'flex', alignItems: 'center', gap: '0.35rem',
  },
  factureStatut: {
    fontSize: '0.72rem', fontWeight: '700',
    padding: '0.15rem 0.55rem', borderRadius: '10px',
  },
  factureMontant: { fontWeight: '700', fontSize: '0.9rem', color: MARINE },
  factureMontantTotal: { fontSize: '0.72rem', color: '#aaa', fontWeight: '400' },
  boutonImprimer: {
    background: 'none', border: '1px solid #ddd', borderRadius: '5px',
    cursor: 'pointer', padding: '0.2rem 0.4rem', color: '#666',
    display: 'inline-flex', alignItems: 'center',
  },

  // Détail lignes
  factureDetail: {
    borderTop: '1px solid #e9ecef',
    padding: '0.75rem 0.85rem',
    backgroundColor: '#fafbfc',
  },
  detailMeta: {
    display: 'flex', gap: '1.25rem', fontSize: '0.78rem',
    color: '#666', marginBottom: '0.6rem', flexWrap: 'wrap',
  },
  tableauDetail: {
    width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem',
  },
  thDetail: {
    padding: '0.35rem 0.5rem', fontSize: '0.72rem', fontWeight: '700',
    color: '#888', textTransform: 'uppercase', borderBottom: '1px solid #e9ecef',
    textAlign: 'left',
  },
  tdDetail: {
    padding: '0.4rem 0.5rem', borderBottom: '1px solid #f4f4f4', color: '#333',
  },

  boutonPrimaire: {
    padding: '0.55rem 1rem', backgroundColor: MARINE, color: '#fff',
    border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600',
    fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
  },
  boutonSecondaire: {
    padding: '0.55rem 1rem', backgroundColor: 'transparent', color: '#555',
    border: '1px solid #ccc', borderRadius: '6px', cursor: 'pointer', fontSize: '0.88rem',
  },
  boutonAction: {
    padding: '0.3rem 0.55rem', backgroundColor: '#f0f2f5', color: MARINE,
    border: '1px solid #ddd', borderRadius: '5px', cursor: 'pointer', fontSize: '0.82rem',
    display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
  },
  boutonDanger: {
    padding: '0.3rem 0.55rem', backgroundColor: 'transparent', color: '#c0392b',
    border: '1px solid #c0392b', borderRadius: '5px', cursor: 'pointer', fontSize: '0.82rem',
    display: 'inline-flex', alignItems: 'center',
  },
  erreur: {
    color: '#c0392b', backgroundColor: '#fdecea', padding: '0.6rem 0.85rem',
    borderRadius: '6px', fontSize: '0.88rem',
  },
  succes: {
    color: '#1e8449', backgroundColor: '#eafaf1', padding: '0.6rem 0.85rem',
    borderRadius: '6px', fontSize: '0.88rem',
  },
  vide: { color: '#bbb', fontStyle: 'italic', fontSize: '0.85rem', margin: 0 },
  noteInfo: {
    fontSize: '0.78rem', color: '#888', fontStyle: 'italic',
    marginBottom: '0.6rem', lineHeight: 1.4,
  },
};
