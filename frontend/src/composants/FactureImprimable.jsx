// Composant de facture imprimable.
// Props :
//   numero        string
//   date          string|Date
//   vendeur       string  (login)
//   client        string|null  (nom du client, null si vente comptant)
//   a_credit      boolean
//   lignes        [{ designation, quantite, prix_unitaire, sous_total }]
//   montant_total number

export default function FactureImprimable({ numero, date, vendeur, client, a_credit, lignes, montant_total, remise = 0, solde_credit = null }) {
  const dateFormatee = new Date(date).toLocaleString('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  return (
    <div className="zone-impression" style={s.page}>

      {/* En-tete */}
      <div style={s.entete}>
        <p style={s.nomMagasin}>LIBRAIRIE ONS</p>
        <p style={s.sousTitreEntete}>Fournitures scolaires · Bureau · Cadeaux</p>
      </div>

      <hr style={s.separateur} />

      {/* Infos facture */}
      <div style={s.infoBloc}>
        <div style={s.infoLigne}>
          <span style={s.infoLabel}>Facture N°</span>
          <span style={s.infoValeur}>{numero}</span>
        </div>
        <div style={s.infoLigne}>
          <span style={s.infoLabel}>Date</span>
          <span style={s.infoValeur}>{dateFormatee}</span>
        </div>
        <div style={s.infoLigne}>
          <span style={s.infoLabel}>Vendeur</span>
          <span style={s.infoValeur}>{vendeur}</span>
        </div>
        {client && (
          <div style={s.infoLigne}>
            <span style={s.infoLabel}>Client</span>
            <span style={s.infoValeur}>{client}</span>
          </div>
        )}
        <div style={s.infoLigne}>
          <span style={s.infoLabel}>Paiement</span>
          <span style={{ ...s.infoValeur, fontWeight: 700, color: a_credit ? '#c0392b' : '#1a1a2e' }}>
            {a_credit ? 'À crédit' : 'Comptant'}
          </span>
        </div>
      </div>

      <hr style={s.separateur} />

      {/* Lignes articles */}
      <table style={s.tableau}>
        <thead>
          <tr>
            <th style={{ ...s.th, textAlign: 'left' }}>Désignation</th>
            <th style={{ ...s.th, textAlign: 'center' }}>Qté</th>
            <th style={{ ...s.th, textAlign: 'right' }}>P.U.</th>
            <th style={{ ...s.th, textAlign: 'right' }}>Sous-total</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l, i) => (
            <tr key={i}>
              <td style={s.td}>{l.designation}</td>
              <td style={{ ...s.td, textAlign: 'center' }}>{l.quantite}</td>
              <td style={{ ...s.td, textAlign: 'right' }}>
                {Number(l.prix_unitaire ?? l.prix_vente).toFixed(3)}
              </td>
              <td style={{ ...s.td, textAlign: 'right' }}>
                {Number(l.sous_total ?? (l.prix_vente * l.quantite)).toFixed(3)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <hr style={s.separateur} />

      {/* Remise + Total */}
      {Number(remise) > 0 && (() => {
        const sousTotal = lignes.reduce((acc, l) => acc + Number(l.sous_total ?? (l.prix_unitaire * l.quantite)), 0);
        return (
          <>
            <div style={s.remiseBloc}>
              <span>Sous-total</span>
              <span>{sousTotal.toFixed(3)} TND</span>
            </div>
            <div style={{ ...s.remiseBloc, color: '#c0392b', fontWeight: 700 }}>
              <span>Remise {Number(remise)} %</span>
              <span>− {(sousTotal * Number(remise) / 100).toFixed(3)} TND</span>
            </div>
          </>
        );
      })()}
      <div style={s.totalBloc}>
        <span style={s.totalLabel}>TOTAL</span>
        <span style={s.totalMontant}>{Number(montant_total).toFixed(3)} TND</span>
      </div>

      {/* Solde crédit restant — uniquement pour les ventes à crédit */}
      {a_credit && solde_credit !== null && (
        <>
          <hr style={s.separateur} />
          <div style={s.soldeBloc}>
            <span style={s.soldeLabel}>Solde dû après cette facture</span>
            <span style={{ ...s.soldeMontant, color: Number(solde_credit) > 0 ? '#c0392b' : '#27ae60' }}>
              {Number(solde_credit).toFixed(3)} TND
            </span>
          </div>
        </>
      )}

      <hr style={s.separateur} />

      {/* Pied de page */}
      <div style={s.pied}>
        <p>Merci de votre visite !</p>
        <p style={s.piedDate}>Imprimé le {new Date().toLocaleDateString('fr-FR')}</p>
      </div>
    </div>
  );
}

const s = {
  page: {
    fontFamily: "'Courier New', Courier, monospace",
    fontSize: '13px',
    color: '#000',
    backgroundColor: '#fff',
    maxWidth: '320px',
    margin: '0 auto',
    padding: '16px',
    lineHeight: 1.5,
  },
  entete: { textAlign: 'center', marginBottom: '8px' },
  nomMagasin: { fontSize: '20px', fontWeight: '700', letterSpacing: '0.1em', margin: 0 },
  sousTitreEntete: { fontSize: '11px', color: '#555', margin: '2px 0 0' },
  separateur: { border: 'none', borderTop: '1px dashed #999', margin: '10px 0' },
  infoBloc: { display: 'flex', flexDirection: 'column', gap: '3px' },
  infoLigne: { display: 'flex', justifyContent: 'space-between' },
  infoLabel: { color: '#555', fontSize: '12px' },
  infoValeur: { fontSize: '12px' },
  tableau: { width: '100%', borderCollapse: 'collapse' },
  th: {
    fontSize: '11px',
    fontWeight: '700',
    textTransform: 'uppercase',
    paddingBottom: '4px',
    borderBottom: '1px solid #000',
  },
  td: {
    fontSize: '12px',
    padding: '3px 0',
    verticalAlign: 'top',
    borderBottom: '1px dotted #ccc',
  },
  remiseBloc: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '12px',
    marginBottom: '3px',
    color: '#555',
  },
  totalBloc: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: '4px',
  },
  totalLabel: { fontSize: '14px', fontWeight: '700', letterSpacing: '0.05em' },
  totalMontant: { fontSize: '20px', fontWeight: '700' },
  soldeBloc: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' },
  soldeLabel: { fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' },
  soldeMontant: { fontSize: '16px', fontWeight: '900' },
  pied: { textAlign: 'center', fontSize: '11px', color: '#555' },
  piedDate: { marginTop: '4px', fontSize: '10px' },
};
