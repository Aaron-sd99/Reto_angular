import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const PORT = Number(process.env.MOCK_PORT ?? 3100);
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 1_500_000;
const MAX_REQUESTS_PER_MINUTE = 120;
const fields = ['id', 'name', 'description', 'logo', 'date_release', 'date_revision'];
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const databasePath = resolve(process.env.DEMO_DB_PATH ?? resolve(scriptDirectory, '../data/products-demo.sqlite'));
mkdirSync(dirname(databasePath), { recursive: true });
const db = new DatabaseSync(databasePath, { enableForeignKeyConstraints: true });

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS products (
    author_id TEXT NOT NULL CHECK(length(author_id) = 9),
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    logo TEXT NOT NULL,
    date_release TEXT NOT NULL,
    date_revision TEXT NOT NULL,
    PRIMARY KEY (author_id, id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS product_images (
    author_id TEXT NOT NULL CHECK(length(author_id) = 9),
    image_id TEXT NOT NULL PRIMARY KEY,
    mime_type TEXT NOT NULL,
    bytes BLOB NOT NULL,
    created_at TEXT NOT NULL
  ) STRICT;
`);

const statement = {
  count: db.prepare('SELECT COUNT(*) AS total FROM products WHERE author_id = ?'),
  list: db.prepare('SELECT id, name, description, logo, date_release, date_revision FROM products WHERE author_id = ? ORDER BY id COLLATE NOCASE'),
  exists: db.prepare('SELECT 1 FROM products WHERE author_id = ? AND id = ? LIMIT 1'),
  insert: db.prepare('INSERT INTO products (author_id, id, name, description, logo, date_release, date_revision) VALUES (?, ?, ?, ?, ?, ?, ?)'),
  update: db.prepare('UPDATE products SET name = ?, description = ?, logo = ?, date_release = ?, date_revision = ? WHERE author_id = ? AND id = ?'),
  remove: db.prepare('DELETE FROM products WHERE author_id = ? AND id = ?'),
  insertImage: db.prepare('INSERT INTO product_images (author_id, image_id, mime_type, bytes, created_at) VALUES (?, ?, ?, ?, ?)'),
  image: db.prepare('SELECT mime_type, bytes FROM product_images WHERE image_id = ? LIMIT 1')
};

const day = (date = new Date()) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
function nextYear(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const [year, month, date] = value.split('-').map(Number);
  if (year >= 9999 || month < 1 || month > 12 || date < 1 || date > new Date(Date.UTC(year, month, 0)).getUTCDate()) return '';
  return [year + 1, String(month).padStart(2, '0'), String(Math.min(date, new Date(Date.UTC(year + 1, month, 0)).getUTCDate())).padStart(2, '0')].join('-');
}
function initialProducts() {
  const fixture = [
    ['trj-crd', 'Tarjeta de crédito', 'Tarjeta para compras y consumos bajo modalidad de crédito'], ['cta-ah', 'Cuenta de ahorros', 'Cuenta para ahorrar y administrar el dinero'], ['cred-pers', 'Crédito personal', 'Financiamiento de libre disponibilidad para clientes'], ['cred-viv', 'Crédito hipotecario', 'Financiamiento para la compra de vivienda'], ['trj-deb', 'Tarjeta de débito', 'Tarjeta para retiros y compras con saldo disponible'], ['inv-plazo', 'Depósito a plazo', 'Inversión a plazo fijo con rentabilidad pactada'], ['cta-corr', 'Cuenta corriente', 'Cuenta para administrar pagos y transacciones'], ['cred-auto', 'Crédito vehicular', 'Financiamiento destinado a la adquisición de vehículos'], ['seg-vida', 'Seguro de vida', 'Protección económica para los beneficiarios'], ['banca-dig', 'Banca digital', 'Servicios financieros accesibles desde internet'], ['cred-micro', 'Microcrédito', 'Financiamiento para pequeños negocios'], ['plan-ah', 'Ahorro programado', 'Plan de ahorro con aportaciones periódicas']
  ];
  const release = day();
  return fixture.map(([id, name, description]) => ({ id, name, description, logo: '/product-icon.svg', date_release: release, date_revision: nextYear(release) }));
}
function seed(authorId) {
  if (statement.count.get(authorId).total) return;
  db.exec('BEGIN IMMEDIATE');
  try { for (const product of initialProducts()) statement.insert.run(authorId, product.id, product.name, product.description, product.logo, product.date_release, product.date_revision); db.exec('COMMIT'); }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}

function clean(value) { return typeof value === 'string' ? value.trim() : ''; }
function normalizeLogoUrl(value) {
  try { const url = new URL(value); return /(^|\.)bing\.com$/u.test(url.hostname) && url.pathname === '/images/search' ? (url.searchParams.get('mediaurl') ?? value) : value; } catch { return value; }
}
function hasUnsafeCharacters(value) { return /[\u0000-\u001f\u007f<>`{}\\]/u.test(value); }
function safeLogo(value) {
  if (value.startsWith('/') && /^\/[a-zA-Z0-9/_-]+\.(?:svg|png|jpe?g|webp)$/u.test(value)) return true;
  if (/^\/mock-api\/bp\/products\/logo\?id=[0-9a-f-]{36}$/u.test(value)) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && /\.(?:svg|png|jpe?g|webp)$/iu.test(url.pathname); } catch { return false; }
}
function hasMeaningfulText(value) { return (value.match(/[\p{L}\p{N}]/gu) ?? []).length >= 2 && !/([^\p{L}\p{N}\s])\1{2,}/u.test(value); }
function validate(input) {
  const product = Object.fromEntries(fields.map(field => [field, clean(input?.[field])]));
  product.logo = normalizeLogoUrl(product.logo);
  const errors = {};
  for (const field of fields) if (!product[field]) errors[field] = 'Este campo es requerido.';
  if (!errors.id && !/^[a-z0-9][a-z0-9-]{1,8}[a-z0-9]$/u.test(product.id)) errors.id = 'El ID solo admite minúsculas, números y guiones; debe tener 3 a 10 caracteres.';
  for (const [field, min, max] of [['name', 5, 100], ['description', 10, 200]]) {
    const value = product[field];
    if (!errors[field] && (value.length < min || value.length > max)) errors[field] = `Debe tener entre ${min} y ${max} caracteres.`;
    if (!errors[field] && hasUnsafeCharacters(value)) errors[field] = 'Contiene caracteres no permitidos.';
    if (!errors[field] && !hasMeaningfulText(value)) errors[field] = 'Ingresa texto significativo; evita símbolos repetidos.';
  }
  if (!errors.logo && (!safeLogo(product.logo) || hasUnsafeCharacters(product.logo))) errors.logo = 'Usa una ruta local válida o una URL HTTPS.';
  if (!errors.date_release && (!nextYear(product.date_release) || product.date_release < day())) errors.date_release = 'La fecha de liberación no es válida.';
  if (!errors.date_revision && product.date_revision !== nextYear(product.date_release)) errors.date_revision = 'La revisión debe ser exactamente un año posterior.';
  return { product, errors };
}

