'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const express      = require('express');
const cookieParser = require('cookie-parser');
const cors         = require('cors');
const path         = require('path');

const authRoutes = require('./routes/auth');
const dataRoutes = require('./routes/data');

const app  = express();
const PORT = process.env.PORT || 3000;

/* ── Middleware global ────────────────────────────────────────── */
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(cors({ origin: true, credentials: true }));

/* ── Seguridad: bloquear rutas internas ───────────────────────── */
app.use((req, res, next) => {
  const blocked = ['/server', '/data', '/node_modules', '/.env', '/package.json', '/package-lock.json'];
  for (const b of blocked) {
    if (req.path === b || req.path.startsWith(b + '/')) {
      return res.status(403).send('Forbidden');
    }
  }
  next();
});

/* ── API Routes ────────────────────────────────────────────────── */
app.use('/api/auth', authRoutes);
app.use('/api/data', dataRoutes);

/* ── Health check ─────────────────────────────────────────────── */
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'Solux', version: '2.0.0', time: new Date().toISOString() });
});

/* ── Archivos estáticos ────────────────────────────────────────── */
const STATIC_ROOT = path.join(__dirname, '..');
app.use(express.static(STATIC_ROOT, { index: 'index.html', extensions: ['html'] }));

/* ── Fallback SPA ─────────────────────────────────────────────── */
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Ruta no encontrada.' });
  }
  res.sendFile(path.join(STATIC_ROOT, 'index.html'));
});

/* ── Error global ─────────────────────────────────────────────── */
app.use((err, req, res, _next) => {
  console.error('❌ Error no manejado:', err.message);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

/* ── Arranque ─────────────────────────────────────────────────── */
app.listen(PORT, () => {
  console.log('\n╔════════════════════════════════════════╗');
  console.log('║   ⚡ Solux SaaS — Servidor iniciado    ║');
  console.log('╠════════════════════════════════════════╣');
  console.log(`║   URL:  http://localhost:${PORT}           ║`);
  console.log(`║   DB:   ${(process.env.PG_DATABASE || 'milusk_saas').padEnd(31)}║`);
  console.log(`║   Env:  ${(process.env.NODE_ENV || 'development').padEnd(31)}║`);
  console.log('╚════════════════════════════════════════╝\n');
  console.log('  Rutas API:');
  console.log('  → POST /api/auth/login');
  console.log('  → POST /api/auth/logout');
  console.log('  → GET  /api/auth/me');
  console.log('  → GET  /api/data/:modulo  (protegida, multi-tenant)\n');
});
