const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (value) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(Number(value) || 0));
const money = (value) => `${num(value)} ج.م`;

const navLink = (href, label, active) => `<a class="nav-link${active ? ' is-active' : ''}" href="${href}">${label}</a>`;
const csrfField = (csrf) => `<input type="hidden" name="_csrf" value="${esc(csrf)}">`;
const TIER_LABEL = { 1: 'ضروري', 2: 'مهم', 3: 'تحسين' };

function layout({ title, description, body, user = null, csrf = '', active = '', page = '', scripts = true }) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#1d2230">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%231d2230'/%3E%3Cpath d='M10 9h12M10 16h12M10 23h7' stroke='%23e0b64f' stroke-width='2.4' stroke-linecap='round'/%3E%3C/svg%3E">
<link rel="stylesheet" href="/styles.css">
</head>
<body data-page="${esc(page)}">
<header class="site-header">
  <div class="wrap header-inner">
    <a class="brand" href="/"><span class="brand-mark">قايمة</span><span class="brand-note">ميزانيتك بترتيبك</span></a>
    <nav class="nav">
      ${user
        ? `${navLink('/app', 'خططي', 'app')}
      <a class="nav-link" href="/new">خطة جديدة</a>
      <form method="post" action="/logout">${csrfField(csrf)}<button class="link-button" type="submit">خروج</button></form>`
        : `${navLink('/login', 'دخول', 'login')}
      <a class="btn btn-small" href="/signup">جرّب</a>`}
    </nav>
  </div>
</header>
<main>
${body}
</main>
<footer class="site-footer">
  <div class="wrap footer-inner">
    <p class="small muted">قايمة أداة تخطيط بأرقامك، مش نصيحة شراء ولا ضمان أسعار. <a href="/privacy">الخصوصية</a></p>
  </div>
</footer>
${scripts ? '<script src="/app.js" defer></script>' : ''}
</body>
</html>`;
}

function tiersTable(result) {
  const rows = result.tiers.map((tier) => `<tr>
    <td>${esc(tier.label)}</td>
    <td class="num">${tier.included}/${tier.total}</td>
    <td class="num">${money(tier.cost)}</td>
    <td class="num">${money(tier.spent)}</td>
    <td class="num">${money(tier.cost - tier.spent)}</td>
  </tr>`).join('');
  return `<div class="scroll-x"><table class="tiers-table">
    <thead><tr><th>المستوى</th><th>داخل</th><th>تكلفة المستوى</th><th>اتدفع منه</th><th>فاضل منه</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

function itemsLists(result) {
  const inside = result.mine.included.map((row) => `<li><span>${esc(row.name)}</span><strong class="num">${money(row.price)}</strong></li>`).join('');
  const outside = result.mine.excluded.map((row) => `<li><span>${esc(row.name)}</span><span class="need">محتاج <strong class="num">${money(row.needExtra)}</strong> زيادة</span></li>`).join('');
  return `<div class="lists">
    <section class="card card-pad">
      <h2>داخل الميزانية <span class="count">${result.mine.includedCount}</span></h2>
      <ul class="items inside">${inside || '<li class="muted">مفيش بند داخل.</li>'}</ul>
      <p class="small muted">المجموع ${money(result.mine.spent)} · فاضل ${money(result.mine.remaining)}</p>
    </section>
    <section class="card card-pad">
      <h2>برّه الميزانية <span class="count">${result.mine.excluded.length}</span></h2>
      <ul class="items outside">${outside || '<li class="muted">كل حاجة داخلة.</li>'}</ul>
      <p class="small muted">الرقم جنب كل بند = زيادة الميزانية اللي تخليه يدخل هو وكل اللي قبله في ترتيبك.</p>
    </section>
  </div>`;
}

export function verdictBlock(result) {
  const first = result.firstOut;
  const allEssentials = result.essentialsMissing === 0;
  return `<div class="verdict ${allEssentials ? 'is-ok' : 'is-warn'}">
    <div>
      <span class="small muted">ميزانية ${money(result.inputs.budget)} على ${result.mine.totalCount} بند</span>
      <h2>${result.mine.includedCount} بند داخل · فاضل ${money(result.mine.remaining)}${allEssentials ? ' · وكل الضروري متغطي' : ` · ناقص ${result.essentialsMissing} من الضروري`}</h2>
      <p class="small">${first ? `أول بند واقف على الباب: <strong>${esc(first.name)}</strong> — محتاج <strong class="num">${money(first.needExtra)}</strong> زيادة عشان يدخل.` : 'كل بنود القايمة داخلة في الميزانية.'}</p>
    </div>
    <div class="verdict-numbers">
      <div><span class="small muted">اتدفع</span><strong class="num">${money(result.mine.spent)}</strong></div>
      <div><span class="small muted">فاضل</span><strong class="num">${money(result.mine.remaining)}</strong></div>
    </div>
  </div>`;
}

