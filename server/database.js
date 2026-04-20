/**
 * Solux — database.js
 * Base de datos simple en JSON (sin compilación nativa).
 * Archivo: data/solux.db.json
 *
 * Estructura:
 * {
 *   users: [
 *     { id, name, email, password_hash, plan, avatar, company, createdAt, lastLogin }
 *   ]
 * }
 */

'use strict';

const fs   = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH  = path.join(DATA_DIR, 'solux.db.json');

/* ── Helpers internos ─────────────────────────────────────────── */

function _ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function _read() {
  _ensureDir();
  if (!fs.existsSync(DB_PATH)) {
    const initial = { users: [] };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
  } catch {
    const fresh = { users: [] };
    fs.writeFileSync(DB_PATH, JSON.stringify(fresh, null, 2), 'utf-8');
    return fresh;
  }
}

function _write(data) {
  _ensureDir();
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

/* ── API pública ──────────────────────────────────────────────── */

const db = {

  /* Busca usuario por email (case-insensitive) */
  findByEmail(email) {
    const { users } = _read();
    return users.find(u => u.email.toLowerCase() === email.toLowerCase().trim()) || null;
  },

  /* Busca usuario por ID */
  findById(id) {
    const { users } = _read();
    return users.find(u => String(u.id) === String(id)) || null;
  },

  /* Crea un nuevo usuario */
  createUser({ name, email, password_hash, plan = 'Free', avatar = '', company = '' }) {
    const store = _read();
    const newUser = {
      id:            Date.now().toString(),
      name:          name.trim(),
      email:         email.toLowerCase().trim(),
      password_hash,
      plan,
      avatar:        avatar || name.trim().charAt(0).toUpperCase(),
      company,
      createdAt:     new Date().toISOString(),
      lastLogin:     null,
    };
    store.users.push(newUser);
    _write(store);
    return newUser;
  },

  /* Actualiza lastLogin */
  updateLastLogin(id) {
    const store = _read();
    const user  = store.users.find(u => String(u.id) === String(id));
    if (user) {
      user.lastLogin = new Date().toISOString();
      _write(store);
    }
  },

  /* Actualiza plan del usuario */
  updatePlan(id, plan) {
    const store = _read();
    const user  = store.users.find(u => String(u.id) === String(id));
    if (user) {
      user.plan = plan;
      _write(store);
    }
  },

  /* Retorna usuario seguro (sin password_hash) */
  safe(user) {
    if (!user) return null;
    const { password_hash, ...safe } = user;
    return safe;
  },

  /* Total de usuarios registrados */
  count() {
    return _read().users.length;
  },
};

/* ── Seed: usuario demo ───────────────────────────────────────── */
function seedDemoUser() {
  const existing = db.findByEmail('demo@solux.com');
  if (!existing) {
    const hash = bcrypt.hashSync('demo123', 10);
    db.createUser({
      name:          'Demo User',
      email:         'demo@solux.com',
      password_hash: hash,
      plan:          'Pro',
      avatar:        'D',
      company:       'Solux Demo',
    });
    console.log('  ✅ Usuario demo creado: demo@solux.com / demo123');
  }
}

// Ejecutar seed al importar
seedDemoUser();

module.exports = db;
