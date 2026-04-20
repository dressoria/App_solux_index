'use strict';

const express = require('express');
const pool    = require('../db/postgres');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// Solo letras, números y guiones bajos — evita inyección SQL en nombres de tabla/esquema
const SAFE_IDENT = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

/* ══════════════════════════════════════════════════════════════
   GET /api/data/:modulo
   - Requiere JWT válido
   - Usa esquema_asignado del JWT como search_path (multi-tenant)
   ══════════════════════════════════════════════════════════════ */
router.get('/:modulo', verifyToken, async (req, res) => {
  const modulo  = req.params.modulo;
  const esquema = req.esquemaAsignado;

  if (!SAFE_IDENT.test(modulo)) {
    return res.status(400).json({ error: 'Nombre de módulo inválido.' });
  }
  if (!esquema || !SAFE_IDENT.test(esquema)) {
    return res.status(403).json({ error: 'Esquema de tenant no configurado para este usuario.' });
  }

  const client = await pool.connect();
  try {
    // Aislar al tenant — cada query corre en su propio esquema
    await client.query(`SET search_path TO "${esquema}", public`);

    const result = await client.query(
      `SELECT * FROM "${modulo}" LIMIT 1000`
    );

    res.json({
      success: true,
      modulo,
      esquema,
      total:  result.rowCount,
      data:   result.rows,
    });
  } catch (err) {
    console.error(`[/api/data/${modulo}] esquema=${esquema}:`, err.message);

    // Tabla no encontrada
    if (err.code === '42P01') {
      return res.status(404).json({
        error: `El módulo '${modulo}' no existe en el esquema '${esquema}'.`,
      });
    }
    res.status(500).json({ error: 'Error al consultar los datos.' });
  } finally {
    // Liberar la conexión siempre
    client.release();
  }
});

module.exports = router;
