'use strict';

const jwt    = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'solux-secret-fallback';

function verifyToken(req, res, next) {
  const token = req.cookies?.solux_token;

  if (!token) {
    return res.status(401).json({ error: 'No autenticado. Inicia sesión primero.' });
  }

  try {
    const decoded = jwt.verify(token, SECRET);
    req.userId          = decoded.userId;
    req.userEmail       = decoded.email;
    req.userName        = decoded.nombre;
    req.esquemaAsignado = decoded.esquema_asignado;
    next();
  } catch (err) {
    res.clearCookie('solux_token', { path: '/' });
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Sesión expirada. Por favor inicia sesión nuevamente.' });
    }
    return res.status(401).json({ error: 'Token inválido.' });
  }
}

module.exports = { verifyToken };
