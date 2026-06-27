/**
 * Traduit une erreur PostgreSQL (ou générique) en message lisible pour l'utilisateur.
 * Utilisé dans tous les catch des routes pour ne jamais exposer les détails techniques.
 */

// Contraintes uniques connues → message métier
const CONTRAINTES_UNIQUES = {
  produit_code_barre_key:     'Ce code-barres est déjà attribué à un autre produit.',
  utilisateur_login_key:      'Ce nom d\'utilisateur est déjà utilisé par un autre compte.',
  client_telephone_key:       'Ce numéro de téléphone est déjà utilisé par un autre client.',
  facture_numero_key:         'Ce numéro de facture existe déjà.',
  paiement_credit_pkey:       'Ce paiement a déjà été enregistré.',
};

// Colonnes NOT NULL connues → message métier
const COLONNES_OBLIGATOIRES = {
  designation:      'La désignation du produit est obligatoire.',
  prix_vente:       'Le prix de vente est obligatoire.',
  prix_achat:       'Le prix d\'achat est obligatoire.',
  nom:              'Le nom est obligatoire.',
  login:            'Le nom d\'utilisateur est obligatoire.',
  mot_de_passe_hash:'Le mot de passe est obligatoire.',
  role:             'Le rôle est obligatoire.',
  montant:          'Le montant est obligatoire.',
};

export function traduitErreur(e) {
  const code = e.code; // code d'erreur PostgreSQL (ex: '23505')

  // ── Violation de contrainte unique ──────────────────────────────────────────
  if (code === '23505') {
    const contrainte = e.constraint ?? '';
    if (CONTRAINTES_UNIQUES[contrainte]) return CONTRAINTES_UNIQUES[contrainte];
    // Contrainte inconnue : message générique mais compréhensible
    return 'Cette valeur est déjà utilisée — veuillez en choisir une autre.';
  }

  // ── Valeur obligatoire manquante ────────────────────────────────────────────
  if (code === '23502') {
    const colonne = e.column ?? '';
    if (COLONNES_OBLIGATOIRES[colonne]) return COLONNES_OBLIGATOIRES[colonne];
    return `Le champ « ${colonne || 'inconnu'} » est obligatoire.`;
  }

  // ── Violation de clé étrangère ──────────────────────────────────────────────
  if (code === '23503') {
    const table = e.table ?? '';
    if (table === 'ligne_facture') return 'Un des produits sélectionnés n\'existe plus dans le catalogue.';
    if (table === 'paiement_credit') return 'Le client ou la facture associée est introuvable.';
    return 'Référence invalide : l\'élément associé n\'existe pas.';
  }

  // ── Violation de contrainte CHECK ───────────────────────────────────────────
  if (code === '23514') {
    return 'Une des valeurs saisies n\'est pas dans la plage autorisée (vérifiez les montants et quantités).';
  }

  // ── Type de données invalide (ex : UUID malformé, nombre invalide) ──────────
  if (code === '22P02') {
    return 'Format de données invalide. Vérifiez les valeurs saisies.';
  }

  // ── Valeur numérique hors limites ───────────────────────────────────────────
  if (code === '22003') {
    return 'Un montant ou une quantité dépasse la valeur maximale autorisée.';
  }

  // ── Deadlock ────────────────────────────────────────────────────────────────
  if (code === '40P01') {
    return 'Conflit d\'accès simultané détecté. Veuillez réessayer dans quelques secondes.';
  }

  // ── Sérialisation échouée ───────────────────────────────────────────────────
  if (code === '40001') {
    return 'La transaction a échoué en raison d\'un accès concurrent. Veuillez réessayer.';
  }

  // ── Perte de connexion à la base ────────────────────────────────────────────
  if (code === '08006' || code === '08003' || code === '08001') {
    return 'Impossible de joindre la base de données. Vérifiez que PostgreSQL est démarré.';
  }

  // ── Erreurs métier déjà formulées en français (throw new Error('...')) ──────
  // On les retransmet telles quelles car elles viennent du code applicatif.
  if (!code && e.message) {
    return e.message;
  }

  // ── Fallback : ne jamais exposer les détails techniques ─────────────────────
  return 'Une erreur inattendue s\'est produite. Veuillez réessayer ou contacter le support.';
}
