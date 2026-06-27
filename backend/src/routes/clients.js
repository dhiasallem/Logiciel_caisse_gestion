import { Router } from 'express';
import { pool } from '../db.js';
import { exigerRole } from '../middleware/auth.js';
import { traduitErreur } from '../utils/erreurPg.js';

const router = Router();

// GET /api/clients  ->  liste des clients actifs
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM client WHERE actif = TRUE ORDER BY nom'
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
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
    res.status(500).json({ erreur: traduitErreur(e) });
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
    res.status(400).json({ erreur: traduitErreur(e) });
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
    res.status(400).json({ erreur: traduitErreur(e) });
  }
});

// DELETE /api/clients/:id  ->  suppression douce (on desactive, on n'efface jamais) — gerant uniquement
router.delete('/:id', exigerRole('gerant'), async (req, res) => {
  try {
    await pool.query('UPDATE client SET actif = FALSE WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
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
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// GET /api/clients/:id/factures  ->  factures a credit avec reste du calcule par FIFO sur le total paye
// On recalcule dynamiquement car certains paiements anciens peuvent etre globaux (facture_id NULL).
router.get('/:id/factures', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `WITH factures_ord AS (
         SELECT
           f.id,
           f.numero,
           f.montant_total,
           f.cree_le,
           COALESCE(SUM(f.montant_total) OVER (
             ORDER BY f.cree_le ASC
             ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
           ), 0) AS cumul_avant
         FROM facture f
         WHERE f.client_id = $1
           AND f.a_credit = TRUE
       ),
       total_paye AS (
         SELECT COALESCE(SUM(montant), 0) AS val
         FROM paiement_credit
         WHERE client_id = $1
       )
       SELECT
         fo.id,
         fo.numero,
         fo.montant_total,
         fo.cree_le,
         GREATEST(fo.montant_total - GREATEST(tp.val - fo.cumul_avant, 0::numeric), 0::numeric) AS reste_du,
         CASE
           WHEN GREATEST(tp.val - fo.cumul_avant, 0::numeric) >= fo.montant_total THEN 'payee'
           WHEN GREATEST(tp.val - fo.cumul_avant, 0::numeric) > 0                THEN 'partiellement_payee'
           ELSE 'non_payee'
         END AS statut
       FROM factures_ord fo
       CROSS JOIN total_paye tp
       WHERE GREATEST(fo.montant_total - GREATEST(tp.val - fo.cumul_avant, 0::numeric), 0::numeric) > 0
       ORDER BY fo.cree_le ASC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// POST /api/clients/:id/paiements  ->  enregistrer un paiement (distribution FIFO : plus ancienne facture d'abord)
router.post('/:id/paiements', async (req, res) => {
  const { montant, user_id = null } = req.body;
  const montantMillimes = Math.round(Number(montant) * 1000);
  if (!montantMillimes || montantMillimes <= 0) {
    return res.status(400).json({ erreur: 'Le montant doit être un nombre positif.' });
  }

  const conn = await pool.connect();
  try {
    await conn.query('BEGIN');

    // Verrouiller et recuperer les factures non entierement payees, de la plus ancienne a la plus recente
    const { rows: factures } = await conn.query(
      `SELECT
         f.id,
         f.montant_total,
         COALESCE((
           SELECT SUM(p.montant)
             FROM paiement_credit p
            WHERE p.facture_id = f.id
         ), 0) AS total_deja_paye
       FROM facture f
       WHERE f.client_id = $1
         AND f.a_credit = TRUE
         AND f.statut <> 'payee'
       ORDER BY f.cree_le ASC
       FOR UPDATE OF f`,
      [req.params.id]
    );

    let restantMillimes = montantMillimes;
    const facturesMAJ = [];

    for (const facture of factures) {
      if (restantMillimes <= 0) break;

      const totalMillimes   = Math.round(Number(facture.montant_total)   * 1000);
      const dejaPayeMillimes = Math.round(Number(facture.total_deja_paye) * 1000);
      const resteMillimes   = totalMillimes - dejaPayeMillimes;

      if (resteMillimes <= 0) continue;

      const appliquéMillimes = Math.min(restantMillimes, resteMillimes);
      restantMillimes -= appliquéMillimes;

      const montantInsere = (appliquéMillimes / 1000).toFixed(3);
      const statut = appliquéMillimes >= resteMillimes ? 'payee' : 'partiellement_payee';

      await conn.query(
        `INSERT INTO paiement_credit (client_id, facture_id, montant, user_id)
         VALUES ($1, $2, $3, $4)`,
        [req.params.id, facture.id, montantInsere, user_id]
      );

      await conn.query(
        `UPDATE facture SET statut = $1 WHERE id = $2`,
        [statut, facture.id]
      );

      facturesMAJ.push({ id: facture.id, statut, montant_applique: montantInsere });
    }

    await conn.query('COMMIT');
    res.status(201).json({ ok: true, factures: facturesMAJ });
  } catch (e) {
    await conn.query('ROLLBACK');
    res.status(400).json({ erreur: traduitErreur(e) });
  } finally {
    conn.release();
  }
});

export default router;
