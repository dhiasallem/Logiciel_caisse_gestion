// Composant de devis imprimable (format ticket, similaire a FactureImprimable)
export default function DevisImprimable({ numero, date, vendeur, clientNom, remise = 0, lignes, montant_total, note, valable_jusqu }) {
  const dateFormatee = new Date(date).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
  const valableFormate = valable_jusqu
    ? new Date(valable_jusqu).toLocaleDateString('fr-FR', { dateStyle: 'long' })
    : null;

  return (
    <div className="zone-impression" style={s.page}>

      <div style={s.entete}>
        <p style={s.nomMagasin}>LIBRAIRIE ONS</p>
        <p style={s.sousTitre}>Fournitures scolaires · Bureau · Cadeaux</p>
      </div>

      <hr style={s.sep} />

      <div style={s.bandeau}>DEVIS / PROFORMA</div>

      <hr style={s.sep} />

      <div style={s.infoBloc}>
        <div style={s.infoLigne}><span style={s.infoLabel}>Devis N°</span><span style={s.infoVal}>{numero}</span></div>
        <div style={s.infoLigne}><span style={s.infoLabel}>Date</span><span style={s.infoVal}>{dateFormatee}</span></div>
        <div style={s.infoLigne}><span style={s.infoLabel}>Vendeur</span><span style={s.infoVal}>{vendeur}</span></div>
        {clientNom && (
          <div style={s.infoLigne}><span style={s.infoLabel}>Client</span><span style={s.infoVal}>{clientNom}</span></div>
        )}
        {valableFormate && (
          <div style={s.infoLigne}><span style={s.infoLabel}>Valable jusqu'au</span><span style={{ ...s.infoVal, fontWeight: 700 }}>{valableFormate}</span></div>
        )}
      </div>

      <hr style={s.sep} />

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
              <td style={{ ...s.td, textAlign: 'right' }}>{Number(l.prix_unitaire).toFixed(3)}</td>
              <td style={{ ...s.td, textAlign: 'right' }}>{Number(l.sous_total ?? l.prix_unitaire * l.quantite).toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <hr style={s.sep} />

      {Number(remise) > 0 && (() => {
        const st = lignes.reduce((a, l) => a + Number(l.sous_total ?? l.prix_unitaire * l.quantite), 0);
        return (
          <>
            <div style={s.remiseBloc}><span>Sous-total</span><span>{st.toFixed(3)} TND</span></div>
            <div style={{ ...s.remiseBloc, color: '#c0392b', fontWeight: 700 }}>
              <span>Remise {Number(remise)} %</span>
              <span>− {(st * Number(remise) / 100).toFixed(3)} TND</span>
            </div>
          </>
        );
      })()}

      <div style={s.totalBloc}>
        <span style={s.totalLabel}>TOTAL ESTIMATIF</span>
        <span style={s.totalMontant}>{Number(montant_total).toFixed(3)} TND</span>
      </div>

      {note && (
        <>
          <hr style={s.sep} />
          <p style={s.note}><strong>Note :</strong> {note}</p>
        </>
      )}

      <hr style={s.sep} />

      <div style={s.pied}>
        <p>Ce document est un devis et n'est pas une facture.</p>
        <p>Il ne vaut pas engagement de notre part jusqu'à confirmation.</p>
        <p style={s.piedDate}>Imprimé le {new Date().toLocaleDateString('fr-FR')}</p>
      </div>
    </div>
  );
}

const s = {
  page: { fontFamily: "'Courier New', Courier, monospace", fontSize: '13px', color: '#000', backgroundColor: '#fff', maxWidth: '320px', margin: '0 auto', padding: '16px', lineHeight: 1.5 },
  entete: { textAlign: 'center', marginBottom: '8px' },
  nomMagasin: { fontSize: '18px', fontWeight: '700', letterSpacing: '0.1em', margin: 0 },
  sousTitre: { fontSize: '11px', color: '#555', margin: '2px 0 0' },
  bandeau: { textAlign: 'center', fontSize: '14px', fontWeight: '900', letterSpacing: '0.15em', padding: '4px 0' },
  sep: { border: 'none', borderTop: '1px dashed #999', margin: '10px 0' },
  infoBloc: { display: 'flex', flexDirection: 'column', gap: '3px' },
  infoLigne: { display: 'flex', justifyContent: 'space-between' },
  infoLabel: { color: '#555', fontSize: '12px' },
  infoVal: { fontSize: '12px' },
  tableau: { width: '100%', borderCollapse: 'collapse' },
  th: { fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', paddingBottom: '4px', borderBottom: '1px solid #000' },
  td: { fontSize: '12px', padding: '3px 0', verticalAlign: 'top', borderBottom: '1px dotted #ccc' },
  remiseBloc: { display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '3px', color: '#555' },
  totalBloc: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '4px' },
  totalLabel: { fontSize: '12px', fontWeight: '700', letterSpacing: '0.05em' },
  totalMontant: { fontSize: '18px', fontWeight: '700' },
  note: { fontSize: '11px', color: '#333', lineHeight: 1.5 },
  pied: { textAlign: 'center', fontSize: '10px', color: '#777', lineHeight: 1.6 },
  piedDate: { marginTop: '4px', fontSize: '10px' },
};
