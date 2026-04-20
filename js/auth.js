/**
 * Solux — js/auth.js
 * Cliente de autenticación basado en API REST.
 * El servidor gestiona sesiones con JWT en cookies httpOnly.
 *
 * REQUIERE ejecutar: http://localhost:3000 (no file://)
 */

'use strict';

const AUTH = {
  /** Usuario en caché para evitar múltiples llamadas */
  _user:    null,
  _checked: false,

  /* ── Métodos privados ─────────────────────────────────────── */

  async _post(endpoint, body) {
    const res = await fetch('/api/auth/' + endpoint, {
      method:      'POST',
      headers:     { 'Content-Type': 'application/json' },
      credentials: 'include',
      body:        JSON.stringify(body),
    });
    const data = await res.json();
    return { ok: res.ok, status: res.status, data };
  },

  async _get(endpoint) {
    const res = await fetch('/api/auth/' + endpoint, {
      method:      'GET',
      credentials: 'include',
    });
    if (!res.ok) return null;
    return res.json();
  },

  /* ── API pública ──────────────────────────────────────────── */

  /**
   * Iniciar sesión.
   * @returns {{ success: boolean, user?: object, error?: string }}
   */
  async login(email, password) {
    const { ok, data } = await this._post('login', { email, password });
    if (ok) {
      this._user    = data.user;
      this._checked = true;
      return { success: true, user: data.user };
    }
    return { success: false, error: data.error || 'Error al iniciar sesión.' };
  },

  /**
   * Registrar nueva cuenta.
   * @returns {{ success: boolean, user?: object, error?: string }}
   */
  async register(name, email, password) {
    const { ok, data } = await this._post('register', { name, email, password });
    if (ok) {
      this._user    = data.user;
      this._checked = true;
      return { success: true, user: data.user };
    }
    return { success: false, error: data.error || 'Error al registrarse.' };
  },

  /**
   * Cerrar sesión (invalida cookie en servidor y redirige).
   */
  async logout() {
    try {
      await this._post('logout', {});
    } catch { /* ignore */ }
    this._user    = null;
    this._checked = false;
    window.location.href = '/login.html';
  },

  /**
   * Obtener el usuario autenticado actual.
   * Llama a /api/auth/me la primera vez; en adelante usa caché.
   * @returns {object|null}
   */
  async getUser() {
    if (this._checked) return this._user;
    try {
      const data = await this._get('me');
      this._user    = data ? data.user : null;
      this._checked = true;
    } catch {
      this._user    = null;
      this._checked = true;
    }
    return this._user;
  },

  /**
   * Protege una página: si no hay sesión, redirige a /login.html.
   * @returns {object|null} usuario autenticado o null si redirige
   */
  async requireAuth() {
    const user = await this.getUser();
    if (!user) {
      window.location.href = '/login.html';
      return null;
    }
    return user;
  },

  /**
   * Actualiza los elementos del nav según el estado de sesión.
   * Atributos usados:
   *   data-auth="login-btn"   → link de login / nombre del usuario
   *   data-auth="cta-btn"     → botón principal CTA
   *   data-auth="logout-btn"  → botón de logout (oculto si no hay sesión)
   */
  async updateNav() {
    const user = await this.getUser();

    const loginBtn  = document.querySelector('[data-auth="login-btn"]');
    const logoutBtn = document.querySelector('[data-auth="logout-btn"]');
    const ctaBtn    = document.querySelector('[data-auth="cta-btn"]');

    if (user) {
      const displayName = user.nombre || user.name || user.email || 'Panel';
      const first = displayName.split(' ')[0];
      if (loginBtn) {
        loginBtn.textContent = first;
        loginBtn.href        = '/dashboard.html';
        loginBtn.title       = user.email;
      }
      if (ctaBtn) {
        ctaBtn.textContent = 'Ir al panel →';
        ctaBtn.href        = '/dashboard.html';
      }
      if (logoutBtn) logoutBtn.style.display = 'inline-flex';
    } else {
      if (loginBtn)  { loginBtn.textContent = 'Iniciar sesión'; loginBtn.href = '/login.html'; }
      if (logoutBtn) logoutBtn.style.display = 'none';
    }
  },
};

/* ── Inicializar en cada página ─────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Actualizar nav (no bloquea el render)
  AUTH.updateNav().catch(() => {});

  // Botones de logout
  document.querySelectorAll('[data-auth="logout-btn"]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.preventDefault();
      AUTH.logout();
    });
  });
});
