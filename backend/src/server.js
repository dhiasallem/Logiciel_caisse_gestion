import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { join } from 'path';

import authRouter from './routes/auth.js';
import produitsRouter from './routes/produits.js';
import ventesRouter from './routes/ventes.js';
import clientsRouter from './routes/clients.js';
import stockRouter from './routes/stock.js';
import rapportsRouter from './routes/rapports.js';
import facturesRouter from './routes/factures.js';
import utilisateursRouter from './routes/utilisateurs.js';
import devisRouter from './routes/devis.js';
import { verifierJeton, exigerRole } from './middleware/auth.js';

// IS_SEA est injecte par esbuild lors de la compilation (--define:IS_SEA=true).
// En developpement la variable n'existe pas => typeof renvoie 'undefined'.
const enSEA = typeof IS_SEA !== 'undefined' && IS_SEA;

// En mode exe : process.cwd() = dossier livraison/ (fixe par la tache planifiee)
// En mode dev : process.cwd() = backend/ => remonter d'un niveau pour trouver frontend/
if (enSEA) {
  dotenv.config({ path: join(process.cwd(), '.env') });
} else {
  dotenv.config();
}

const distFrontend = enSEA
  ? join(process.cwd(), 'frontend', 'dist')
  : join(process.cwd(), '..', 'frontend', 'dist');

const app = express();

// CORS restreint à localhost uniquement (app locale, jamais exposée sur internet)
app.use(cors({
  origin: (origin, cb) => {
    // Autorise les requêtes sans origin (appels directs) et localhost sur tout port
    if (!origin || /^https?:\/\/localhost(:\d+)?$/.test(origin)) return cb(null, true);
    cb(new Error('CORS: origine non autorisée'));
  },
}));

app.use(express.json());

// En production : servir les fichiers statiques du build React
app.use(express.static(distFrontend));

// Limite de tentatives de connexion : 10 essais par 15 minutes par IP
const limiteurLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { erreur: 'Trop de tentatives de connexion. Réessayez dans 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Routes publiques (aucun jeton requis)
app.get('/api/sante', (req, res) => res.json({ ok: true }));
app.use('/api/auth', limiteurLogin, authRouter);

// Toutes les routes ci-dessous exigent un jeton JWT valide
app.use(verifierJeton);

// Routes accessibles a tout utilisateur connecte (vendeur ou gerant)
app.use('/api/produits', produitsRouter);   // DELETE interne protege par exigerRole
app.use('/api/ventes', ventesRouter);
app.use('/api/clients', clientsRouter);     // DELETE interne protege par exigerRole
app.use('/api/stock', stockRouter);         // ajustement interne protege par exigerRole
app.use('/api/factures', facturesRouter);
app.use('/api/devis',   devisRouter);

// Routes reservees au gerant (donnees financieres sensibles)
app.use('/api/rapports',      exigerRole('gerant'), rapportsRouter);
app.use('/api/utilisateurs',  exigerRole('gerant'), utilisateursRouter);

// Fallback SPA : toute URL inconnue renvoie index.html (React Router gere la navigation)
app.get('*', (req, res) => {
  res.sendFile(join(distFrontend, 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Librairie ONS demarree sur http://localhost:${PORT}`);
});