export function comparisonBlock(result) {
  const { mine, cheapest, comparison } = result;
  const sameCount = cheapest.includedCount === mine.includedCount;
  return `<section class="card card-pad">
    <h2>لو رتّبت بالأرخص</h2>
    <p class="small muted">نفس الميزانية، بس التوزيع بيمشي من أرخص بند للأغلى من غير ما يبص على الترتيب بتاعك.</p>
    <div class="compare-grid">
      <div class="compare-col">
        <h3>ترتيبك</h3>
        <p class="big-num num">${mine.includedCount} <span class="small muted">بند</span></p>
        <p class="small">${money(mine.spent)} · ${mine.remaining ? `فاضل ${money(mine.remaining)}` : 'مفيش فاضل'}</p>
        <p class="small ${result.essentialsMissing ? 'is-bad' : 'is-good'}">${result.essentialsMissing ? `ناقص ${result.essentialsMissing} من الضروري` : 'الضروري كله داخل'}</p>
      </div>
      <div class="compare-col">
        <h3>الأرخص الأول</h3>
        <p class="big-num num">${cheapest.includedCount} <span class="small muted">بند</span></p>
        <p class="small">${money(cheapest.spent)} · ${cheapest.remaining ? `فاضل ${money(cheapest.remaining)}` : 'مفيش فاضل'}</p>
        <p class="small ${comparison.cheapestEssentialsMissing ? 'is-bad' : 'is-good'}">${comparison.cheapestEssentialsMissing ? `ناقص ${comparison.cheapestEssentialsMissing} من الضروري` : 'الضروري كله داخل'}</p>
      </div>
    </div>
    <p class="small">${sameCount
      ? `الاتنين بيدخلوا ${mine.includedCount} بند، بس مش نفس البنود${comparison.differs ? ' — والفرق بيبان في قايمة اللي دخل.' : '.'}`
      : `الأرخص الأول بيدخل ${cheapest.includedCount} بند بدل ${mine.includedCount}${comparison.cheapestEssentialsMissing > result.essentialsMissing ? `، بس بيسيب ${comparison.cheapestEssentialsMissing} من الضروري برّه` : ''}.`}</p>
  </section>`;
}

export function resultBody(result) {
  return `${verdictBlock(result)}
  <section class="card card-pad">
    <h2>المستويات</h2>
    <p class="small muted">الترتيب: كل الضروري الأول، وبعده المهم، وبعده التحسين — وكل مستوى بترتيبك انت جواه.</p>
    ${tiersTable(result)}
  </section>
  ${itemsLists(result)}
  ${comparisonBlock(result)}
  <p class="tiny muted">القاعدة: البند بيدخل لو فلوسه فاضلة في المتبقي وقت دوره. مفيش «تخطي» لبند غالي عشان تدخل اللي بعده — الترتيب بتاعك هو الخطة، والأداة بتوريك نتيجته بدل ما تخمّن.</p>`;
}

