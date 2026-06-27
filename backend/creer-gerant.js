// =============================================================================
// Librairie ONS - Creation du compte gerant initial
// Utilisation : node creer-gerant.js   (depuis le dossier backend/)
// =============================================================================

import { createInterface } from 'readline';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();   // lit backend/.env

const { Pool } = pg;
const pool = new Pool({
  host:     process.env.PGHOST,
  port:     Number(process.env.PGPORT) || 5432,
  user:     process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
});

const rl = createInterface({ input: process.stdin, output: process.stdout });

function poser(question) {
  return new Promise(resolve => rl.question(question, resolve));
}

// Masque la saisie du mot de passe dans le terminal
function saisirMotDePasse(invite) {
  return new Promise(resolve => {
    process.stdout.write(invite);
    let mdp = '';

    // Sur Windows le mode raw peut ne pas etre disponible —
    // on tente de l'activer, sinon on saisit en clair.
    try {
      process.stdin.setRawMode(true);
    } catch {
      // Pas de TTY (ex. pipe) : lire directement
      rl.question('', ans => resolve(ans));
      return;
    }

    process.stdin.resume();
    process.stdin.setEncoding('utf8');

    function handler(ch) {
      if (ch === '\r' || ch === '\n') {
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdin.removeListener('data', handler);
        process.stdout.write('\n');
        resolve(mdp);
      } else if (ch === '') {
        process.stdout.write('\n');
        process.exit();
      } else if (ch === '\b' || ch === '') {
        if (mdp.length > 0) { mdp = mdp.slice(0, -1); process.stdout.write('\b \b'); }
      } else {
        mdp += ch;
        process.stdout.write('*');
      }
    }
    process.stdin.on('data', handler);
  });
}

async function main() {
  console.log('');
  console.log('=== Creation du compte gerant - Librairie ONS ===');
  console.log('');

  // Verifier la connexion
  try {
    await pool.query('SELECT 1');
    console.log('Connexion PostgreSQL : OK\n');
  } catch (e) {
    console.error('Impossible de se connecter a PostgreSQL :', e.message);
    console.error('Verifiez que PostgreSQL est demarre et que .env est correct.');
    process.exit(1);
  }

  // Lister les gerants existants
  const { rows: existants } = await pool.query(
    `SELECT login, actif FROM utilisateur WHERE role = 'gerant' ORDER BY login`
  );
  if (existants.length > 0) {
    console.log('Gerants existants :');
    existants.forEach(u => console.log(`  - ${u.login} (${u.actif ? 'actif' : 'desactive'})`));
    console.log('');
  }

  const nom   = (await poser('Nom complet : ')).trim();
  if (!nom) { console.error('Le nom ne peut pas etre vide.'); process.exit(1); }

  const login = (await poser('Login       : ')).trim().toLowerCase();
  if (!login) { console.error('Le login ne peut pas etre vide.'); process.exit(1); }

  const { rows: doublon } = await pool.query(
    'SELECT id FROM utilisateur WHERE login = $1', [login]
  );
  if (doublon.length > 0) {
    console.error(`Le login "${login}" est deja utilise.`);
    process.exit(1);
  }

  const mdp = await saisirMotDePasse('Mot de passe (min. 6 car.) : ');
  if (mdp.length < 6) {
    console.error('Le mot de passe doit contenir au moins 6 caracteres.');
    process.exit(1);
  }

  const mdpConfirm = await saisirMotDePasse('Confirmer              : ');
  if (mdp !== mdpConfirm) {
    console.error('Les mots de passe ne correspondent pas.');
    process.exit(1);
  }

  rl.close();

  console.log('\nCreation du compte...');
  const hash = await bcrypt.hash(mdp, 12);

  await pool.query(
    `INSERT INTO utilisateur (nom, login, mot_de_passe_hash, role, actif)
     VALUES ($1, $2, $3, 'gerant', TRUE)`,
    [nom, login, hash]
  );
  await pool.end();

  console.log('');
  console.log('Compte gerant cree avec succes !');
  console.log(`  Nom   : ${nom}`);
  console.log(`  Login : ${login}`);
  console.log(`  Role  : gerant`);
  console.log('');
}

main().catch(e => {
  console.error('Erreur :', e.message);
  process.exit(1);
});
