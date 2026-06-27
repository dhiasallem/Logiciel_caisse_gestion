import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { DecodeHintType, BarcodeFormat } from '@zxing/library';
import { Camera, X, Check, ScanLine } from 'lucide-react';

const TEAL = '#0d1635';

// Formats de codes-barres courants en commerce de détail
const HINTS = new Map([
  [DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
  ]],
  [DecodeHintType.TRY_HARDER, true],
]);

export default function ScannerCamera({ onDetecte, onFermer }) {
  const videoRef    = useRef(null);
  const controleRef = useRef(null);
  const derniereDetectionRef = useRef({ code: '', horodatage: 0 });

  const [cameras, setCameras]         = useState([]);
  const [cameraId, setCameraId]       = useState('');
  const [dernierCode, setDernierCode] = useState('');
  const [erreur, setErreur]           = useState('');
  const [enAttente, setEnAttente]     = useState(true);

  // Demande la permission puis liste les caméras
  useEffect(() => {
    navigator.mediaDevices?.getUserMedia({ video: true })
      .then(stream => {
        stream.getTracks().forEach(t => t.stop());
        return BrowserMultiFormatReader.listVideoInputDevices();
      })
      .then(appareils => {
        if (!appareils || appareils.length === 0) {
          setErreur("Aucune caméra détectée sur cet ordinateur.");
        } else {
          setCameras(appareils);
          setCameraId(appareils[0].deviceId);
        }
        setEnAttente(false);
      })
      .catch(err => {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setErreur("Accès caméra refusé.\nCliquez sur 🔒 dans la barre d'adresse → Caméra → Autoriser, puis rechargez la page.");
        } else if (err.name === 'NotFoundError') {
          setErreur("Aucune caméra trouvée. Connectez une webcam et réessayez.");
        } else {
          setErreur("Impossible d'accéder à la caméra : " + err.message);
        }
        setEnAttente(false);
      });

    return () => { controleRef.current?.stop(); };
  }, []);

  // Démarre le scan avec la caméra choisie
  useEffect(() => {
    if (!cameraId || !videoRef.current) return;

    controleRef.current?.stop();
    controleRef.current = null;

    const lecteur = new BrowserMultiFormatReader(HINTS);

    // decodeFromConstraints permet de forcer une haute résolution
    lecteur.decodeFromConstraints(
      {
        video: {
          deviceId: { exact: cameraId },
          width:  { min: 640, ideal: 1280 },
          height: { min: 480, ideal: 720 },
          frameRate: { ideal: 30 },
        },
      },
      videoRef.current,
      (resultat, _err, controle) => {
        if (controle && !controleRef.current) {
          controleRef.current = controle;
        }
        if (!resultat) return;

        const code = resultat.getText();
        const maintenant = Date.now();
        const derniere = derniereDetectionRef.current;

        // Ignorer si c'est le même code détecté il y a moins de 2 secondes
        if (code === derniere.code && maintenant - derniere.horodatage < 2000) return;

        derniereDetectionRef.current = { code, horodatage: maintenant };
        setDernierCode(code);

        // Courte pause pour que l'utilisateur voie le code avant fermeture
        setTimeout(() => onDetecte(code), 500);
      }
    ).catch(err => {
      if (err?.name === 'NotAllowedError') {
        setErreur("Accès caméra refusé. Cliquez sur 🔒 → Caméra → Autoriser, puis rechargez.");
      } else {
        setErreur("Erreur caméra : " + (err?.message ?? 'inconnue'));
      }
    });

    return () => { controleRef.current?.stop(); controleRef.current = null; };
  }, [cameraId]);

  function handleChangerCamera(e) {
    controleRef.current?.stop();
    controleRef.current = null;
    setDernierCode('');
    setCameraId(e.target.value);
  }

  return (
    <div className="anim-fade-in" style={s.overlay} onClick={onFermer}>
      <div className="anim-pop" style={s.fenetre} onClick={e => e.stopPropagation()}>

        <div style={s.entete}>
          <span style={s.titre}><Camera size={18} color={TEAL} /> Scanner un code-barres</span>
          <button style={s.boutonFermer} onClick={onFermer}><X size={18} /></button>
        </div>

        {cameras.length > 1 && (
          <div style={s.selecteurCamera}>
            <label style={s.labelSelect}>Caméra :</label>
            <select style={s.select} value={cameraId} onChange={handleChangerCamera}>
              {cameras.map(c => (
                <option key={c.deviceId} value={c.deviceId}>
                  {c.label || `Caméra ${c.deviceId.slice(0, 8)}`}
                </option>
              ))}
            </select>
          </div>
        )}

        {enAttente && <p style={s.message}>Démarrage de la caméra…</p>}

        {erreur && (
          <div style={s.erreur}>
            {erreur.split('\n').map((ligne, i) => <p key={i} style={{ margin: i === 0 ? 0 : '0.4rem 0 0' }}>{ligne}</p>)}
          </div>
        )}

        {/* La vidéo est toujours dans le DOM pour que videoRef soit disponible */}
        <div style={{ ...s.zoneVideo, display: erreur ? 'none' : 'block' }}>
          <video ref={videoRef} style={s.video} autoPlay muted playsInline />
          <div style={s.viseurExterieur}>
            <div style={s.viseurCoin1} />
            <div style={s.viseurCoin2} />
            <div style={s.viseurCoin3} />
            <div style={s.viseurCoin4} />
            {/* Ligne de scan animée */}
            <div style={s.ligneScan} />
          </div>
        </div>

        {dernierCode ? (
          <div style={s.codeDetecte}>
            <span style={s.codeLabel}><Check size={15} /> Code détecté :</span>
            <span style={s.codeValeur}>{dernierCode}</span>
          </div>
        ) : (
          !erreur && !enAttente && (
            <p style={s.consigne}>
              Pointez la caméra vers le code-barres et maintenez stable
            </p>
          )
        )}

        <button style={s.boutonFermerBas} onClick={onFermer}>Fermer</button>
      </div>
    </div>
  );
}

