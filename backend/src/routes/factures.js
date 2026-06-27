import { Router } from 'express';
import { pool } from '../db.js';
import { traduitErreur } from '../utils/erreurPg.js';

const router = Router();

// GET /api/factures?debut=AAAA-MM-JJ&fin=AAAA-MM-JJ&numero=xxx&page=1&limite=50
// -> { factures: [...], total: N, page: N, pages: N }
router.get('/', async (req, res) => {
  const { debut, fin, numero } = req.query;
  const limite = Math.min(Math.max(parseInt(req.query.limite) || 50, 1), 200);
  const page   = Math.max(parseInt(req.query.page) || 1, 1);
  const offset = (page - 1) * limite;

  const params = [];
  const conditions = [];

  if (debut) {
    params.push(debut);
    conditions.push(`f.cree_le::date >= $${params.length}`);
  }
  if (fin) {
    params.push(fin);
    conditions.push(`f.cree_le::date <= $${params.length}`);
  }
  if (numero && numero.trim()) {
    params.push(`%${numero.trim()}%`);
    conditions.push(`f.numero ILIKE $${params.length}`);
  }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

  try {
    params.push(limite);
    params.push(offset);
    const { rows } = await pool.query(
      `SELECT
         f.id,
         f.numero,
         f.statut,
         f.a_credit,
         f.montant_total,
         f.remise,
         f.cree_le,
         u.login   AS vendeur_login,
         c.nom     AS client_nom,
         COUNT(*) OVER() AS total_count
       FROM facture f
       JOIN utilisateur u ON f.user_id = u.id
       LEFT JOIN client  c ON f.client_id = c.id
       ${where}
       ORDER BY f.cree_le DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    const total = rows.length > 0 ? parseInt(rows[0].total_count) : 0;
    const factures = rows.map(({ total_count, ...r }) => r);
    res.json({ factures, total, page, pages: Math.ceil(total / limite) });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// GET /api/factures/:id  ->  en-tete + lignes d'une facture (pour impression)
router.get('/:id', async (req, res) => {
  try {
    // En-tete de la facture avec vendeur et client
    const factureRes = await pool.query(
      `SELECT
         f.id,
         f.numero,
         f.statut,
         f.a_credit,
         f.montant_total,
         f.remise,
         f.cree_le,
         f.client_id,
         u.login        AS vendeur_login,
         c.nom          AS client_nom
       FROM facture f
       JOIN utilisateur u ON f.user_id = u.id
       LEFT JOIN client  c ON f.client_id = c.id
       WHERE f.id = $1`,
      [req.params.id]
    );

    if (factureRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Facture introuvable' });
    }

    // Lignes de la facture avec designation du produit
    const lignesRes = await pool.query(
      `SELECT
         lf.quantite,
         lf.prix_unitaire,
         lf.sous_total,
         p.designation
       FROM ligne_facture lf
       JOIN produit p ON lf.produit_id = p.id
       WHERE lf.facture_id = $1
       ORDER BY lf.id`,
      [req.params.id]
    );

    const facture = factureRes.rows[0];
    res.json({
      id:            facture.id,
      numero:        facture.numero,
      statut:        facture.statut,
      a_credit:      facture.a_credit,
      montant_total: facture.montant_total,
      remise:        facture.remise,
      cree_le:       facture.cree_le,
      client_id:     facture.client_id ?? null,
      vendeur:       { login: facture.vendeur_login },
      client:        facture.client_nom ? { nom: facture.client_nom } : null,
      lignes:        lignesRes.rows,
    });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// POST /api/factures/:id/annuler
// Annule une facture : restitue le stock + passe statut a 'annulee'
// Refuse si deja annulee ou si des paiements credit ont ete enregistres.
router.post('/:id/annuler', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Verrouiller la facture
    const fRes = await client.query(
      `SELECT id, numero, statut, a_credit FROM facture WHERE id = $1 FOR UPDATE`,
      [req.params.id]
    );
    if (fRes.rows.length === 0) {
      throw new Error('Facture introuvable.');
    }
    const facture = fRes.rows[0];

    if (facture.statut === 'annulee') {
      throw new Error('Cette facture est déjà annulée.');
    }
    if (facture.statut === 'partiellement_payee') {
      throw new Error(
        'Impossible d\'annuler : des paiements ont déjà été enregistrés sur cette facture. ' +
        'Veuillez d\'abord annuler les paiements dans la fiche client.'
      );
    }

    // Récupérer les lignes pour restituer le stock
    const lignesRes = await client.query(
      `SELECT produit_id, quantite FROM ligne_facture WHERE facture_id = $1`,
      [facture.id]
    );

    for (const ligne of lignesRes.rows) {
      // Restituer le stock
      await client.query(
        `UPDATE produit SET qte_stock = qte_stock + $1, version = version + 1 WHERE id = $2`,
        [ligne.quantite, ligne.produit_id]
      );
      // Mouvement de stock traçabilité
      await client.query(
        `INSERT INTO mouvement_stock (produit_id, type, quantite, motif, facture_id)
         VALUES ($1, 'entree', $2, $3, $4)`,
        [ligne.produit_id, ligne.quantite, `Annulation facture ${facture.numero}`, facture.id]
      );
    }

    // Passer la facture en 'annulee'
    await client.query(
      `UPDATE facture SET statut = 'annulee', version = version + 1 WHERE id = $1`,
      [facture.id]
    );

    await client.query('COMMIT');
    res.json({ ok: true, numero: facture.numero });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(400).json({ erreur: traduitErreur(e) });
  } finally {
    client.release();
  }
});

export default router;
