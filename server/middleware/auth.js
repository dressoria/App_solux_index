/**
 * Solux — middleware/auth.js
 * Verifica el JWT en la cookie solux_token.
 * Adjunta req.userId si el token es válido.
 */

'use strict';

const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'solux-secret-fallback';

function verifyToken(req, res, next) {
  const token = req.cookies && req.cookies.solux_token;

  if (!token) {
    return res.status(401).json({ error: 'No autenticado. Inicia sesión primero.' });
  }

  try {
    const decoded = jwt.verify(token, SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    // Token inválido o expirado → limpiar cookie
    res.clearCookie('solux_token', { path: '/' });
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Sesión expirada. Por favor inicia sesión nuevamente.' });
    }
    return res.status(401).json({ error: 'Token inválido.' });
  }
}

module.exports = { verifyToken };