const COIN = {
  position: 'absolute',
  width: '24px',
  height: '24px',
  borderColor: TEAL,
  borderStyle: 'solid',
  borderWidth: 0,
};

const s = {
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2000,
  },
  fenetre: {
    backgroundColor: '#fff',
    borderRadius: '14px',
    padding: '1.5rem',
    width: '100%',
    maxWidth: '500px',
    boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
  },
  entete: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
  },
  titre: { fontSize: '1.1rem', fontWeight: '700', color: '#1a1a2e', display: 'flex', alignItems: 'center', gap: '0.5rem' },
  boutonFermer: {
    background: 'none', border: 'none', fontSize: '1.2rem',
    cursor: 'pointer', color: '#666', padding: '0.2rem 0.4rem',
  },
  selecteurCamera: {
    display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem',
  },
  labelSelect: { fontSize: '0.9rem', color: '#555', fontWeight: '600' },
  select: {
    flex: 1, padding: '0.4rem 0.6rem', borderRadius: '6px',
    border: '1px solid #ccc', fontSize: '0.85rem',
  },
  zoneVideo: {
    position: 'relative',
    borderRadius: '10px',
    overflow: 'hidden',
    backgroundColor: '#000',
    marginBottom: '0.75rem',
    aspectRatio: '16/9',
  },
  video: {
    width: '100%',
    height: '100%',
    display: 'block',
    objectFit: 'cover',
  },
  viseurExterieur: {
    position: 'absolute', inset: 0, pointerEvents: 'none',
  },
  viseurCoin1: { ...COIN, top: '15%', left: '15%', borderTopWidth: '3px', borderLeftWidth: '3px', borderRadius: '2px 0 0 0' },
  viseurCoin2: { ...COIN, top: '15%', right: '15%', borderTopWidth: '3px', borderRightWidth: '3px', borderRadius: '0 2px 0 0' },
  viseurCoin3: { ...COIN, bottom: '15%', left: '15%', borderBottomWidth: '3px', borderLeftWidth: '3px', borderRadius: '0 0 0 2px' },
  viseurCoin4: { ...COIN, bottom: '15%', right: '15%', borderBottomWidth: '3px', borderRightWidth: '3px', borderRadius: '0 0 2px 0' },
  ligneScan: {
    position: 'absolute',
    left: '15%',
    right: '15%',
    top: '50%',
    height: '2px',
    backgroundColor: TEAL,
    opacity: 0.8,
    animation: 'scanLine 2s ease-in-out infinite',
  },
  codeDetecte: {
    display: 'flex', alignItems: 'center', gap: '0.6rem',
    backgroundColor: '#e8f8f0', border: '1px solid #27ae60',
    borderRadius: '8px', padding: '0.7rem 1rem', marginBottom: '0.75rem',
  },
  codeLabel: { fontSize: '0.85rem', color: '#1a7a40', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.3rem' },
  codeValeur: { fontSize: '1rem', fontWeight: '700', color: '#1a7a40', letterSpacing: '0.05em', fontFamily: 'monospace' },
  consigne: {
    textAlign: 'center', fontSize: '0.85rem', color: '#777', marginBottom: '0.75rem',
  },
  message: { textAlign: 'center', color: '#888', marginBottom: '0.75rem' },
  erreur: {
    backgroundColor: '#fdecea', color: '#c0392b', padding: '0.9rem',
    borderRadius: '8px', marginBottom: '0.75rem', fontSize: '0.88rem', lineHeight: 1.5,
  },
  boutonFermerBas: {
    width: '100%', padding: '0.7rem',
    backgroundColor: '#f5f5f5', border: '1px solid #ddd',
    borderRadius: '8px', cursor: 'pointer', fontSize: '0.95rem',
    color: '#333', fontWeight: '600',
  },
};