function securityHeaders(res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()'); res.setHeader('Content-Security-Policy', "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
}
function json(res, status, body) { securityHeaders(res); res.statusCode = status; res.end(JSON.stringify(body)); }
function image(res, mimeType, bytes) { securityHeaders(res); res.setHeader('Content-Type', mimeType); res.setHeader('Content-Length', bytes.length); res.statusCode = 200; res.end(bytes); }
function log(method, path, status) { console.info(JSON.stringify({ event: 'demo_api', method, path, status, at: new Date().toISOString() })); }
async function readBody(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new Error('UNSUPPORTED_MEDIA_TYPE');
  let body = '';
  for await (const chunk of req) { body += chunk; if (Buffer.byteLength(body) > MAX_BODY_BYTES) throw new Error('PAYLOAD_TOO_LARGE'); }
  const parsed = JSON.parse(body);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('INVALID_JSON');
  return parsed;
}
function parseImage(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/u.exec(dataUrl);
  if (!match) return null;
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) return null;
  const signatures = { 'image/png': bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])), 'image/jpeg': bytes.subarray(0, 3).equals(Buffer.from([255,216,255])), 'image/webp': bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP' };
  return signatures[match[1]] ? { mimeType: match[1], bytes } : null;
}
const requestWindows = new Map();
function isRateLimited(ip) { const now = Date.now(); const window = (requestWindows.get(ip) ?? []).filter(time => now - time < 60_000); window.push(now); requestWindows.set(ip, window); return window.length > MAX_REQUESTS_PER_MINUTE; }

