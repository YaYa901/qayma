(() => {
  const fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  const num = (value) => fmt.format(Math.round(Number(value) || 0));
  const money = (value) => `${num(value)} ج.م`;
  const TIERS = { 1: 'ضروري', 2: 'مهم', 3: 'تحسين' };

  const csrf = () => [...document.querySelectorAll('input[name="_csrf"]')].map((input) => input.value).find((value) => value) || '';

  const el = (tag, className = '', text = '') => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== '') node.textContent = text;
    return node;
  };

  const form = document.getElementById('plan-form');
  const results = document.getElementById('plan-results');
  if (!form || !results) return;

  const itemsBox = document.getElementById('items');
  const template = document.getElementById('item-template');

  const rows = () => [...itemsBox.querySelectorAll('.item-row')];

  const readItems = () => rows().map((row) => ({
    name: row.querySelector('[name="item.name"]').value.trim(),
    price: Number(row.querySelector('[name="item.price"]').value),
    tier: Number(row.querySelector('[name="item.tier"]').value),
  })).filter((item) => item.name.length > 0);

  const readInputs = () => ({ budget: Number(form.querySelector('[name="budget"]').value), items: readItems() });

  document.getElementById('add-item').addEventListener('click', () => {
    const node = template.content.firstElementChild.cloneNode(true);
    itemsBox.appendChild(node);
    node.querySelector('[name="item.name"]').focus();
    calculate();
  });

  itemsBox.addEventListener('click', (event) => {
    const button = event.target.closest('.remove-item');
    if (!button) return;
    if (rows().length <= 1) return;
    button.closest('.item-row').remove();
    calculate();
  });

  const table = (head, body) => {
    const node = el('table', 'tiers-table');
    const thead = el('thead');
    const headRow = el('tr');
    head.forEach((cell) => headRow.appendChild(el('th', '', cell)));
    thead.appendChild(headRow);
    node.appendChild(thead);
    const tbody = el('tbody');
    body.forEach((cells) => {
      const tr = el('tr');
      cells.forEach((cell) => tr.appendChild(cell));
      tbody.appendChild(tr);
    });
    node.appendChild(tbody);
    const wrap = el('div', 'scroll-x');
    wrap.appendChild(node);
    return wrap;
  };

  const render = (result) => {
    const fragment = document.createDocumentFragment();
    const first = result.firstOut;
    const allEssentials = result.essentialsMissing === 0;

    const verdict = el('div', `verdict ${allEssentials ? 'is-ok' : 'is-warn'}`);
    const copy = el('div');
    copy.appendChild(el('span', 'small muted', `ميزانية ${money(result.inputs.budget)} على ${result.mine.totalCount} بند`));
    copy.appendChild(el('h2', '', `${result.mine.includedCount} بند داخل · فاضل ${money(result.mine.remaining)}${allEssentials ? ' · وكل الضروري متغطي' : ` · ناقص ${result.essentialsMissing} من الضروري`}`));
    const note = el('p', 'small');
    if (first) {
      note.append('أول بند واقف على الباب: ');
      note.appendChild(el('strong', '', first.name));
      note.append(' — محتاج ');
      note.appendChild(el('strong', 'num', money(first.needExtra)));
      note.append(' زيادة عشان يدخل.');
    } else {
      note.textContent = 'كل بنود القايمة داخلة في الميزانية.';
    }
    copy.appendChild(note);
    const numbers = el('div', 'verdict-numbers');
    [['اتدفع', money(result.mine.spent)], ['فاضل', money(result.mine.remaining)]].forEach(([label, value]) => {
      const box = el('div');
      box.appendChild(el('span', 'small muted', label));
      box.appendChild(el('strong', 'num', value));
      numbers.appendChild(box);
    });
    verdict.append(copy, numbers);
    fragment.appendChild(verdict);

    const tiersCard = el('section', 'card card-pad');
    tiersCard.appendChild(el('h2', '', 'المستويات'));
    tiersCard.appendChild(el('p', 'small muted', 'الترتيب: كل الضروري الأول، وبعده المهم، وبعده التحسين — وكل مستوى بترتيبك انت جواه.'));
    tiersCard.appendChild(table(['المستوى', 'داخل', 'تكلفة المستوى', 'اتدفع منه', 'فاضل منه'], result.tiers.map((tier) => [
      el('td', '', tier.label),
      el('td', 'num', `${tier.included}/${tier.total}`),
      el('td', 'num', money(tier.cost)),
      el('td', 'num', money(tier.spent)),
      el('td', 'num', money(tier.cost - tier.spent)),
    ])));
    fragment.appendChild(tiersCard);

    const lists = el('div', 'lists');
    const insideCard = el('section', 'card card-pad');
    const insideHead = el('h2', '', 'داخل الميزانية ');
    insideHead.appendChild(el('span', 'count', String(result.mine.includedCount)));
    insideCard.appendChild(insideHead);
    const insideList = el('ul', 'items inside');
    result.mine.included.forEach((row) => {
      const li = el('li');
      li.appendChild(el('span', '', row.name));
      li.appendChild(el('strong', 'num', money(row.price)));
      insideList.appendChild(li);
    });
    if (!result.mine.included.length) insideList.appendChild(el('li', 'muted', 'مفيش بند داخل.'));
    insideCard.appendChild(insideList);
    insideCard.appendChild(el('p', 'small muted', `المجموع ${money(result.mine.spent)} · فاضل ${money(result.mine.remaining)}`));
    lists.appendChild(insideCard);

    const outsideCard = el('section', 'card card-pad');
    const outsideHead = el('h2', '', 'برّه الميزانية ');
    outsideHead.appendChild(el('span', 'count', String(result.mine.excluded.length)));
    outsideCard.appendChild(outsideHead);
    const outsideList = el('ul', 'items outside');
    result.mine.excluded.forEach((row) => {
      const li = el('li');
      li.appendChild(el('span', '', row.name));
      const need = el('span', 'need', 'محتاج ');
      need.appendChild(el('strong', 'num', money(row.needExtra)));
      need.append(' زيادة');
      li.appendChild(need);
      outsideList.appendChild(li);
    });
    if (!result.mine.excluded.length) outsideList.appendChild(el('li', 'muted', 'كل حاجة داخلة.'));
    outsideCard.appendChild(outsideList);
    outsideCard.appendChild(el('p', 'small muted', 'الرقم جنب كل بند = زيادة الميزانية اللي تخليه يدخل هو وكل اللي قبله في ترتيبك.'));
    lists.appendChild(outsideCard);
    fragment.appendChild(lists);

    const cmp = el('section', 'card card-pad');
    cmp.appendChild(el('h2', '', 'لو رتّبت بالأرخص'));
    cmp.appendChild(el('p', 'small muted', 'نفس الميزانية، بس التوزيع بيمشي من أرخص بند للأغلى من غير ما يبص على الترتيب بتاعك.'));
    const grid = el('div', 'compare-grid');
    [[`ترتيبك`, result.mine, result.essentialsMissing], [`الأرخص الأول`, result.cheapest, result.comparison.cheapestEssentialsMissing]].forEach(([title, data, missing]) => {
      const col = el('div', 'compare-col');
      col.appendChild(el('h3', '', title));
      const big = el('p', 'big-num num', String(data.includedCount));
      big.appendChild(el('span', 'small muted', ' بند'));
      col.appendChild(big);
      col.appendChild(el('p', 'small', `${money(data.spent)} · ${data.remaining ? `فاضل ${money(data.remaining)}` : 'مفيش فاضل'}`));
      col.appendChild(el('p', `small ${missing ? 'is-bad' : 'is-good'}`, missing ? `ناقص ${missing} من الضروري` : 'الضروري كله داخل'));
      grid.appendChild(col);
    });
    cmp.appendChild(grid);
    const sameCount = result.cheapest.includedCount === result.mine.includedCount;
    cmp.appendChild(el('p', 'small', sameCount
      ? `الاتنين بيدخلوا ${result.mine.includedCount} بند، بس مش نفس البنود.`
      : `الأرخص الأول بيدخل ${result.cheapest.includedCount} بند بدل ${result.mine.includedCount}.`));
    fragment.appendChild(cmp);

    fragment.appendChild(el('p', 'tiny muted', 'القاعدة: البند بيدخل لو فلوسه فاضلة في المتبقي وقت دوره. مفيش تخطي لبند غالي عشان تدخل اللي بعده — الترتيب بتاعك هو الخطة.'));
    results.replaceChildren(fragment);
  };

  let timer = null;
  const calculate = async () => {
    const inputs = readInputs();
    if (!inputs.items.length) {
      results.replaceChildren(el('p', 'muted', 'اكتب بند واحد على الأقل.'));
      return;
    }
    try {
      const response = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-csrf': csrf() },
        body: JSON.stringify({ inputs }),
      });
      if (response.status === 403) {
        if (!sessionStorage.getItem('csrf-retry')) {
          sessionStorage.setItem('csrf-retry', '1');
          window.location.reload();
          return;
        }
        results.replaceChildren(el('p', 'muted', 'الصفحة قديمة. اقفل التاب وافتحها من جديد.'));
        return;
      }
      if (!response.ok) throw new Error('failed');
      const data = await response.json();
      render(data.result);
    } catch (error) {
      results.replaceChildren(el('p', 'muted', 'الحساب مش شغال دلوقتي. جرّب تحدّث الصفحة.'));
    }
  };

  form.addEventListener('input', (event) => {
    if (event.target.closest('.item-row') || event.target.name === 'budget') {
      clearTimeout(timer);
      timer = setTimeout(calculate, 250);
    }
  });
  calculate();

  const saveButton = document.getElementById('save-plan');
  const status = document.getElementById('plan-status');
  const errorsBox = document.getElementById('plan-errors');
  saveButton.addEventListener('click', async () => {
    errorsBox.hidden = true;
    status.textContent = 'بنحفظ…';
    saveButton.disabled = true;
    try {
      const response = await fetch('/api/plans', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-csrf': csrf() },
        body: JSON.stringify({ name: form.querySelector('[name="name"]').value || 'خطة ميزانية', inputs: readInputs() }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 403) {
        if (!sessionStorage.getItem('csrf-retry')) {
          sessionStorage.setItem('csrf-retry', '1');
          window.location.reload();
          return;
        }
      }
      if (!response.ok) {
        errorsBox.replaceChildren(...(data.errors ?? ['حصلت مشكلة.']).map((message) => el('li', '', message)));
        errorsBox.hidden = false;
        status.textContent = '';
        saveButton.disabled = false;
        return;
      }
      window.location.href = data.url;
    } catch (error) {
      status.textContent = 'مفيش اتصال. جرّب تاني.';
      saveButton.disabled = false;
    }
  });

  const shareButton = document.getElementById('share-plan');
  if (shareButton) {
    shareButton.addEventListener('click', async () => {
      const existing = shareButton.dataset.url;
      if (existing) {
        try {
          await navigator.clipboard.writeText(`${window.location.origin}${existing}`);
          shareButton.textContent = 'اتنسخ ✓';
        } catch (error) {
          window.prompt('لينك المشاركة:', `${window.location.origin}${existing}`);
        }
        return;
      }
      const id = document.querySelector('[data-record-id]')?.dataset.recordId;
      if (!id) return;
      shareButton.disabled = true;
      try {
        const response = await fetch(`/api/plans/${id}/share`, { method: 'POST', headers: { 'x-csrf': csrf() } });
        const data = await response.json();
        if (!response.ok) throw new Error('failed');
        shareButton.dataset.url = data.url;
        await navigator.clipboard.writeText(`${window.location.origin}${data.url}`);
        shareButton.textContent = 'اتنسخ ✓';
      } catch (error) {
        shareButton.textContent = 'جرّب تاني';
      } finally {
        shareButton.disabled = false;
      }
    });
  }
})();