export function landingPage({ user, csrf = '', demo }) {
  const first = demo.firstOut;
  const body = `
  <section class="wrap hero">
    <div class="hero-copy">
      <p class="eyebrow">قايمة المشتريات — بالأرقام</p>
      <h1>قايمتك أطول من ميزانيتك.<br>خلّينا نشوف إيه اللي داخل فعلًا.</h1>
      <p class="lede">قايمة بتاخد ميزانيتك وقايمة اللي محتاجه، بترتيبك انت: الضروري الأول، وبعده اللي مهم، وبعده التحسين. وبتقولك بند بند إيه داخل، إيه واقف، وكل بند واقف محتاج كام جنيه زيادة عشان يدخل.</p>
      <div class="cta-row">
        <a class="btn" href="/new">وزّع ميزانيتي</a>
        <a class="btn btn-ghost" href="/login">عندي حساب</a>
      </div>
      <p class="small muted">الأرقام في المثال افتراضية؛ أرقامك انت اللي بتتحسب.</p>
    </div>
    <aside class="card demo-card">
      <div class="demo-head"><span class="chip">مثال</span><span class="small muted">ميزانية ${money(demo.inputs.budget)} · ${demo.mine.totalCount} بند</span></div>
      <p class="demo-verdict">${demo.mine.includedCount} بند داخل · فاضل <strong class="num">${money(demo.mine.remaining)}</strong></p>
      <dl class="demo-rows">
        ${demo.mine.included.slice(0, 4).map((row) => `<div><dt>${esc(row.name)}</dt><dd class="num">${money(row.price)}</dd></div>`).join('')}
        ${first ? `<div class="demo-out"><dt>${esc(first.name)} — برّه</dt><dd class="num">محتاج ${money(first.needExtra)} زيادة</dd></div>` : ''}
      </dl>
      <p class="small muted">${demo.essentialsMissing ? `ناقص ${demo.essentialsMissing} من الضروري.` : 'الضروري كله داخل في الميزانية.'}</p>
    </aside>
  </section>

  <section class="wrap section">
    <h2 class="section-title">ليه القايمة أحسن من نسبة جاهزة</h2>
    <div class="cards">
      <article class="card card-pad">
        <h3>ترتيبك هو الخطة</h3>
        <p>الأدوات بتقولك «٢٠٪ موبيليا و١٥٪ أجهزة». قايمة بتشتغل على بنودك انت، وبالترتيب اللي انت محدده — لأن اللي مهم عندك مش زي غيرك.</p>
      </article>
      <article class="card card-pad">
        <h3>كل بند ليه تمن زيادة</h3>
        <p>مش «الميزانية مش كفاية» وخلاص. كل بند برّه له رقم: محتاج كام جنيه زيادة عشان يدخل، بالترتيب — تعرف تساوم على إيه وتأجل إيه.</p>
      </article>
      <article class="card card-pad">
        <h3>الترتيب بالأرخص مش دايمًا بيحمي الضروري</h3>
        <p>لو مشيت بالأرخص هتجيب بنود أكتر، بس ممكن تسيب التلاجة وتاخد سجاد. قايمة بتعرض التوزيعين جنب بعض وتسيب القرار ليك.</p>
      </article>
    </div>
  </section>

  <section class="wrap section">
    <h2 class="section-title">إزاي بتشتغل</h2>
    <ol class="steps">
      <li><span class="step-no">1</span><div><h3>الميزانية</h3><p>الرقم اللي معاك فعلًا، مش اللي نفسك فيه.</p></div></li>
      <li><span class="step-no">2</span><div><h3>القايمة</h3><p>كل بند بسعره ومستواه: ضروري، مهم، أو تحسين — والترتيب اللي تكتبه هو ترتيب الأولوية.</p></div></li>
      <li><span class="step-no">3</span><div><h3>التوزيع</h3><p>بند بند بالترتيب: داخل لو فلوسه فاضلة، وواقف لو لأ — من غير تخطي.</p></div></li>
      <li><span class="step-no">4</span><div><h3>الفرق</h3><p>كام بند داخل، فاضل كام، أول بند محتاج كام زيادة، وإيه اللي كان هيحصل لو رتّبت بالأرخص.</p></div></li>
    </ol>
  </section>

  <section class="wrap section">
    <article class="card card-pad honesty">
      <h2>اللي الأداة مش بتعمله (بصراحة)</h2>
      <ul>
        <li>مش بتجيب أسعار من السوق؛ الأسعار اللي بتكتبها هي الأساس.</li>
        <li>مفيش حساب للأسعار اللي بتتغير ولا للتقسيط ولا للعروض — سعر البند ثابت زي ما كتبته.</li>
        <li>مفيش «أفضل توزيع» رياضي: الأداة بتحترم ترتيبك ومش بتعيد ترتيب أولوياتك.</li>
        <li>مفيش حساب لمصاريف الشحن والتركيب لكل بند؛ حطها في سعر البند لو عايز.</li>
        <li>مش نصيحة مالية ولا شرائية.</li>
      </ul>
    </article>
  </section>`;
  return layout({ title: 'قايمة — وزّع ميزانيتك على قايمتك', description: 'وزّع ميزانيتك على بنودك بترتيب أولوياتك، واعرف إيه داخل وإيه محتاج كام جنيه زيادة.', body, user, csrf, page: 'landing' });
}

