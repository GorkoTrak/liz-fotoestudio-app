import { neon } from '@neondatabase/serverless';

export function getDB() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('Falta configurar DATABASE_URL en las variables de entorno.');
  }
  return neon(url);
}

export function sql(strings, ...values) {
  return getDB()(strings, ...values);
}


