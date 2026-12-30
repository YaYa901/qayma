/**
 * بيانات تجريبية للتطوير والصور بس.
 * بيرفض يشتغل في الإنتاج عشان مفيش حسابات وهمية على نسخة حقيقية.
 */
import { openDb, createUser, createPlan, ensureShareToken } from '../src/db.js';
import { hashPassword } from '../src/auth.js';

if (process.env.NODE_ENV === 'production') {
  console.error('السكربت ده للتطوير بس. مش بيشتغل في الإنتاج.');
  process.exit(1);
}

const url = process.env.DATABASE_URL || 'file:./data/qayma.db';
const db = await openDb({ url });

const email = 'mona@example.com';
const existing = await db.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [email] });
if (existing.rows.length) {
  console.log('الحساب التجريبي موجود بالفعل. مش هعمل حاجة.');
  process.exit(0);
}

const user = await createUser(db, { name: 'منى', email, passwordHash: hashPassword('qayma-demo-2026') });
const inputs = {
  budget: 90000,
  items: [
    { name: 'سرير', price: 18000, tier: 1 },
    { name: 'دولاب', price: 22000, tier: 1 },
    { name: 'بوتاجاز', price: 12000, tier: 1 },
    { name: 'تلاجة', price: 25000, tier: 1 },
    { name: 'غسالة', price: 15000, tier: 2 },
    { name: 'كنب', price: 20000, tier: 2 },
    { name: 'سجاد', price: 6000, tier: 2 },
    { name: 'مكيف', price: 32000, tier: 3 },
  ],
};
const record = await createPlan(db, user.id, { name: 'تجهيز الشقة قبل الصيف', inputs });
const token = await ensureShareToken(db, record.id);
console.log(`تم. الحساب: ${email} / qayma-demo-2026`);
console.log(`الخطة: /app/p/${record.id}`);
console.log(`لينك المشاركة: /s/${token}`);
db.close();