export function authPage({ mode, csrf, errors = [], value = {} }) {
  const isSignup = mode === 'signup';
  const body = `
  <section class="wrap narrow section-tight">
    <h1>${isSignup ? 'حساب جديد' : 'دخول'}</h1>
    <p class="muted">${isSignup ? 'الحساب بيحفظ خططك وبيخليك تشاركها مع اللي معاك.' : 'ادخل عشان تلاقي خططك المحفوظة.'}</p>
    ${errors.length ? `<ul class="errors">${errors.map((error) => `<li>${esc(error)}</li>`).join('')}</ul>` : ''}
    <form class="card card-pad stack" method="post" action="${isSignup ? '/signup' : '/login'}">
      ${csrfField(csrf)}
      ${isSignup ? `<label class="field"><span>الاسم</span><input name="name" maxlength="60" value="${esc(value.name ?? '')}" required></label>` : ''}
      <label class="field"><span>البريد الإلكتروني</span><input type="email" name="email" value="${esc(value.email ?? '')}" required></label>
      <label class="field"><span>كلمة المرور</span><input type="password" name="password" minlength="8" required></label>
      <button class="btn" type="submit">${isSignup ? 'أنشئ الحساب' : 'ادخل'}</button>
    </form>
    <p class="small muted">${isSignup ? 'عندك حساب؟ <a href="/login">ادخل</a>' : 'جديد؟ <a href="/signup">اعمل حساب</a>'}</p>
  </section>`;
  return layout({ title: isSignup ? 'حساب جديد — قايمة' : 'دخول — قايمة', description: 'دخول أو إنشاء حساب على قايمة.', body, page: 'auth', scripts: false });
}

export function dashboardPage({ user, csrf = '', plans }) {
  const body = `
  <section class="wrap section-tight">
    <div class="page-head">
      <div><h1>خططي</h1><p class="muted">كل خطة محفوظة بميزانيتها وقايمتها.</p></div>
      <a class="btn" href="/new">خطة جديدة</a>
    </div>
    ${plans.length ? `<div class="list">${plans.map((row) => `
      <a class="card card-pad list-row" href="/app/p/${row.id}">
        <div>
          <h2>${esc(row.name)}</h2>
          <p class="small muted">${row.included} من ${row.total} بند · ${row.essentialsMissing ? `ناقص ${row.essentialsMissing} ضروري` : 'الضروري كله داخل'}</p>
        </div>
        <div class="list-meta">
          ${row.firstOut ? `<span class="verdict-chip">أول بند واقف: ${esc(row.firstOut)}</span><strong class="num">${money(row.needExtra)}</strong>` : '<span class="verdict-chip">كل حاجة داخلة</span>'}
        </div>
      </a>`).join('')}</div>` : `<div class="card card-pad empty"><p>مفيش خطط لسه.</p><a class="btn" href="/new">ابدأ واحدة</a></div>`}
  </section>`;
  return layout({ title: 'خططي — قايمة', description: 'خطط الميزانية المحفوظة.', body, user, csrf, active: 'app', page: 'dashboard' });
}

export function newPage({ user, csrf = '', defaults }) {
  const row = (item) => `<div class="item-row">
      <label class="field grow"><span>البند</span><input name="item.name" maxlength="60" value="${esc(item.name ?? '')}" placeholder="مثال: غسالة"></label>
      <label class="field"><span>السعر (ج.م)</span><input type="number" name="item.price" min="0" step="50" inputmode="decimal" value="${esc(item.price ?? '')}"></label>
      <label class="field"><span>المستوى</span><select name="item.tier">${[1, 2, 3].map((tier) => `<option value="${tier}"${Number(item.tier) === tier ? ' selected' : ''}>${TIER_LABEL[tier]}</option>`).join('')}</select></label>
      <button class="icon-btn remove-item" type="button" aria-label="شيل البند">×</button>
    </div>`;
  const body = `
  <section class="wrap section-tight">
    <div class="page-head"><div><h1>خطة جديدة</h1><p class="muted">الأرقام بتتحسب وانت بتكتب. مفيش حفظ غير لما تضغط «احفظ الخطة».</p></div></div>
    <div class="calc-layout">
      <form id="plan-form" class="card card-pad stack">
        <input type="hidden" name="_csrf" value="${esc(csrf)}">
        <label class="field"><span>اسم الخطة</span><input name="name" maxlength="80" placeholder="مثال: تجهيز الشقة قبل الصيف"></label>
        <label class="field"><span>الميزانية (ج.م)</span><input type="number" name="budget" min="0" step="500" inputmode="decimal" value="${defaults.budget}"></label>
        <fieldset class="group">
          <legend>القايمة</legend>
          <div id="items">${defaults.items.map(row).join('')}</div>
          <button class="btn btn-small btn-ghost" id="add-item" type="button">أضف بند</button>
        </fieldset>
        <div class="form-foot">
          <ul class="errors" id="plan-errors" hidden></ul>
          <button class="btn" id="save-plan" type="button">احفظ الخطة</button>
          <span class="small muted" id="plan-status"></span>
        </div>
      </form>
      <div class="calc-results" id="plan-results"><p class="muted">بنحسب…</p></div>
    </div>
    <template id="item-template">${row({ name: '', price: '', tier: 2 })}</template>
  </section>`;
  return layout({ title: 'خطة جديدة — قايمة', description: 'وزّع ميزانيتك على قايمتك.', body, user, csrf, active: 'app', page: 'new' });
}

