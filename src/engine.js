/**
 * محرك «قايمة»: بيوزّع ميزانية على قايمة بنود بترتيب المستخدم،
 * وبعدين يقارن التوزيع ده بتوزيع «الأرخص الأول» عشان يبان الفرق.
 * كل الفلوس بالقروش (أعداد صحيحة).
 */

export const DEFAULTS = {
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

export const TIERS = [
  { id: 1, label: 'ضروري' },
  { id: 2, label: 'مهم' },
  { id: 3, label: 'تحسين' },
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const num = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const toPiasters = (egp) => Math.round(egp * 100);

export function normalizeItem(raw = {}, index = 0) {
  return {
    name: (String(raw.name ?? '').trim() || `بند ${index + 1}`).slice(0, 60),
    price: clamp(num(raw.price, 0), 0, 100_000_000),
    tier: clamp(Math.round(num(raw.tier, 1)), 1, 3),
  };
}

export function normalizeInputs(raw = {}) {
  const items = Array.isArray(raw.items) ? raw.items.slice(0, 40) : [];
  return {
    budget: clamp(num(raw.budget, DEFAULTS.budget), 0, 1_000_000_000),
    items: (items.length ? items : DEFAULTS.items).map((item, index) => normalizeItem(item, index)),
  };
}

/** ترتيب التوزيع: بترتيب المستخدم (الضروري الأول وبعده ترتيبه هو) أو الأرخص الأول. */
function orderItems(items, strategy) {
  const indexed = items.map((item, index) => ({ item, index }));
  if (strategy === 'cheapest') {
    indexed.sort((a, b) => a.item.price - b.item.price || a.index - b.index);
  } else {
    indexed.sort((a, b) => a.item.tier - b.item.tier || a.index - b.index);
  }
  return indexed;
}

/** التوزيع نفسه: بند بند بالترتيب، والبند اللي مايجيش في المتبقي بيخرج. */
export function allocate(items, budgetEgp, strategy = 'order') {
  const budget = toPiasters(budgetEgp);
  const ordered = orderItems(items, strategy);
  let remaining = budget;
  let cumulative = 0;
  const rows = ordered.map(({ item }) => {
    const price = toPiasters(item.price);
    cumulative += price;
    const included = price <= remaining;
    if (included) remaining -= price;
    return {
      name: item.name,
      tier: item.tier,
      price: item.price,
      included,
      needExtra: included ? 0 : Math.max(0, (cumulative - budget) / 100),
      position: cumulative / 100,
    };
  });
  const included = rows.filter((row) => row.included);
  const spent = included.reduce((sum, row) => sum + toPiasters(row.price), 0);
  return {
    strategy,
    rows,
    included,
    excluded: rows.filter((row) => !row.included),
    spent: spent / 100,
    remaining: (budget - spent) / 100,
    total: rows.reduce((sum, row) => sum + toPiasters(row.price), 0) / 100,
    includedCount: included.length,
    totalCount: rows.length,
  };
}

/** تغطية كل مستوى: كام بند داخل من كام، وكام فلوس محتاج المستوى ده. */
function tierSummary(items, rows) {
  return TIERS.map((tier) => {
    const all = items.filter((item) => item.tier === tier.id);
    const inside = rows.filter((row) => row.included && row.tier === tier.id);
    return {
      id: tier.id,
      label: tier.label,
      total: all.length,
      included: inside.length,
      cost: all.reduce((sum, item) => sum + item.price, 0),
      spent: inside.reduce((sum, row) => sum + row.price, 0),
    };
  }).filter((tier) => tier.total > 0);
}

export function plan(rawInputs) {
  const inputs = normalizeInputs(rawInputs);
  const mine = allocate(inputs.items, inputs.budget, 'order');
  const cheapest = allocate(inputs.items, inputs.budget, 'cheapest');
  const firstOut = mine.excluded[0] ?? null;
  const essentials = tierSummary(inputs.items, mine.rows);
  const essentialTier = essentials.find((tier) => tier.id === 1);
  const essentialsMissing = essentialTier ? essentialTier.total - essentialTier.included : 0;
  const cheapestEssentialsMissing = (() => {
    const tier = tierSummary(inputs.items, cheapest.rows).find((row) => row.id === 1);
    return tier ? tier.total - tier.included : 0;
  })();
  return {
    inputs,
    mine,
    cheapest,
    tiers: essentials,
    firstOut,
    essentialsMissing,
    comparison: {
      moreItems: cheapest.includedCount - mine.includedCount,
      cheaperSpent: mine.spent - cheapest.spent,
      cheapestEssentialsMissing,
      differs: cheapest.included.map((row) => row.name).sort().join('|') !== mine.included.map((row) => row.name).sort().join('|'),
    },
  };
}
