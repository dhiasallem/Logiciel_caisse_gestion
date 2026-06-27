import { Router } from 'express';
import { pool } from '../db.js';
import { exigerRole } from '../middleware/auth.js';
import { traduitErreur } from '../utils/erreurPg.js';

const router = Router();

// GET /api/stock/alertes  ->  produits sous le seuil de reapprovisionnement
router.get('/alertes', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM vue_stock_alerte ORDER BY qte_stock ASC'
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// POST /api/stock/entree  ->  reapprovisionnement d'un produit
router.post('/entree', async (req, res) => {
  const { produit_id, quantite, prix_achat = null, motif = 'Réapprovisionnement' } = req.body;

  if (!produit_id) {
    return res.status(400).json({ erreur: 'Le produit_id est obligatoire.' });
  }
  if (!quantite || Number(quantite) <= 0) {
    return res.status(400).json({ erreur: 'La quantite doit etre un nombre positif.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // a) Incrementer le stock et la version
    const produitRes = await client.query(
      `UPDATE produit
          SET qte_stock = qte_stock + $1,
              version   = version + 1
        WHERE id = $2 AND actif = TRUE
        RETURNING id, designation, qte_stock`,
      [quantite, produit_id]
    );
    if (produitRes.rowCount === 0) {
      throw new Error('Produit introuvable ou inactif.');
    }

    // b) Mettre a jour le prix d'achat si fourni
    if (prix_achat !== null && Number(prix_achat) > 0) {
      await client.query(
        'UPDATE produit SET prix_achat = $1 WHERE id = $2',
        [prix_achat, produit_id]
      );
    }

    // c) Tracer le mouvement de stock
    const mouvRes = await client.query(
      `INSERT INTO mouvement_stock (produit_id, type, quantite, motif)
       VALUES ($1, 'entree', $2, $3)
       RETURNING *`,
      [produit_id, quantite, motif]
    );

    await client.query('COMMIT');
    res.status(201).json({
      produit: produitRes.rows[0],
      mouvement: mouvRes.rows[0],
    });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(400).json({ erreur: traduitErreur(e) });
  } finally {
    client.release();
  }
});

// POST /api/stock/ajustement  ->  correction d'inventaire — gerant uniquement
router.post('/ajustement', exigerRole('gerant'), async (req, res) => {
  const { produit_id, nouvelle_quantite, motif } = req.body;

  if (!produit_id) {
    return res.status(400).json({ erreur: 'Le produit_id est obligatoire.' });
  }
  if (nouvelle_quantite === undefined || nouvelle_quantite === null || Number(nouvelle_quantite) < 0) {
    return res.status(400).json({ erreur: 'La nouvelle_quantite doit etre un nombre positif ou nul.' });
  }
  if (!motif || motif.trim() === '') {
    return res.status(400).json({ erreur: 'Le motif est obligatoire pour un ajustement.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // a) Lire l'ancienne quantite et verrouiller la ligne
    const ancienRes = await client.query(
      'SELECT qte_stock FROM produit WHERE id = $1 AND actif = TRUE FOR UPDATE',
      [produit_id]
    );
    if (ancienRes.rows.length === 0) {
      throw new Error('Produit introuvable ou inactif.');
    }

    const ancienneQuantite = Number(ancienRes.rows[0].qte_stock);
    const ecart = Number(nouvelle_quantite) - ancienneQuantite;

    // b) Refuser si l'ecart est nul
    if (ecart === 0) {
      throw new Error('Ajustement inutile : la quantite est deja correcte.');
    }

    // c) Mettre a jour le stock
    const produitRes = await client.query(
      `UPDATE produit
          SET qte_stock = $1, version = version + 1
        WHERE id = $2
        RETURNING id, designation, qte_stock`,
      [nouvelle_quantite, produit_id]
    );

    // d) Tracer le mouvement (ecart peut etre negatif si le stock est reduit)
    const mouvRes = await client.query(
      `INSERT INTO mouvement_stock (produit_id, type, quantite, motif)
       VALUES ($1, 'ajustement', $2, $3)
       RETURNING *`,
      [produit_id, ecart, motif.trim()]
    );

    await client.query('COMMIT');
    res.status(201).json({
      produit: produitRes.rows[0],
      mouvement: mouvRes.rows[0],
      ancienne_quantite: ancienneQuantite,
      ecart,
    });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(400).json({ erreur: traduitErreur(e) });
  } finally {
    client.release();
  }
});

// GET /api/stock/mouvements/:produit_id  ->  historique des mouvements d'un produit
router.get('/mouvements/:produit_id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM mouvement_stock
        WHERE produit_id = $1
        ORDER BY date_mouvement DESC`,
      [req.params.produit_id]
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

export default router;
