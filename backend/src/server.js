import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import produitsRouter from './routes/produits.js';
import ventesRouter from './routes/ventes.js';
import clientsRouter from './routes/clients.js';

dotenv.config();

const app = express();

app.use(cors());            // autorise le front React a appeler l'API
app.use(express.json());    // parse le corps JSON des requetes

// Route de sante (pour verifier que l'API tourne)
app.get('/api/sante', (req, res) => res.json({ ok: true }));

// Modules metier
app.use('/api/produits', produitsRouter);
app.use('/api/ventes', ventesRouter);
app.use('/api/clients', clientsRouter);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API librairie demarree sur http://localhost:${PORT}`);
});
