import { createClient } from '@libsql/client';
import { randomBytes } from 'node:crypto';
import { migrate } from './migrations.js';

export async function openDb({ url = 'file:./data/qayma.db', authToken } = {}) {
  const client = createClient(authToken ? { url, authToken } : { url });
  await migrate(client);
  return client;
}

const now = () => new Date().toISOString();
const publicId = (prefix) => `${prefix}_${randomBytes(9).toString('hex')}`;

export async function createUser(db, { name, email, passwordHash }) {
  const result = await db.execute({
    sql: 'INSERT INTO users (public_id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
    args: [publicId('u'), name, email, passwordHash, now()],
  });
  return findUserById(db, Number(result.lastInsertRowid));
}
export async function findUserByEmail(db, email) {
  const r = await db.execute({ sql: 'SELECT * FROM users WHERE email = ?', args: [email] });
  return r.rows[0] ?? null;
}
export async function findUserById(db, id) {
  const r = await db.execute({ sql: 'SELECT * FROM users WHERE id = ?', args: [id] });
  return r.rows[0] ?? null;
}
export async function createSession(db, userId, token, ttlDays = 30) {
  const created = new Date();
  const expires = new Date(created.getTime() + ttlDays * 86400000);
  await db.execute({ sql: 'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', args: [token, userId, created.toISOString(), expires.toISOString()] });
}
export async function findSessionUser(db, token) {
  if (!token) return null;
  const r = await db.execute({ sql: 'SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?', args: [token] });
  const row = r.rows[0];
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await db.execute({ sql: 'DELETE FROM sessions WHERE token = ?', args: [token] });
    return null;
  }
  return row;
}
export async function deleteSession(db, token) {
  if (token) await db.execute({ sql: 'DELETE FROM sessions WHERE token = ?', args: [token] });
}

export async function createPlan(db, userId, { name, inputs }) {
  const result = await db.execute({
    sql: 'INSERT INTO plans (user_id, name, inputs, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    args: [userId, name, JSON.stringify(inputs), now(), now()],
  });
  return findPlan(db, Number(result.lastInsertRowid));
}
export async function findPlan(db, id) {
  const r = await db.execute({ sql: 'SELECT * FROM plans WHERE id = ?', args: [id] });
  const row = r.rows[0];
  return row ? { ...row, inputs: JSON.parse(row.inputs) } : null;
}
export async function findPlanForUser(db, id, userId) {
  const r = await db.execute({ sql: 'SELECT * FROM plans WHERE id = ? AND user_id = ?', args: [id, userId] });
  const row = r.rows[0];
  return row ? { ...row, inputs: JSON.parse(row.inputs) } : null;
}
export async function findPlanByToken(db, token) {
  const r = await db.execute({ sql: 'SELECT * FROM plans WHERE share_token = ?', args: [token] });
  const row = r.rows[0];
  return row ? { ...row, inputs: JSON.parse(row.inputs) } : null;
}
export async function listPlans(db, userId) {
  const r = await db.execute({ sql: 'SELECT id, name, inputs, created_at FROM plans WHERE user_id = ? ORDER BY created_at DESC', args: [userId] });
  return r.rows.map((row) => ({ ...row, inputs: JSON.parse(row.inputs) }));
}
export async function updatePlan(db, id, { name, inputs }) {
  await db.execute({ sql: 'UPDATE plans SET name = ?, inputs = ?, updated_at = ? WHERE id = ?', args: [name, JSON.stringify(inputs), now(), id] });
}
export async function deletePlan(db, id) {
  await db.execute({ sql: 'DELETE FROM plans WHERE id = ?', args: [id] });
}
export async function ensureShareToken(db, id) {
  const plan = await findPlan(db, id);
  if (plan?.share_token) return plan.share_token;
  const token = randomBytes(32).toString('hex');
  await db.execute({ sql: 'UPDATE plans SET share_token = ? WHERE id = ?', args: [token, id] });
  return token;
}
