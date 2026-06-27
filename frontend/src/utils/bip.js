// Bip court via Web Audio API — aucun fichier audio nécessaire
export function jouerBip({ frequence = 1200, duree = 0.1, volume = 0.35 } = {}) {
  try {
    const ctx  = new (window.AudioContext || window.webkitAudioContext)();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.value = frequence;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duree);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duree);
    osc.onended = () => ctx.close();
  } catch {
    // Navigateur sans Web Audio API — ignoré silencieusement
  }
}

// Bip d'erreur — ton plus bas
export function jouerBipErreur() {
  jouerBip({ frequence: 300, duree: 0.25, volume: 0.3 });
}
