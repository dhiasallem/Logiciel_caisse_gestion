import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { traduitErreur } from '../utils/erreurPg.js';

const router = Router();

// GET /api/utilisateurs
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, nom, login, role, actif
       FROM utilisateur
       ORDER BY actif DESC, role ASC, nom ASC`
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// POST /api/utilisateurs — créer
router.post('/', async (req, res) => {
  const { nom, login, mot_de_passe, role } = req.body;

  if (!nom?.trim() || !login?.trim() || !mot_de_passe || !role) {
    return res.status(400).json({ erreur: 'Tous les champs sont obligatoires.' });
  }
  if (!['gerant', 'caissier'].includes(role)) {
    return res.status(400).json({ erreur: 'Rôle invalide.' });
  }
  if (mot_de_passe.length < 6) {
    return res.status(400).json({ erreur: 'Le mot de passe doit contenir au moins 6 caractères.' });
  }

  try {
    const { rows: existe } = await pool.query(
      'SELECT id FROM utilisateur WHERE login = $1',
      [login.trim()]
    );
    if (existe.length > 0) {
      return res.status(409).json({ erreur: 'Ce login est déjà utilisé.' });
    }

    const hash = await bcrypt.hash(mot_de_passe, 12);
    const { rows } = await pool.query(
      `INSERT INTO utilisateur (nom, login, mot_de_passe_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nom, login, role, actif`,
      [nom.trim(), login.trim(), hash, role]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// PUT /api/utilisateurs/:id — modifier nom, login, role
router.put('/:id', async (req, res) => {
  const { nom, login, role } = req.body;
  const { id } = req.params;

  if (role && !['gerant', 'caissier'].includes(role)) {
    return res.status(400).json({ erreur: 'Rôle invalide.' });
  }
  // Interdit de se rétrograder soi-même
  if (req.utilisateur.id === id && role && role !== 'gerant') {
    return res.status(400).json({ erreur: 'Vous ne pouvez pas modifier votre propre rôle.' });
  }

  try {
    if (login?.trim()) {
      const { rows: existe } = await pool.query(
        'SELECT id FROM utilisateur WHERE login = $1 AND id != $2',
        [login.trim(), id]
      );
      if (existe.length > 0) {
        return res.status(409).json({ erreur: 'Ce login est déjà utilisé.' });
      }
    }

    const { rows } = await pool.query(
      `UPDATE utilisateur
       SET nom   = COALESCE(NULLIF($1, ''), nom),
           login = COALESCE(NULLIF($2, ''), login),
           role  = COALESCE($3, role)
       WHERE id = $4
       RETURNING id, nom, login, role, actif`,
      [nom?.trim() ?? '', login?.trim() ?? '', role ?? null, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ erreur: 'Utilisateur introuvable.' });
    }
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// PUT /api/utilisateurs/:id/reinitialiser-mdp
router.put('/:id/reinitialiser-mdp', async (req, res) => {
  const { nouveau_mot_de_passe } = req.body;
  const { id } = req.params;

  if (!nouveau_mot_de_passe || nouveau_mot_de_passe.length < 6) {
    return res.status(400).json({ erreur: 'Le mot de passe doit contenir au moins 6 caractères.' });
  }

  try {
    const hash = await bcrypt.hash(nouveau_mot_de_passe, 12);
    const { rows } = await pool.query(
      `UPDATE utilisateur SET mot_de_passe_hash = $1
       WHERE id = $2 RETURNING id, nom`,
      [hash, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ erreur: 'Utilisateur introuvable.' });
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// PUT /api/utilisateurs/:id/desactiver
router.put('/:id/desactiver', async (req, res) => {
  const { id } = req.params;
  if (req.utilisateur.id === id) {
    return res.status(400).json({ erreur: 'Vous ne pouvez pas désactiver votre propre compte.' });
  }
  try {
    const { rows } = await pool.query(
      `UPDATE utilisateur SET actif = FALSE
       WHERE id = $1 RETURNING id`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ erreur: 'Utilisateur introuvable.' });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

// PUT /api/utilisateurs/:id/reactiver
router.put('/:id/reactiver', async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = await pool.query(
      `UPDATE utilisateur SET actif = TRUE
       WHERE id = $1 RETURNING id`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ erreur: 'Utilisateur introuvable.' });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erreur: traduitErreur(e) });
  }
});

export default router;
