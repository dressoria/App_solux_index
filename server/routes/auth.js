/**
 * Solux — routes/auth.js
 *
 * POST /api/auth/register  → Registrar nuevo usuario
 * POST /api/auth/login     → Iniciar sesión
 * POST /api/auth/logout    → Cerrar sesión
 * GET  /api/auth/me        → Obtener usuario autenticado
 */

'use strict';

const express  = require('express');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const db       = require('../database');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();
const SECRET = process.env.JWT_SECRET || 'solux-secret-fallback';

/* Opciones de la cookie JWT */
function cookieOpts() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    maxAge:   7 * 24 * 60 * 60 * 1000, // 7 días en ms
    secure:   process.env.NODE_ENV === 'production',
    path:     '/',
  };
}

/* ── Validaciones simples ───────────────────────────────────────── */
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegister({ name, email, password }) {
  if (!name || name.trim().length < 2)
    return 'El nombre debe tener al menos 2 caracteres.';
  if (!email || !EMAIL_RX.test(email.trim()))
    return 'Introduce un email válido.';
  if (!password || password.length < 6)
    return 'La contraseña debe tener al menos 6 caracteres.';
  return null;
}

/* ══════════════════════════════════════════════════════════════
   POST /api/auth/register
   Body: { name, email, password }
   ══════════════════════════════════════════════════════════════ */
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};

  const validationError = validateRegister({ name, email, password });
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }

  try {
    // Verificar si ya existe el email
    const existing = db.findByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'Ya existe una cuenta con ese email.' });
    }

    // Hash de la contraseña (cost factor 12)
    const password_hash = await bcrypt.hash(password, 12);

    // Crear usuario
    const user = db.createUser({
      name:  name.trim(),
      email: email.trim(),
      password_hash,
      plan:  'Free',
    });

    // Generar JWT
    const token = jwt.sign({ userId: user.id }, SECRET, { expiresIn: '7d' });
    res.cookie('solux_token', token, cookieOpts());

    console.log(`  📝 Registro: ${user.email} (${user.id})`);

    res.status(201).json({
      success: true,
      user: db.safe(user),
    });

  } catch (err) {
    console.error('Error en /register:', err);
    res.status(500).json({ error: 'Error interno del servidor. Intenta nuevamente.' });
  }
});

/* ══════════════════════════════════════════════════════════════
   POST /api/auth/login
   Body: { email, password }
   ══════════════════════════════════════════════════════════════ */
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: 'Email y contraseña son obligatorios.' });
  }

  try {
    // Buscar usuario
    const user = db.findByEmail(email);
    if (!user) {
      // Respuesta genérica para no revelar si el email existe
      return res.status(401).json({ error: 'Email o contraseña incorrectos.' });
    }

    // Verificar contraseña
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Email o contraseña incorrectos.' });
    }

    // Actualizar lastLogin
    db.updateLastLogin(user.id);

    // Generar JWT
    const token = jwt.sign({ userId: user.id }, SECRET, { expiresIn: '7d' });
    res.cookie('solux_token', token, cookieOpts());

    console.log(`  🔑 Login: ${user.email}`);

    res.json({
      success: true,
      user: db.safe(user),
    });

  } catch (err) {
    console.error('Error en /login:', err);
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
router.get('/me', verifyToken, (req, res) => {
  const user = db.findById(req.userId);
  if (!user) {
    res.clearCookie('solux_token', { path: '/' });
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }
  res.json({ user: db.safe(user) });
});

/* ══════════════════════════════════════════════════════════════
   GET /api/auth/stats  (requiere JWT) — datos para dashboard
   ══════════════════════════════════════════════════════════════ */
router.get('/stats', verifyToken, (req, res) => {
  const user = db.findById(req.userId);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

  // Estadísticas simuladas (en producción vendrían de métricas reales)
  const seed = parseInt(user.id, 10) % 100;
  res.json({
    conversations: 248 + seed,
    leads:          64 + Math.floor(seed / 3),
    activeFlows:     7 + (seed % 3),
    conversionRate: 32 + (seed % 8),
    totalUsers:     db.count(),
  });
});

module.exports = router;
