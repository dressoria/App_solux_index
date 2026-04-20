'use strict';

/* ══════════════════════════════════════════════════════════════
   dashboard.js — Cerebro SPA del panel Solux
   Funciones públicas: loadModule(modulo), showWelcome(user)
   ══════════════════════════════════════════════════════════════ */

const API = '/api/data';

/* ── Formato moneda USD ────────────────────────────────────── */
function fmtCurrency(n) {
  return new Intl.NumberFormat('es-EC', {
    style:    'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(n || 0);
}

/* ── Renderiza/actualiza las tarjetas KPI ──────────────────── */
function showKPIs(items) {
  const grid = document.getElementById('kpi-grid');
  if (!grid) return;
  grid.innerHTML = items.map(item => `
    <div class="sc">
      <div class="sc-top">
        <span class="sc-label">${item.label}</span>
        <div class="sc-icon ${item.color}">${item.icon}</div>
      </div>
      <div class="sc-num">${item.value}</div>
      <div class="sc-change ${item.updown || ''}">${item.sub || ''}</div>
    </div>`).join('');
  grid.style.display = 'grid';
}

function hideKPIs() {
  const grid = document.getElementById('kpi-grid');
  if (grid) grid.style.display = 'none';
}

/* ── Construye tabla dinámica desde cualquier array de objetos */
function buildTable(data) {
  if (!Array.isArray(data) || !data.length) {
    return `<div class="panel">
      <div style="padding:48px;text-align:center;color:var(--text-3);">
        Sin registros para mostrar.
      </div>
    </div>`;
  }

  // Encabezados automáticos — sin hardcoding de columnas
  const keys  = Object.keys(data[0]);
  const thead = keys.map(k =>
    `<th>${k.replace(/_/g, ' ')}</th>`
  ).join('');

  const tbody = data.map(row =>
    `<tr>${keys.map(k => {
      const val = row[k];
      if (val === null || val === undefined) return '<td>—</td>';
      // Resalta valores monetarios con formato
      if (typeof val === 'number' && (k.includes('total') || k.includes('saldo') || k.includes('precio') || k.includes('monto'))) {
        return `<td style="font-variant-numeric:tabular-nums;">${fmtCurrency(val)}</td>`;
      }
      return `<td>${val}</td>`;
    }).join('')}</tr>`
  ).join('');

  return `
    <div class="panel">
      <div style="overflow-x:auto;">
        <table class="dtable">
          <thead><tr>${thead}</tr></thead>
          <tbody>${tbody}</tbody>
        </table>
      </div>
    </div>`;
}

/* ── Calcula KPIs financieros para el módulo 'pedidos' ─────── */
function calcPedidosKPIs(data) {
  if (!data || !data.length) { hideKPIs(); return; }

  let totalPedido    = 0;
  let totalAbonado   = 0;
  let saldoPendiente = 0;

  for (const row of data) {
    totalPedido    += parseFloat(row.total_pedido    || 0);
    totalAbonado   += parseFloat(row.total_abonado   || 0);
    saldoPendiente += parseFloat(row.saldo_pendiente || 0);
  }

  const pctCobrado = totalPedido > 0
    ? Math.round((totalAbonado / totalPedido) * 100)
    : 0;

  showKPIs([
    {
      label:  'Total Pedidos',
      icon:   '🛒',
      color:  'ib-blue',
      value:  fmtCurrency(totalPedido),
      sub:    `${data.length} registros`,
      updown: 'up',
    },
    {
      label:  'Total Abonado',
      icon:   '💰',
      color:  'ib-green',
      value:  fmtCurrency(totalAbonado),
      sub:    `${pctCobrado}% cobrado`,
      updown: 'up',
    },
    {
      label:  'Saldo Pendiente',
      icon:   '⏳',
      color:  'ib-orange',
      value:  fmtCurrency(saldoPendiente),
      sub:    'Por cobrar',
      updown: saldoPendiente > 0 ? 'down' : 'up',
    },
    {
      label:  'Registros',
      icon:   '📋',
      color:  'ib-purple',
      value:  data.length,
      sub:    'en total',
      updown: '',
    },
  ]);
}

/* ── Marca el ítem activo en el sidebar ────────────────────── */
function setActiveNav(modulo) {
  document.querySelectorAll('.s-item[data-modulo]').forEach(el => {
    el.classList.toggle('active', el.dataset.modulo === modulo);
  });
}

/* ── Spinner en el área de contenido ──────────────────────── */
function showContentLoader() {
  const el = document.getElementById('module-content');
  if (!el) return;
  el.innerHTML = `
    <div class="panel" style="padding:64px 32px;text-align:center;">
      <div class="loading-spinner" style="margin:0 auto 16px;width:36px;height:36px;"></div>
      <p style="color:var(--text-3);font-size:14px;">Cargando datos...</p>
    </div>`;
}

/* ── Actualiza título de la página ─────────────────────────── */
function setPageTitle(modulo) {
  const title = modulo.charAt(0).toUpperCase() + modulo.slice(1).replace(/_/g, ' ');
  const el = document.getElementById('page-title');
  const sub = document.getElementById('page-sub');
  if (el)  el.textContent = title;
  if (sub) sub.textContent = `Módulo: ${modulo}`;
}

/* ══════════════════════════════════════════════════════════════
   loadModule(modulo) — función principal del SPA
   Hace fetch a /api/data/:modulo y renderiza la vista
   ══════════════════════════════════════════════════════════════ */
async function loadModule(modulo) {
  setActiveNav(modulo);
  setPageTitle(modulo);
  showContentLoader();

  // Cerrar sidebar en móvil
  if (window.closeSidebar) window.closeSidebar();

  try {
    const res = await fetch(`${API}/${encodeURIComponent(modulo)}`, {
      credentials: 'include',
    });

    // JWT expirado o inválido
    if (res.status === 401) {
      window.location.href = '/login.html';
      return;
    }

    const json = await res.json();

    if (!res.ok) {
      document.getElementById('module-content').innerHTML = `
        <div class="panel" style="padding:40px;text-align:center;">
          <div style="font-size:36px;margin-bottom:12px;">⚠️</div>
          <p style="color:#c0392b;font-size:14px;">${json.error || 'Error al cargar el módulo.'}</p>
        </div>`;
      hideKPIs();
      return;
    }

    const data = json.data;

    // KPI financieros solo para 'pedidos'
    if (modulo === 'pedidos') {
      calcPedidosKPIs(data);
    } else {
      hideKPIs();
    }

    document.getElementById('module-content').innerHTML = buildTable(data);

  } catch (err) {
    document.getElementById('module-content').innerHTML = `
      <div class="panel" style="padding:40px;text-align:center;">
        <div style="font-size:36px;margin-bottom:12px;">❌</div>
        <p style="color:#c0392b;font-size:14px;">Error de conexión: ${err.message}</p>
      </div>`;
    hideKPIs();
  }
}

/* ══════════════════════════════════════════════════════════════
   showWelcome(user) — pantalla inicial del dashboard
   ══════════════════════════════════════════════════════════════ */
function showWelcome(user) {
  hideKPIs();

  const hour     = new Date().getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 18 ? 'Buenas tardes' : 'Buenas noches';
  const nombre   = (user?.nombre || user?.email || 'Usuario').split(' ')[0];
  const esquema  = user?.esquema_asignado || '';

  document.getElementById('module-content').innerHTML = `
    <div class="panel" style="padding:48px 32px;text-align:center;">
      <div style="font-size:52px;margin-bottom:16px;">👋</div>
      <h2 style="font-size:26px;font-weight:800;letter-spacing:-0.03em;margin-bottom:8px;">
        ${greeting}, ${nombre}
      </h2>
      <p style="font-size:15px;color:var(--text-3);max-width:420px;margin:0 auto 28px;line-height:1.6;">
        Selecciona un módulo del menú lateral para visualizar y gestionar
        los datos de tu cuenta${esquema ? ` <strong>(${esquema})</strong>` : ''}.
      </p>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
        <button class="btn btn-gradient" onclick="loadModule('pedidos')">📦 Ver Pedidos</button>
        <button class="btn btn-ghost"    onclick="loadModule('clientes')">👥 Ver Clientes</button>
        <button class="btn btn-ghost"    onclick="loadModule('productos')">🏷️ Ver Productos</button>
      </div>
    </div>`;

  // Título de página
  const el  = document.getElementById('page-title');
  const sub = document.getElementById('page-sub');
  if (el)  el.textContent  = 'Resumen';
  if (sub) sub.textContent = 'Bienvenido a tu panel de control';
}

/* ── Exponer funciones globalmente ─────────────────────────── */
window.loadModule  = loadModule;
window.showWelcome = showWelcome;
window.buildTable  = buildTable;
