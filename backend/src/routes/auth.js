import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { verifierJeton } from '../middleware/auth.js';
import { traduitErreur } from '../utils/erreurPg.js';

const router = Router();

// POST /api/auth/login  ->  connexion et obtention du jeton JWT
router.post('/login', async (req, res) => {
  const { login, mot_de_passe } = req.body;

  if (!login || !mot_de_passe) {
    return res.status(400).json({ erreur: 'Login et mot de passe requis.' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT * FROM utilisateur WHERE login = $1 AND actif = TRUE',
      [login]
    );

    // Message volontairement vague pour ne pas indiquer si c'est le login
    // ou le mot de passe qui est incorrect (prevention d'enumeration).
    const erreurGenerique = 'Identifiants incorrects.';

    if (rows.length === 0) {
      return res.status(401).json({ erreur: erreurGenerique });
    }

    const utilisateur = rows[0];
    const motDePasseValide = await bcrypt.compare(mot_de_passe, utilisateur.mot_de_passe_hash);

    if (!motDePasseValide) {
      return res.status(401).json({ erreur: erreurGenerique });
    }

    const jeton = jwt.sign(
      { id: utilisateur.id, login: utilisateur.login, role: utilisateur.role },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({
      jeton,
      utilisateur: {
        id:    utilisateur.id,
        nom:   utilisateur.nom,
        login: utilisateur.login,
        role:  utilisateur.role,
      },
    });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// GET /api/auth/moi  ->  infos de l'utilisateur connecte (jeton requis)
router.get('/moi', verifierJeton, (req, res) => {
  res.json({ utilisateur: req.utilisateur });
});

// POST /api/auth/reinitialiser-mot-de-passe  ->  reset sans jeton, autorise par le mot de passe du gerant
router.post('/reinitialiser-mot-de-passe', async (req, res) => {
  const { login, nouveau_mot_de_passe, mot_de_passe_gerant } = req.body;

  if (!login || !nouveau_mot_de_passe || !mot_de_passe_gerant) {
    return res.status(400).json({ erreur: 'Tous les champs sont obligatoires.' });
  }
  if (nouveau_mot_de_passe.length < 6) {
    return res.status(400).json({ erreur: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' });
  }

  try {
    // Verifier qu'il existe au moins un gerant actif dont le mot de passe correspond
    const { rows: gerants } = await pool.query(
      `SELECT mot_de_passe_hash FROM utilisateur WHERE role = 'gerant' AND actif = TRUE`
    );
    const gerantValide = await Promise.any(
      gerants.map(g => bcrypt.compare(mot_de_passe_gerant, g.mot_de_passe_hash).then(ok => { if (!ok) throw new Error(); return true; }))
    ).catch(() => false);

    if (!gerantValide) {
      return res.status(401).json({ erreur: 'Mot de passe du gérant incorrect.' });
    }

    // Verifier que le login cible existe et est actif
    const { rows: cibles } = await pool.query(
      `SELECT id FROM utilisateur WHERE login = $1 AND actif = TRUE`,
      [login]
    );
    if (cibles.length === 0) {
      return res.status(404).json({ erreur: "Aucun utilisateur actif trouvé avec ce login." });
    }

    const nouveauHash = await bcrypt.hash(nouveau_mot_de_passe, 12);
    await pool.query(
      `UPDATE utilisateur SET mot_de_passe_hash = $1 WHERE id = $2`,
      [nouveauHash, cibles[0].id]
    );

    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// PUT /api/auth/changer-mot-de-passe  ->  modification du mot de passe (jeton requis)
router.put('/changer-mot-de-passe', verifierJeton, async (req, res) => {
  const { mot_de_passe_actuel, nouveau_mot_de_passe } = req.body;

  if (!mot_de_passe_actuel || !nouveau_mot_de_passe) {
    return res.status(400).json({ erreur: 'Les deux champs sont obligatoires.' });
  }
  if (nouveau_mot_de_passe.length < 6) {
    return res.status(400).json({ erreur: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT mot_de_passe_hash FROM utilisateur WHERE id = $1 AND actif = TRUE',
      [req.utilisateur.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ erreur: 'Utilisateur introuvable.' });
    }

    const valide = await bcrypt.compare(mot_de_passe_actuel, rows[0].mot_de_passe_hash);
    if (!valide) {
      return res.status(401).json({ erreur: 'Mot de passe actuel incorrect.' });
    }

    const nouveauHash = await bcrypt.hash(nouveau_mot_de_passe, 12);
    await pool.query(
      'UPDATE utilisateur SET mot_de_passe_hash = $1 WHERE id = $2',
      [nouveauHash, req.utilisateur.id]
    );

    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

export default router;
