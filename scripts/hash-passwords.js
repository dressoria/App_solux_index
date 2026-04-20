/**
 * scripts/hash-passwords.js
 *
 * Migra contraseñas en texto plano de public.usuarios_dashboard a bcrypt.
 * Solo procesa registros cuya contraseña NO empieza con '$2a$' o '$2b$'.
 *
 * Uso:
 *   node scripts/hash-passwords.js
 *   -- o --
 *   npm run hash-passwords
 */

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const pool = new Pool({
  host:     process.env.PG_HOST     || 'localhost',
  port:     parseInt(process.env.PG_PORT || '5432', 10),
  database: process.env.PG_DATABASE || 'milusk_saas',
  user:     process.env.PG_USER     || 'postgres',
  password: process.env.PG_PASSWORD || '',
  ssl:      process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

const BCRYPT_COST = 12;

async function run() {
  const client = await pool.connect();
  try {
    // Seleccionar solo los usuarios con contraseña aún en texto plano
    const { rows } = await client.query(`
      SELECT id, email, password
      FROM public.usuarios_dashboard
      WHERE password IS NOT NULL
        AND password NOT LIKE '$2a$%'
        AND password NOT LIKE '$2b$%'
    `);

    if (!rows.length) {
      console.log('✅ No hay contraseñas en texto plano. Nada que migrar.');
      return;
    }

    console.log(`🔐 Encontrados ${rows.length} usuario(s) con contraseña en texto plano.\n`);

    for (const user of rows) {
      const hash = await bcrypt.hash(user.password, BCRYPT_COST);
      await client.query(
        'UPDATE public.usuarios_dashboard SET password = $1 WHERE id = $2',
        [hash, user.id]
      );
      // Enmascarar el email en el log por privacidad
      const maskedEmail = user.email.replace(/(?<=.{2}).(?=[^@]*@)/g, '*');
      console.log(`  ✓  ${maskedEmail}  →  [bcrypt hash]`);
    }

    console.log(`\n✅ ${rows.length} contraseña(s) migradas exitosamente a bcrypt (cost=${BCRYPT_COST}).`);

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('\n❌ Error durante la migración:', err.message);
  process.exit(1);
});