export function planPage({ user, csrf = '', record, result, shareUrl }) {
  const body = `
  <section class="wrap section-tight">
    <div class="page-head" data-record-id="${record.id}">
      <div>
        <a class="back" href="/app">→ كل الخطط</a>
        <h1>${esc(record.name)}</h1>
        <p class="muted">${result.mine.totalCount} بند · ميزانية ${money(result.inputs.budget)}</p>
      </div>
      <div class="head-actions">
        ${shareUrl ? `<button class="btn btn-small" id="share-plan" type="button" data-url="${esc(shareUrl)}">انسخ لينك المشاركة</button>` : `<button class="btn btn-small" id="share-plan" type="button">اعمل لينك مشاركة</button>`}
        <form method="post" action="/app/p/${record.id}/delete">${csrfField(csrf)}<button class="btn btn-small btn-ghost" type="submit">احذف</button></form>
      </div>
    </div>
    ${resultBody(result)}
  </section>`;
  return layout({ title: `${record.name} — قايمة`, description: 'خطة ميزانية محفوظة.', body, user, csrf, active: 'app', page: 'plan' });
}

export function sharePage({ record, result }) {
  const body = `
  <section class="wrap section-tight">
    <p class="share-banner">دي خطة مشتركة للقراءة فقط. الأرقام اللي فيها كتبها صاحبها.</p>
    <div class="page-head">
      <div>
        <a class="back" href="/">→ قايمة</a>
        <h1>${esc(record.name)}</h1>
        <p class="muted">${result.mine.totalCount} بند · ميزانية ${money(result.inputs.budget)}</p>
      </div>
    </div>
    ${resultBody(result)}
    <p class="small muted">عايز توزّع ميزانيتك انت؟ <a href="/signup">افتح حساب</a>.</p>
  </section>`;
  return layout({ title: `${record.name} — قايمة`, description: 'خطة ميزانية مشتركة.', body, page: 'share' });
}

export function privacyPage({ user, csrf = '' }) {
  const body = `
  <section class="wrap narrow section-tight">
    <h1>الخصوصية</h1>
    <p class="muted">باختصار: بنحفظ اللي محتاجينه عشان الخطط تشتغل، ومفيش تحليلات ولا إعلانات.</p>
    <ul class="plain-list">
      <li>بنحفظ بريدك وكلمة مرورك (مشفرة بـ scrypt)، والاسم لو كتبته.</li>
      <li>بنحفظ الخطط اللي بتضغط «احفظ» عليها: الاسم والميزانية والبنود وأسعارها.</li>
      <li>لينك المشاركة بيقرأ الخطة بس، ومش بيسمح بتعديلها. تقدر تحذفها في أي وقت.</li>
      <li>مفيش أي خدمة خارجية بتتصل من الصفحة، ولا خطوط ولا سكربتات من مواقع تانية.</li>
    </ul>
  </section>`;
  return layout({ title: 'الخصوصية — قايمة', description: 'إيه البيانات اللي بتتجمع.', body, user, csrf, page: 'privacy', scripts: false });
}

export function notFoundPage({ user, csrf = '' }) {
  const body = `
  <section class="wrap narrow section-tight">
    <h1>الصفحة مش موجودة</h1>
    <p class="muted">اللينك غلط أو الخطة اتحذفت.</p>
    <a class="btn" href="/">ارجع للصفحة الرئيسية</a>
  </section>`;
  return layout({ title: 'مش موجودة — قايمة', description: 'الصفحة مش موجودة.', body, user, csrf, page: 'notfound', scripts: false });
}
