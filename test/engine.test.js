import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, allocate, normalizeInputs, DEFAULTS } from '../src/engine.js';

const items = [
  { name: 'أ', price: 100, tier: 1 },
  { name: 'ب', price: 50, tier: 2 },
  { name: 'ج', price: 30, tier: 2 },
];

test('التوزيع بيمشي بترتيب المستخدم ويقف عند الميزانية', () => {
  const result = allocate(items, 160, 'order');
  assert.deepEqual(result.included.map((row) => row.name), ['أ', 'ب']);
  assert.equal(result.spent, 150);
  assert.equal(result.remaining, 10);
});

test('الضروري بياخد أولوية قبل الترتيب', () => {
  const shuffled = [{ name: 'x', price: 80, tier: 3 }, { name: 'y', price: 80, tier: 1 }];
  const result = allocate(shuffled, 100, 'order');
  assert.deepEqual(result.included.map((row) => row.name), ['y']);
});

test('الأرخص الأول بيجيب بنود أكتر بس ممكن يسيب ضروري', () => {
  const result = plan({ budget: 80, items: [
    { name: 'سرير', price: 60, tier: 1 },
    { name: 'سجاد', price: 20, tier: 2 },
    { name: 'كنب', price: 25, tier: 2 },
    { name: 'لمبة', price: 5, tier: 3 },
  ] });
  assert.equal(result.mine.includedCount, 2);
  assert.equal(result.cheapest.includedCount, 3);
  assert.equal(result.comparison.cheapestEssentialsMissing, 1);
  assert.ok(result.comparison.cheapestEssentialsMissing >= 0);
});

test('الفرق المطلوب للبند الجاي بيتحسب صح', () => {
  const result = allocate(items, 120, 'order');
  const out = result.excluded[0];
  assert.equal(out.name, 'ب');
  assert.equal(out.needExtra, 30);
});

test('كل بند داخل لما الميزانية تكفي', () => {
  const result = plan({ budget: 1000, items });
  assert.equal(result.mine.includedCount, 3);
  assert.equal(result.firstOut, null);
  assert.equal(result.essentialsMissing, 0);
});

test('ميزانية صفر: مفيش بند داخل والباقي كله محتاج زيادة', () => {
  const result = plan({ budget: 0, items });
  assert.equal(result.mine.includedCount, 0);
  assert.equal(result.firstOut.needExtra, 100);
  assert.equal(result.essentialsMissing, 1);
});

test('ملخص المستويات بيجمع التكلفة والداخل', () => {
  const result = plan({ budget: 130, items });
  const tier1 = result.tiers.find((tier) => tier.id === 1);
  const tier2 = result.tiers.find((tier) => tier.id === 2);
  assert.equal(tier1.total, 1);
  assert.equal(tier1.included, 1);
  assert.equal(tier2.total, 2);
  assert.equal(tier2.included, 1);
  assert.equal(tier2.cost, 80);
});

test('البند المجاني بيدخل من غير ما ياكل ميزانية', () => {
  const result = plan({ budget: 0, items: [{ name: 'هدية', price: 0, tier: 1 }] });
  assert.equal(result.mine.includedCount, 1);
  assert.equal(result.mine.spent, 0);
});

test('المدخلات الغلط بتتظبط', () => {
  const inputs = normalizeInputs({ budget: -5, items: [{ name: '', price: 'x', tier: 9 }, { name: 'ب', price: 10, tier: 0 }] });
  assert.equal(inputs.budget, 0);
  assert.equal(inputs.items[0].price, 0);
  assert.equal(inputs.items[0].tier, 3);
  assert.equal(inputs.items[1].tier, 1);
  assert.ok(inputs.items[0].name.length > 0);
});

test('قايمة فاضية بترجع للأمثلة الافتراضية', () => {
  assert.equal(plan({ items: [] }).mine.totalCount, DEFAULTS.items.length);
});

test('المقارنة بين التوزيعين بتظهر الفرق في المجموع', () => {
  const result = plan({});
  assert.equal(typeof result.comparison.differs, 'boolean');
  assert.ok(result.comparison.moreItems >= 0);
  assert.equal(result.essentialsMissing, 0);
});
