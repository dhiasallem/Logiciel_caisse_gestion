import { Router } from 'express';
import { pool } from '../db.js';
import { traduitErreur } from '../utils/erreurPg.js';

const router = Router();

// GET /api/rapports/chiffre-affaires?debut=AAAA-MM-JJ&fin=AAAA-MM-JJ
// -> indicateurs par jour sur une periode (defaut : 30 derniers jours)
router.get('/chiffre-affaires', async (req, res) => {
  const { debut, fin } = req.query;

  // Validation du format de date si les parametres sont fournis
  const regexDate = /^\d{4}-\d{2}-\d{2}$/;
  if (debut && !regexDate.test(debut)) {
    return res.status(400).json({ erreur: 'Format de date invalide pour "debut" (attendu : AAAA-MM-JJ).' });
  }
  if (fin && !regexDate.test(fin)) {
    return res.status(400).json({ erreur: 'Format de date invalide pour "fin" (attendu : AAAA-MM-JJ).' });
  }

  try {
    let rows;
    if (debut || fin) {
      // Filtrage sur la periode fournie
      const dateDebut = debut || '2000-01-01';
      const dateFin   = fin   || new Date().toISOString().slice(0, 10);
      ({ rows } = await pool.query(
        `SELECT * FROM vue_chiffre_affaires_jour
          WHERE jour BETWEEN $1 AND $2
          ORDER BY jour DESC`,
        [dateDebut, dateFin]
      ));
    } else {
      // Par defaut : les 30 derniers jours
      ({ rows } = await pool.query(
        `SELECT * FROM vue_chiffre_affaires_jour
          WHERE jour >= CURRENT_DATE - INTERVAL '30 days'
          ORDER BY jour DESC`
      ));
    }
    res.json(rows);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// GET /api/rapports/resume  ->  tableau de bord synthetique
router.get('/resume', async (req, res) => {
  try {
    // Les 4 requetes sont independantes : on les lance en parallele
    const [caJour, nbAlertes, totalCredits] = await Promise.all([

      // Chiffre d'affaires et marge du jour
      pool.query(
        `SELECT
           COALESCE(chiffre_affaires, 0)    AS chiffre_affaires,
           COALESCE(marge_beneficiaire, 0)  AS marge_beneficiaire,
           COALESCE(nb_factures, 0)         AS nb_factures
         FROM vue_chiffre_affaires_jour
         WHERE jour = CURRENT_DATE`
      ),

      // Nombre de produits en alerte de stock
      pool.query(
        'SELECT COUNT(*) AS nb_alertes FROM vue_stock_alerte'
      ),

      // Total des credits clients en cours (soldes positifs uniquement)
      pool.query(
        `SELECT COALESCE(SUM(solde), 0) AS total_credits_en_cours
           FROM vue_solde_credit
          WHERE solde > 0`
      ),
    ]);

    const jour = caJour.rows[0] ?? {
      chiffre_affaires: 0,
      marge_beneficiaire: 0,
      nb_factures: 0,
    };

    res.json({
      chiffre_affaires_jour:   Number(jour.chiffre_affaires),
      marge_beneficiaire_jour: Number(jour.marge_beneficiaire),
      nb_factures_jour:        Number(jour.nb_factures),
      nb_produits_en_alerte:   Number(nbAlertes.rows[0].nb_alertes),
      total_credits_en_cours:  Number(totalCredits.rows[0].total_credits_en_cours),
    });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

export default router;
