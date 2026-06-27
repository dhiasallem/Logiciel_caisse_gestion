import { Router } from 'express';
import { pool } from '../db.js';
import { traduitErreur } from '../utils/erreurPg.js';

const router = Router();

// ── Utilitaire : numero sequentiel D-AAAA-NNNN ──────────────────────────────
async function genererNumero(client) {
  const { rows } = await client.query("SELECT nextval('devis_numero_seq') AS n");
  const n = String(rows[0].n).padStart(4, '0');
  return `D-${new Date().getFullYear()}-${n}`;
}

// GET /api/devis?debut=&fin=&statut=&numero=
router.get('/', async (req, res) => {
  const { debut, fin, statut, numero } = req.query;
  const params = [];
  const conds  = [];

  if (debut) { params.push(debut); conds.push(`d.cree_le::date >= $${params.length}`); }
  if (fin)   { params.push(fin);   conds.push(`d.cree_le::date <= $${params.length}`); }
  if (statut && statut !== 'tous') { params.push(statut); conds.push(`d.statut = $${params.length}`); }
  if (numero?.trim()) { params.push(`%${numero.trim()}%`); conds.push(`d.numero ILIKE $${params.length}`); }

  const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';

  try {
    const { rows } = await pool.query(
      `SELECT
         d.id, d.numero, d.statut, d.montant_total, d.remise,
         d.client_nom, d.note, d.cree_le, d.valable_jusqu,
         u.login    AS vendeur_login,
         c.nom      AS client_nom_base
       FROM devis d
       JOIN utilisateur u ON d.user_id = u.id
       LEFT JOIN client c ON d.client_id = c.id
       ${where}
       ORDER BY d.cree_le DESC
       LIMIT 200`,
      params
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// GET /api/devis/:id  — detail complet avec lignes
router.get('/:id', async (req, res) => {
  try {
    const { rows: [d] } = await pool.query(
      `SELECT d.*, u.login AS vendeur_login, c.nom AS client_nom_base
       FROM devis d
       JOIN utilisateur u ON d.user_id = u.id
       LEFT JOIN client c ON d.client_id = c.id
       WHERE d.id = $1`,
      [req.params.id]
    );
    if (!d) return res.status(404).json({ erreur: 'Devis introuvable.' });

    const { rows: lignes } = await pool.query(
      `SELECT ld.*, p.designation AS designation_actuelle
       FROM ligne_devis ld
       LEFT JOIN produit p ON ld.produit_id = p.id
       WHERE ld.devis_id = $1
       ORDER BY ld.id`,
      [req.params.id]
    );
    res.json({ ...d, lignes });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// POST /api/devis  — creer un devis (sans toucher au stock)
router.post('/', async (req, res) => {
  const {
    user_id, client_id = null, client_nom = null,
    remise = 0, note = null, valable_jours = 30,
    lignes,
  } = req.body;

  if (!user_id || !Array.isArray(lignes) || lignes.length === 0) {
    return res.status(400).json({ erreur: 'user_id et au moins une ligne sont requis.' });
  }

  const conn = await pool.connect();
  try {
    await conn.query('BEGIN');

    const numero = await genererNumero(conn);
    const valable = new Date();
    valable.setDate(valable.getDate() + Number(valable_jours || 30));

    // 1) Entete
    const { rows: [devis] } = await conn.query(
      `INSERT INTO devis (numero, client_id, client_nom, user_id, remise, note, valable_jusqu)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id`,
      [numero, client_id, client_nom, user_id, remise, note, valable.toISOString().slice(0,10)]
    );
    const devisId = devis.id;

    // 2) Lignes — on FIGE la designation et le prix du moment
    for (const l of lignes) {
      if (!l.produit_id || !l.quantite || l.quantite <= 0) {
        throw new Error('Chaque ligne doit avoir un produit_id et une quantité positive.');
      }
      const { rows: [p] } = await conn.query(
        'SELECT designation, prix_vente FROM produit WHERE id=$1 AND actif=TRUE',
        [l.produit_id]
      );
      if (!p) throw new Error(`Produit introuvable : ${l.produit_id}`);

      await conn.query(
        `INSERT INTO ligne_devis (devis_id, produit_id, designation, prix_unitaire, quantite)
         VALUES ($1,$2,$3,$4,$5)`,
        [devisId, l.produit_id, p.designation, p.prix_vente, l.quantite]
      );
    }

    // 3) Total calcule par PostgreSQL
    const { rows: [totRow] } = await conn.query(
      `UPDATE devis
          SET montant_total = ROUND(
            (SELECT COALESCE(SUM(sous_total),0) FROM ligne_devis WHERE devis_id=$1)
            * (1 - remise/100.0)
          , 3)
        WHERE id=$1
        RETURNING numero, montant_total, valable_jusqu`,
      [devisId]
    );

    await conn.query('COMMIT');
    res.status(201).json({ id: devisId, ...totRow });
  } catch (e) {
    await conn.query('ROLLBACK');
    res.status(400).json({ erreur: traduitErreur(e) });
  } finally {
    conn.release();
  }
});

// PUT /api/devis/:id/statut  — changer le statut (accepte/refuse/expire)
router.put('/:id/statut', async (req, res) => {
  const { statut } = req.body;
  if (!['en_attente','accepte','refuse','expire'].includes(statut)) {
    return res.status(400).json({ erreur: 'Statut invalide.' });
  }
  try {
    const { rows, rowCount } = await pool.query(
      `UPDATE devis SET statut=$1, version=version+1 WHERE id=$2 RETURNING id, statut`,
      [statut, req.params.id]
    );
    if (rowCount === 0) return res.status(404).json({ erreur: 'Devis introuvable.' });
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// POST /api/devis/:id/convertir  — convertit le devis en vente reelle
// Reproduit la logique de ventes.js : transaction, FOR UPDATE, mouvement_stock
router.post('/:id/convertir', async (req, res) => {
  const { user_id, a_credit = false, client_id_vente = null } = req.body;

  if (!user_id) return res.status(400).json({ erreur: 'user_id requis.' });

  const conn = await pool.connect();
  try {
    await conn.query('BEGIN');

    // Charger le devis et ses lignes
    const { rows: [d] } = await conn.query(
      'SELECT * FROM devis WHERE id=$1 FOR UPDATE',
      [req.params.id]
    );
    if (!d) throw new Error('Devis introuvable.');
    if (d.statut === 'refuse' || d.statut === 'expire') {
      throw new Error(`Ce devis est ${d.statut} — il ne peut pas être converti.`);
    }

    const { rows: lignes } = await conn.query(
      'SELECT * FROM ligne_devis WHERE devis_id=$1',
      [req.params.id]
    );
    if (lignes.length === 0) throw new Error('Le devis ne contient aucune ligne.');

    const clientFinal = client_id_vente || d.client_id || null;
    if (a_credit && !clientFinal) {
      throw new Error('Une vente à crédit doit être rattachée à un client.');
    }

    // Creer la facture
    const { rows: [seqRow] } = await conn.query("SELECT nextval('facture_numero_seq') AS n");
    const numFact = `F-${new Date().getFullYear()}-${String(seqRow.n).padStart(4, '0')}`;
    const statut  = a_credit ? 'non_payee' : 'payee';
    const { rows: [fact] } = await conn.query(
      `INSERT INTO facture (numero, client_id, user_id, a_credit, statut, remise)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [numFact, clientFinal, user_id, a_credit, statut, d.remise]
    );
    const factId = fact.id;

    // Lignes : verrouillage stock + decrement
    for (const l of lignes) {
      const { rows: [p] } = await conn.query(
        'SELECT prix_vente, prix_achat, qte_stock FROM produit WHERE id=$1 AND actif=TRUE FOR UPDATE',
        [l.produit_id]
      );
      if (!p) throw new Error(`Produit introuvable : ${l.designation}`);
      if (p.qte_stock < l.quantite) {
        throw new Error(`Stock insuffisant pour « ${l.designation} » (disponible : ${p.qte_stock}).`);
      }

      await conn.query(
        `INSERT INTO ligne_facture (facture_id, produit_id, quantite, prix_unitaire, prix_achat_unitaire)
         VALUES ($1,$2,$3,$4,$5)`,
        [factId, l.produit_id, l.quantite, l.prix_unitaire, p.prix_achat]
      );
      await conn.query(
        'UPDATE produit SET qte_stock=qte_stock-$1, version=version+1 WHERE id=$2',
        [l.quantite, l.produit_id]
      );
      await conn.query(
        `INSERT INTO mouvement_stock (produit_id, type, quantite, motif, facture_id)
         VALUES ($1,'sortie',$2,'Conversion devis',$3)`,
        [l.produit_id, l.quantite, factId]
      );
    }

    // Total facture
    const { rows: [totRow] } = await conn.query(
      `UPDATE facture
          SET montant_total = ROUND(
            (SELECT COALESCE(SUM(sous_total),0) FROM ligne_facture WHERE facture_id=$1)
            * (1 - remise/100.0)
          , 3)
        WHERE id=$1 RETURNING numero, montant_total`,
      [factId]
    );

    // Marquer le devis comme accepte
    await conn.query(
      "UPDATE devis SET statut='accepte', version=version+1 WHERE id=$1",
      [req.params.id]
    );

    await conn.query('COMMIT');
    res.status(201).json({ facture_id: factId, ...totRow });
  } catch (e) {
    await conn.query('ROLLBACK');
    res.status(400).json({ erreur: traduitErreur(e) });
  } finally {
    conn.release();
  }
});

export default router;