const server = createServer(async (req, res) => {
  const requestUrl = new URL(req.url, 'http://localhost'); const path = requestUrl.pathname.replace(/^\/mock-api/, ''); const ip = req.socket.remoteAddress ?? 'unknown';
  const reply = (status, body) => { log(req.method, path, status); return json(res, status, body); };
  try {
    if (isRateLimited(ip)) return reply(429, { message: 'Demasiadas solicitudes. Inténtalo en un minuto.' });
    if (!['/bp/products', '/bp/products/verification', '/bp/products/logo'].includes(path)) return reply(404, { message: 'Ruta no encontrada.' });
    const id = clean(requestUrl.searchParams.get('id'));
    // Las etiquetas <img> no pueden enviar authorId. El UUID de 128 bits es una referencia opaca y la API solo escucha en loopback.
    if (path === '/bp/products/logo' && req.method === 'GET') {
      const stored = statement.image.get(id);
      if (!stored) return reply(404, { message: 'Imagen no encontrada.' });
      log(req.method, path, 200);
      return image(res, stored.mime_type, stored.bytes);
    }
    const authorId = req.headers.authorid;
    if (typeof authorId !== 'string' || !/^\d{9}$/.test(authorId)) return reply(400, { message: 'Header authorId inválido.' });
    seed(authorId);
    if (path === '/bp/products/logo') {
      if (req.method === 'POST') { const uploaded = parseImage((await readBody(req)).dataUrl); if (!uploaded) return reply(400, { message: 'Imagen inválida. Usa PNG, JPEG o WebP de hasta 1.5 MB.' }); const imageId = randomUUID(); statement.insertImage.run(authorId, imageId, uploaded.mimeType, uploaded.bytes, new Date().toISOString()); return reply(201, { url: `/mock-api/bp/products/logo?id=${imageId}` }); }
      return reply(405, { message: 'Método no permitido.' });
    }
    if (path === '/bp/products/verification' && req.method === 'GET') return reply(200, Boolean(id && statement.exists.get(authorId, id)));
    if (path !== '/bp/products') return reply(405, { message: 'Método no permitido.' });
    if (req.method === 'GET') return reply(200, statement.list.all(authorId));
    if (req.method === 'DELETE') { if (!/^[a-z0-9][a-z0-9-]{1,8}[a-z0-9]$/u.test(id)) return reply(400, { message: 'ID inválido.' }); return statement.remove.run(authorId, id).changes ? reply(200, { message: 'Producto eliminado correctamente.' }) : reply(404, { message: 'Producto no encontrado.' }); }
    if (!['POST', 'PUT'].includes(req.method ?? '')) return reply(405, { message: 'Método no permitido.' });
    const { product, errors } = validate(await readBody(req));
    if (Object.keys(errors).length) return reply(206, errors);
    if (req.method === 'POST') { if (statement.exists.get(authorId, product.id)) return reply(206, { id: 'El ID ya existe.' }); statement.insert.run(authorId, ...fields.map(field => product[field])); return reply(200, [product]); }
    const result = statement.update.run(product.name, product.description, product.logo, product.date_release, product.date_revision, authorId, product.id);
    return result.changes ? reply(200, [product]) : reply(404, { message: 'Producto no encontrado.' });
  } catch (error) {
    const status = error.message === 'PAYLOAD_TOO_LARGE' ? 413 : error.message === 'UNSUPPORTED_MEDIA_TYPE' ? 415 : 400;
    return reply(status, { message: status === 413 ? 'Solicitud demasiado grande.' : status === 415 ? 'Content-Type debe ser application/json.' : 'Solicitud inválida.' });
  }
});
server.on('close', () => db.close());
server.listen(PORT, '127.0.0.1', () => console.log(`API de demostración segura con SQLite en http://127.0.0.1:${PORT}`));
