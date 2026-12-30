import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, Client } from './helpers.js';

const inputs = {
  budget: 90000,
  items: [
    { name: 'سرير', price: 18000, tier: 1 },
    { name: 'دولاب', price: 22000, tier: 1 },
    { name: 'بوتاجاز', price: 12000, tier: 1 },
    { name: 'تلاجة', price: 25000, tier: 1 },
    { name: 'غسالة', price: 15000, tier: 2 },
    { name: 'سجاد', price: 6000, tier: 2 },
  ],
};

test('الصفحة الرئيسية بتفتح وفيها المثال', async (t) => {
  const server = await startServer();
  t.after(() => server.close());
  const client = new Client(server.base);
  const page = await client.request('/');
  assert.equal(page.status, 200);
  assert.ok(page.text.includes('قايمة'));
  assert.ok(page.text.includes('بند داخل'));
});

test('التوزيع من غير تسجيل دخول شغال', async (t) => {
  const server = await startServer();
  t.after(() => server.close());
  const client = new Client(server.base);
  await client.request('/');
  const res = await client.request('/api/plan', { method: 'POST', headers: { 'x-csrf': client.csrf }, body: { inputs } });
  assert.equal(res.status, 200);
  const data = JSON.parse(res.text);
  assert.equal(data.ok, true);
  assert.equal(data.result.mine.totalCount, 6);
  assert.ok(data.result.mine.includedCount >= 1);
});

test('الكتابة من غير توكن CSRF بترفض', async (t) => {
  const server = await startServer();
  t.after(() => server.close());
  const client = new Client(server.base);
  await client.request('/');
  assert.equal((await client.request('/api/plan', { method: 'POST', body: { inputs } })).status, 403);
});

test('الحفظ والتعديل والحذف بحساب', async (t) => {
  const server = await startServer();
  t.after(() => server.close());
  const client = new Client(server.base);
  await client.signup();
  const saved = await client.request('/api/plans', { method: 'POST', headers: { 'x-csrf': client.csrf }, body: { name: 'تجهيز الشقة', inputs } });
  assert.equal(saved.status, 201);
  const { planId, url } = JSON.parse(saved.text);
  const page = await client.request(url);
  assert.equal(page.status, 200);
  assert.ok(page.text.includes('تجهيز الشقة'));
  const updated = await client.request(`/api/plans/${planId}/update`, { method: 'POST', headers: { 'x-csrf': client.csrf }, body: { name: 'تجهيز الشقة — محدث', inputs: { ...inputs, budget: 120000 } } });
  assert.equal(updated.status, 200);
  assert.equal((await client.request(`/app/p/${planId}/delete`, { method: 'POST', form: true, body: { _csrf: client.csrf } })).status, 302);
  const count = await server.db.execute({ sql: 'SELECT COUNT(*) AS n FROM plans' });
  assert.equal(Number(count.rows[0].n), 0);
});

test('البند من غير اسم بيتشال مش بيرفض الحفظ', async (t) => {
  const server = await startServer();
  t.after(() => server.close());
  const client = new Client(server.base);
  await client.signup();
  const payload = { name: 'ببند فاضي', inputs: { ...inputs, items: [...inputs.items, { name: '   ', price: 5000, tier: 2 }] } };
  const saved = await client.request('/api/plans', { method: 'POST', headers: { 'x-csrf': client.csrf }, body: payload });
  assert.equal(saved.status, 201);
  const { planId } = JSON.parse(saved.text);
  const row = await server.db.execute({ sql: 'SELECT inputs FROM plans WHERE id = ?', args: [planId] });
  assert.equal(JSON.parse(row.rows[0].inputs).items.length, inputs.items.length);
});

test('مستخدم تاني مش بيشوف خطة غيره', async (t) => {
  const server = await startServer();
  t.after(() => server.close());
  const owner = new Client(server.base);
  await owner.signup('منى', 'mona@example.com', 'qayma-demo-2026');
  const saved = await owner.request('/api/plans', { method: 'POST', headers: { 'x-csrf': owner.csrf }, body: { name: 'خاصة', inputs } });
  const { planId } = JSON.parse(saved.text);
  const other = new Client(server.base);
  await other.signup('أحمد', 'ahmed@example.com', 'qayma-demo-2026');
  assert.equal((await other.request(`/app/p/${planId}`)).status, 404);
  assert.equal((await other.request(`/api/plans/${planId}/update`, { method: 'POST', headers: { 'x-csrf': other.csrf }, body: { name: 'محاولة', inputs } })).status, 404);
});

test('لينك المشاركة بيقرأ من غير حساب وبيموت مع الحذف', async (t) => {
  const server = await startServer();
  t.after(() => server.close());
  const client = new Client(server.base);
  await client.signup();
  const saved = await client.request('/api/plans', { method: 'POST', headers: { 'x-csrf': client.csrf }, body: { name: 'مشتركة', inputs } });
  const { planId } = JSON.parse(saved.text);
  const shared = await client.request(`/api/plans/${planId}/share`, { method: 'POST', headers: { 'x-csrf': client.csrf } });
  const { url } = JSON.parse(shared.text);
  const guest = new Client(server.base);
  const page = await guest.request(url);
  assert.equal(page.status, 200);
  assert.ok(page.text.includes('خطة مشتركة'));
  assert.equal((await guest.request('/s/not-a-token')).status, 404);
  await client.request(`/app/p/${planId}/delete`, { method: 'POST', form: true, body: { _csrf: client.csrf } });
  assert.equal((await guest.request(url)).status, 404);
});

test('الصفحات المحمية بتحول للدخول', async (t) => {
  const server = await startServer();
  t.after(() => server.close());
  const client = new Client(server.base);
  assert.equal((await client.request('/app')).status, 302);
  assert.equal((await client.request('/new')).status, 302);
});

test('الدخول بكلمة مرور غلط بيترفض', async (t) => {
  const server = await startServer();
  t.after(() => server.close());
  const client = new Client(server.base);
  await client.signup('منى', 'mona@example.com', 'qayma-demo-2026');
  const other = new Client(server.base);
  await other.request('/login');
  assert.equal((await other.request('/login', { method: 'POST', form: true, body: { _csrf: other.csrf, email: 'mona@example.com', password: 'wrong' } })).status, 400);
  assert.equal((await other.request('/login', { method: 'POST', form: true, body: { _csrf: other.csrf, email: 'mona@example.com', password: 'qayma-demo-2026' } })).status, 302);
});

test('كل فورم في الصفحة شايل توكن CSRF صح والخروج بيشتغل', async (t) => {
  const server = await startServer();
  t.after(() => server.close());
  const client = new Client(server.base);
  await client.signup();
  const page = await client.request('/new');
  const fields = [...page.text.matchAll(/name="_csrf" value="([^"]*)"/g)].map((match) => match[1]);
  assert.ok(fields.length >= 2);
  assert.ok(fields.every((value) => value === client.csrf));
  assert.equal((await client.request('/logout', { method: 'POST', form: true, body: { _csrf: client.csrf } })).status, 302);
  assert.equal((await client.request('/app')).status, 302);
});

test('الحفظ من غير اسم بيترفض', async (t) => {
  const server = await startServer();
  t.after(() => server.close());
  const client = new Client(server.base);
  await client.signup();
  const res = await client.request('/api/plans', { method: 'POST', headers: { 'x-csrf': client.csrf }, body: { name: '', inputs } });
  assert.equal(res.status, 400);
  assert.ok(JSON.parse(res.text).errors.length > 0);
});
