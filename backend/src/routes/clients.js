import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

// GET /api/clients  ->  liste des clients actifs
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM client WHERE actif = TRUE ORDER BY nom'
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ erreur: e.message });
  }
});

// GET /api/clients/:id  ->  detail d'un client
router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM client WHERE id = $1',
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ erreur: 'Client introuvable' });
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ erreur: e.message });
  }
});

// POST /api/clients  ->  creer un client
router.post('/', async (req, res) => {
  const { nom, telephone = null, adresse = null } = req.body;
  if (!nom || nom.trim() === '') {
    return res.status(400).json({ erreur: 'Le nom du client est obligatoire.' });
  }
  try {
    const { rows } = await pool.query(
      `INSERT INTO client (nom, telephone, adresse)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [nom.trim(), telephone, adresse]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    res.status(400).json({ erreur: e.message });
  }
});

// PUT /api/clients/:id  ->  modifier (verrouillage optimiste via "version")
router.put('/:id', async (req, res) => {
  const { nom, telephone, adresse, version } = req.body;
  if (!nom || nom.trim() === '') {
    return res.status(400).json({ erreur: 'Le nom du client est obligatoire.' });
  }
  try {
    const { rows, rowCount } = await pool.query(
      `UPDATE client
          SET nom = $1, telephone = $2, adresse = $3, version = version + 1
        WHERE id = $4 AND version = $5 AND actif = TRUE
        RETURNING *`,
      [nom.trim(), telephone ?? null, adresse ?? null, req.params.id, version]
    );
    if (rowCount === 0) {
      // Soit le client n'existe plus, soit il a ete modifie entre-temps.
      return res.status(409).json({
        erreur: 'Conflit : le client a ete modifie ailleurs. Rechargez-le avant de reessayer.',
      });
    }
    res.json(rows[0]);
  } catch (e) {
    res.status(400).json({ erreur: e.message });
  }
});

// DELETE /api/clients/:id  ->  suppression douce (on desactive, on n'efface jamais)
router.delete('/:id', async (req, res) => {
  try {
    await pool.query('UPDATE client SET actif = FALSE WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erreur: e.message });
  }
});

// GET /api/clients/:id/solde  ->  solde de credit depuis la vue
router.get('/:id/solde', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM vue_solde_credit WHERE client_id = $1',
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ erreur: 'Client introuvable ou aucun credit' });
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ erreur: e.message });
  }
});

// GET /api/clients/:id/factures  ->  factures a credit non entierement payees (carnet de credit)
router.get('/:id/factures', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, numero, montant_total, statut, cree_le
         FROM facture
        WHERE client_id = $1
          AND a_credit = TRUE
          AND statut <> 'payee'
        ORDER BY cree_le DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ erreur: e.message });
  }
});

// POST /api/clients/:id/paiements  ->  enregistrer un paiement de credit
router.post('/:id/paiements', async (req, res) => {
  const { montant, facture_id = null, user_id = null } = req.body;
  if (!montant || Number(montant) <= 0) {
    return res.status(400).json({ erreur: 'Le montant doit etre un nombre positif.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // a) Inserer le paiement
    const paiementRes = await client.query(
      `INSERT INTO paiement_credit (client_id, facture_id, montant, user_id)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.params.id, facture_id, montant, user_id]
    );
    const paiement = paiementRes.rows[0];

    let factureMAJ = null;

    // b) Si une facture est precisee, recalculer son statut en SQL
    if (facture_id) {
      const statutRes = await client.query(
        `UPDATE facture
            SET statut = CASE
              WHEN (
                SELECT COALESCE(SUM(montant), 0)
                  FROM paiement_credit
                 WHERE facture_id = $1
              ) >= montant_total THEN 'payee'
              ELSE 'partiellement_payee'
            END
          WHERE id = $1
          RETURNING id, numero, montant_total, statut`,
        [facture_id]
      );
      factureMAJ = statutRes.rows[0] ?? null;
    }

    await client.query('COMMIT');
    res.status(201).json({ paiement, facture: factureMAJ });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(400).json({ erreur: e.message });
  } finally {
    client.release();
  }
});

export default router;
