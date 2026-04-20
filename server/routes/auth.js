'use strict';

const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const pool    = require('../db/postgres');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();
const SECRET = process.env.JWT_SECRET || 'solux-secret-fallback';

function cookieOpts() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    maxAge:   7 * 24 * 60 * 60 * 1000,
    secure:   process.env.NODE_ENV === 'production',
    path:     '/',
  };
}

function issueToken(user) {
  return jwt.sign(
    {
      userId:           user.id,
      email:            user.email,
      nombre:           user.nombre,
      esquema_asignado: user.esquema_asignado,
    },
    SECRET,
    { expiresIn: '7d' }
  );
}

/* ══════════════════════════════════════════════════════════════
   POST /api/auth/login
   Body: { email, password }
   Valida contra public.usuarios_dashboard
   ══════════════════════════════════════════════════════════════ */
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: 'Email y contraseña son obligatorios.' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT * FROM public.usuarios_dashboard WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email.trim()]
    );
    const user = rows[0];

    if (!user) {
      return res.status(401).json({ error: 'Email o contraseña incorrectos.' });
    }

    // Soporta bcrypt (hash) y texto plano (antes de migración)
    let valid = false;
    const stored = user.password || '';
    if (stored.startsWith('$2a$') || stored.startsWith('$2b$')) {
      valid = await bcrypt.compare(password, stored);
    } else {
      valid = (password === stored);
    }

    if (!valid) {
      return res.status(401).json({ error: 'Email o contraseña incorrectos.' });
    }

    const token = issueToken(user);
    res.cookie('solux_token', token, cookieOpts());

    console.log(`  🔑 Login: ${user.email} [esquema: ${user.esquema_asignado}]`);

    res.json({
      success: true,
      user: {
        id:               user.id,
        email:            user.email,
        nombre:           user.nombre,
        esquema_asignado: user.esquema_asignado,
      },
    });
  } catch (err) {
    console.error('Error en /login:', err.message);
    res.status(500).json({ error: 'Error interno del servidor. Intenta nuevamente.' });
  }
});

/* ══════════════════════════════════════════════════════════════
   POST /api/auth/logout
   ══════════════════════════════════════════════════════════════ */
router.post('/logout', (req, res) => {
  res.clearCookie('solux_token', { path: '/' });
  res.json({ success: true });
});

/* ══════════════════════════════════════════════════════════════
   GET /api/auth/me  (requiere JWT)
   ══════════════════════════════════════════════════════════════ */
router.get('/me', verifyToken, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, email, nombre, esquema_asignado FROM public.usuarios_dashboard WHERE id = $1 LIMIT 1',
      [req.userId]
    );
    const user = rows[0];
    if (!user) {
      res.clearCookie('solux_token', { path: '/' });
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }
    res.json({ user });
  } catch (err) {
    console.error('Error en /me:', err.message);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
});

module.exports = router;
