import { Router } from 'express';
import { pool } from '../db.js';
import { traduitErreur } from '../utils/erreurPg.js';

const router = Router();

async function genererNumeroFacture(client) {
  const { rows } = await client.query("SELECT nextval('facture_numero_seq') AS n");
  const n = String(rows[0].n).padStart(4, '0');
  return `F-${new Date().getFullYear()}-${n}`;
}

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
  const { user_id, client_id = null, a_credit = false, lignes, remise = 0 } = req.body;

  // Validations de base
  if (!user_id || !Array.isArray(lignes) || lignes.length === 0) {
    return res.status(400).json({ erreur: 'user_id et au moins une ligne sont requis.' });
  }
  if (a_credit && !client_id) {
    return res.status(400).json({ erreur: 'Une vente a credit doit etre rattachee a un client.' });
  }
  if (remise < 0 || remise > 100) {
    return res.status(400).json({ erreur: 'La remise doit être comprise entre 0 et 100 %.' });
  }

  const client = await pool.connect(); // un client dedie pour la transaction
  try {
    await client.query('BEGIN');

    const numero = await genererNumeroFacture(client);
    const statut = a_credit ? 'non_payee' : 'payee';

    // 1) Entete de facture (montant a 0, on le calcule a la fin)
    const factureRes = await client.query(
      `INSERT INTO facture (numero, client_id, user_id, a_credit, statut, remise)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [numero, client_id, user_id, a_credit, statut, remise]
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

    // 3) Montant total = SUM des lignes * (1 - remise/100), calcule par PostgreSQL
    const totalRes = await client.query(
      `UPDATE facture
          SET montant_total = ROUND(
            (SELECT COALESCE(SUM(sous_total), 0) FROM ligne_facture WHERE facture_id = $1)
            * (1 - remise / 100.0)
          , 3)
        WHERE id = $1
        RETURNING numero, montant_total, statut, remise`,
      [factureId]
    );

    await client.query('COMMIT');
    res.status(201).json({ id: factureId, ...totalRes.rows[0] });
  } catch (e) {
    await client.query('ROLLBACK'); // tout annuler en cas de probleme
    res.status(400).json({ erreur: traduitErreur(e) });
  } finally {
    client.release(); // toujours rendre la connexion au pool
  }
});

export default router;
