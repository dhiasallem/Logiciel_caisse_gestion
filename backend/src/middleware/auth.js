import jwt from 'jsonwebtoken';

// Verifie le jeton JWT dans le header Authorization: Bearer <token>
export function verifierJeton(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({ erreur: 'Acces refuse : jeton manquant.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.utilisateur = payload; // { id, login, role }
    next();
  } catch {
    return res.status(401).json({ erreur: 'Acces refuse : jeton invalide ou expire.' });
  }
}

// Autorise uniquement les roles passes en argument
export function exigerRole(...roles) {
  return (req, res, next) => {
    if (!req.utilisateur || !roles.includes(req.utilisateur.role)) {
      return res.status(403).json({
        erreur: `Acces refuse : role requis — ${roles.join(' ou ')}.`,
      });
    }
    next();
  };
}
