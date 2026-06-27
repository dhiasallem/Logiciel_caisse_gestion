import { useStatutServeur } from '../hooks/useStatutServeur.js';

const CONFIG = {
  ok:      { couleur: '#2ecc71', label: 'Serveur connecté' },
  erreur:  { couleur: '#e74c3c', label: 'Serveur inaccessible !' },
  inconnu: { couleur: '#aaa',    label: 'Vérification…' },
};

const KEYFRAMES = `
@keyframes pulse-ok {
  0%   { box-shadow: 0 0 0 0 #2ecc7166; }
  60%  { box-shadow: 0 0 0 6px #2ecc7100; }
  100% { box-shadow: 0 0 0 0 #2ecc7100; }
}
@keyframes pulse-erreur {
  0%   { box-shadow: 0 0 0 0 #e74c3c66; }
  60%  { box-shadow: 0 0 0 6px #e74c3c00; }
  100% { box-shadow: 0 0 0 0 #e74c3c00; }
}
`;

export default function IndicateurServeur() {
  const statut = useStatutServeur();
  const { couleur, label } = CONFIG[statut];

  const animation =
    statut === 'ok'     ? 'pulse-ok 2s ease-out infinite' :
    statut === 'erreur' ? 'pulse-erreur 1.2s ease-out infinite' :
    'none';

  return (
    <>
      <style>{KEYFRAMES}</style>
      <div style={s.conteneur} title={label}>
        <span style={{
          ...s.point,
          backgroundColor: couleur,
          animation,
        }} />
        {statut === 'erreur' && (
          <span style={s.etiquetteErreur}>Hors ligne</span>
        )}
      </div>
    </>
  );
}

const s = {
  conteneur: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    cursor: 'default',
  },
  point: {
    display: 'inline-block',
    width: '9px',
    height: '9px',
    borderRadius: '50%',
    flexShrink: 0,
    transition: 'background-color 0.4s',
  },
  etiquetteErreur: {
    fontSize: '0.75rem',
    fontWeight: '700',
    color: '#e74c3c',
    letterSpacing: '0.03em',
  },
};
