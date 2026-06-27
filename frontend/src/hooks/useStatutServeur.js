import { useState, useEffect, useRef } from 'react';
import api from '../api.js';

const INTERVALLE_MS = 30_000; // vérification toutes les 30 secondes

export function useStatutServeur() {
  const [statut, setStatut] = useState('inconnu'); // 'ok' | 'erreur' | 'inconnu'
  const timer = useRef(null);

  async function verifier() {
    try {
      await api.get('/sante', { timeout: 5000 });
      setStatut('ok');
    } catch {
      setStatut('erreur');
    }
  }

  useEffect(() => {
    verifier();
    timer.current = setInterval(verifier, INTERVALLE_MS);
    return () => clearInterval(timer.current);
  }, []);

  return statut;
}
