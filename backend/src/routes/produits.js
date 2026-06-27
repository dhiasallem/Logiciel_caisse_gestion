import { Router } from 'express';
import { pool } from '../db.js';
import { exigerRole } from '../middleware/auth.js';
import { traduitErreur } from '../utils/erreurPg.js';

const router = Router();

// GET /api/produits  ->  liste des produits actifs
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM produit WHERE actif = TRUE ORDER BY designation'
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// GET /api/produits/code-barre/:code  ->  recherche par code-barres (scan caisse)
router.get('/code-barre/:code', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM produit WHERE code_barre = $1 AND actif = TRUE',
      [req.params.code]
    );
    if (rows.length === 0) return res.status(404).json({ erreur: 'Produit introuvable' });
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// GET /api/produits/:id  ->  detail d'un produit
router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM produit WHERE id = $1', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ erreur: 'Produit introuvable' });
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// POST /api/produits  ->  creer un produit
router.post('/', async (req, res) => {
  const {
    code_barre, designation, categorie,
    prix_achat, prix_vente, qte_stock, seuil_alerte, image_url,
  } = req.body;
  try {
    const { rows } = await pool.query(
      `INSERT INTO produit
         (code_barre, designation, categorie, prix_achat, prix_vente, qte_stock, seuil_alerte, image_url)
       VALUES ($1, $2, $3, $4, $5, COALESCE($6, 0), COALESCE($7, 5), $8)
       RETURNING *`,
      [code_barre || null, designation, categorie, prix_achat, prix_vente, qte_stock, seuil_alerte, image_url || null]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    res.status(400).json({ erreur: traduitErreur(e) });
  }
});

// PUT /api/produits/:id  ->  modifier (verrouillage optimiste via "version")
router.put('/:id', async (req, res) => {
  const { designation, categorie, prix_achat, prix_vente, seuil_alerte, version, image_url } = req.body;
  try {
    const { rows, rowCount } = await pool.query(
      `UPDATE produit
          SET designation = $1, categorie = $2, prix_achat = $3,
              prix_vente = $4, seuil_alerte = $5, image_url = $6, version = version + 1
        WHERE id = $7 AND version = $8 AND actif = TRUE
        RETURNING *`,
      [designation, categorie, prix_achat, prix_vente, seuil_alerte, image_url || null, req.params.id, version]
    );
    if (rowCount === 0) {
      // Soit le produit n'existe plus, soit une autre caisse l'a modifie entre-temps.
      return res.status(409).json({
        erreur: 'Conflit : le produit a ete modifie ailleurs. Rechargez-le avant de reessayer.',
      });
    }
    res.json(rows[0]);
  } catch (e) {
    res.status(400).json({ erreur: traduitErreur(e) });
  }
});

// DELETE /api/produits/:id  ->  suppression douce (on desactive, on n'efface jamais) — gerant uniquement
router.delete('/:id', exigerRole('gerant'), async (req, res) => {
  try {
    await pool.query('UPDATE produit SET actif = FALSE WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

export default router;
