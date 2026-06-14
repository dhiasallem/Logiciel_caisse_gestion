import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

/*
 * POST /api/ventes
 * Corps attendu :
 * {
 *   "user_id":   "uuid du vendeur",
 *   "client_id": "uuid du client" | null,     // null = vente comptant anonyme
 *   "a_credit":  false,                         // true = vente a credit
 *   "lignes": [
 *     { "produit_id": "uuid", "quantite": 2 },
 *     { "produit_id": "uuid", "quantite": 1 }
 *   ]
 * }
 *
 * Tout se passe dans UNE transaction : si quoi que ce soit echoue
 * (stock insuffisant, coupure...), rien n'est enregistre. La facture,
 * le stock et les mouvements restent toujours coherents.
 */
router.post('/', async (req, res) => {
  const { user_id, client_id = null, a_credit = false, lignes } = req.body;

  // Validations de base
  if (!user_id || !Array.isArray(lignes) || lignes.length === 0) {
    return res.status(400).json({ erreur: 'user_id et au moins une ligne sont requis.' });
  }
  if (a_credit && !client_id) {
    return res.status(400).json({ erreur: 'Une vente a credit doit etre rattachee a un client.' });
  }

  const client = await pool.connect(); // un client dedie pour la transaction
  try {
    await client.query('BEGIN');

    const numero = 'F-' + new Date().getFullYear() + '-' + Date.now();
    const statut = a_credit ? 'non_payee' : 'payee';

    // 1) Entete de facture (montant a 0, on le calcule a la fin)
    const factureRes = await client.query(
      `INSERT INTO facture (numero, client_id, user_id, a_credit, statut)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [numero, client_id, user_id, a_credit, statut]
    );
    const factureId = factureRes.rows[0].id;

    // 2) Chaque ligne du panier
    for (const ligne of lignes) {
      if (!ligne.produit_id || !ligne.quantite || ligne.quantite <= 0) {
        throw new Error('Chaque ligne doit avoir un produit_id et une quantite positive.');
      }

      // FOR UPDATE verrouille la ligne produit : empeche une survente
      // si deux ventes touchent le meme produit en meme temps.
      const prodRes = await client.query(
        `SELECT prix_vente, prix_achat, qte_stock
           FROM produit
          WHERE id = $1 AND actif = TRUE
          FOR UPDATE`,
        [ligne.produit_id]
      );
      if (prodRes.rows.length === 0) {
        throw new Error(`Produit introuvable : ${ligne.produit_id}`);
      }

      const p = prodRes.rows[0];
      if (p.qte_stock < ligne.quantite) {
        throw new Error(
          `Stock insuffisant pour le produit ${ligne.produit_id} (disponible : ${p.qte_stock}).`
        );
      }

      // Ligne de facture : on FIGE les prix du moment (le sous_total est calcule par la base)
      await client.query(
        `INSERT INTO ligne_facture
           (facture_id, produit_id, quantite, prix_unitaire, prix_achat_unitaire)
         VALUES ($1, $2, $3, $4, $5)`,
        [factureId, ligne.produit_id, ligne.quantite, p.prix_vente, p.prix_achat]
      );

      // Decrement du stock
      await client.query(
        `UPDATE produit
            SET qte_stock = qte_stock - $1, version = version + 1
          WHERE id = $2`,
        [ligne.quantite, ligne.produit_id]
      );

      // Trace du mouvement de stock (historique)
      await client.query(
        `INSERT INTO mouvement_stock (produit_id, type, quantite, motif, facture_id)
         VALUES ($1, 'sortie', $2, 'Vente', $3)`,
        [ligne.produit_id, ligne.quantite, factureId]
      );
    }

    // 3) Montant total calcule a partir des lignes (la base fait foi, pas de souci d'arrondi)
    const totalRes = await client.query(
      `UPDATE facture
          SET montant_total = (
            SELECT COALESCE(SUM(sous_total), 0)
              FROM ligne_facture
             WHERE facture_id = $1
          )
        WHERE id = $1
        RETURNING numero, montant_total, statut`,
      [factureId]
    );

    await client.query('COMMIT');
    res.status(201).json({ id: factureId, ...totalRes.rows[0] });
  } catch (e) {
    await client.query('ROLLBACK'); // tout annuler en cas de probleme
    res.status(400).json({ erreur: e.message });
  } finally {
    client.release(); // toujours rendre la connexion au pool
  }
});

export default router;
