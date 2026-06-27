// Script CLI : creer un utilisateur avec mot de passe hache
// Usage : node src/scripts/creer_utilisateur.js <nom> <login> <mot_de_passe> <role>
// Exemple : node src/scripts/creer_utilisateur.js "Ali Ben Salah" alibensalah monMotDePasse gerant

import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import dotenv from 'dotenv';

dotenv.config();

const [, , nom, login, mot_de_passe, role] = process.argv;

if (!nom || !login || !mot_de_passe || !role) {
  console.error('Usage : node src/scripts/creer_utilisateur.js <nom> <login> <mot_de_passe> <role>');
  console.error('Roles acceptes : vendeur, caissier, gerant');
  process.exit(1);
}

if (!['vendeur', 'caissier', 'gerant'].includes(role)) {
  console.error(`Role invalide : "${role}". Valeurs acceptees : vendeur, caissier, gerant`);
  process.exit(1);
}

try {
  const hash = await bcrypt.hash(mot_de_passe, 12);

  const { rows } = await pool.query(
    `INSERT INTO utilisateur (nom, login, mot_de_passe_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, nom, login, role`,
    [nom, login, hash, role]
  );

  console.log('Utilisateur cree avec succes :');
  console.log(rows[0]);
} catch (e) {
  console.error('Erreur lors de la creation :', e.message);
  process.exit(1);
} finally {
  await pool.end();
}
