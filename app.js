(function () {
  'use strict';
  const PAL = {
    violet: ['#7C3AED', '#EDE9FE', '#5B21B6'], rose: ['#E11D48', '#FFE4E6', '#9F1239'], amber: ['#D97706', '#FEF3C7', '#B45309'],
    teal: ['#0D9488', '#CCFBF1', '#115E59'], blue: ['#2563EB', '#DBEAFE', '#1E40AF'], green: ['#16A34A', '#DCFCE7', '#166534'],
  };
  const ORDER = ['violet', 'rose', 'amber', 'teal', 'blue', 'green'];
  const DECK = window.DECK;
  const params = new URLSearchParams(location.search);
  const WANT_HOST = params.has('host');
  const DEMO = params.has('demo');
  const JOIN_URL = location.origin + location.pathname + (DEMO ? '?demo' : '');
  const INTERACTIVE = { statement: 1, question: 1, closing: 1 };

  const app = document.getElementById('app');
  let be, me = {}, state = { index: 0, ended: false }, responses = {}, content = {}, presence = 0, editing = false;
  let mode = 'phone';

  // ---------- helpers ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pv = (name) => { const p = PAL[name] || PAL.violet; return `--m:${p[0]};--t:${p[1]};--d:${p[2]}`; };
  const ico = (n) => `<i data-lucide="${n}" aria-hidden="true"></i>`;
  const key = (slide, path) => (slide.id + '__' + path).replace(/[.#$\[\]\/]/g, '_');
  function tx(slide, path, def, tag = 'span', cls = '') {
    const k = key(slide, path);
    const val = Object.prototype.hasOwnProperty.call(content, k) ? content[k] : def;
    const ed = editing && mode === 'board' ? ' contenteditable="true"' : '';
    return `<${tag} class="ed ${cls}" data-k="${k}" data-def="${esc(def)}"${ed}>${esc(val)}</${tag}>`;
  }
  const byId = (id) => DECK.find((s) => s.id === id);
  const resp = (id) => responses[id] || {};
  const count = (id) => Object.keys(resp(id)).length;
  function qrSvg(url, size) {
    try { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: Math.max(2, Math.floor(size / (q.getModuleCount() + 8))), margin: 4, scalable: true }); }
    catch (e) { return ''; }
  }
  const shortUrl = () => JOIN_URL.replace(/^https?:\/\//, '').replace(/\/$/, '');

  // ---------- slide renderers ----------
  // ctx: {mode:'board'|'flow', summary:bool}
  const R = {};
  R.title = (s, c) => `<section class="sl dark" style="${pv('violet')}">${c && c.mode === 'board' ? `<aside class="tjoin"><div class="qr">${qrSvg(JOIN_URL, 320)}</div><b>סרקו כדי להצטרף</b><span class="url" dir="ltr">${esc(shortUrl())}</span><span class="counter"><span class="cn">${presence}</span> מחוברים</span></aside>` : dots()}
    <div class="hero">${tx(s, 'chip', s.chip, 'div', 'chip amber')}${tx(s, 'title', s.title, 'h1')}${tx(s, 'sub', s.sub, 'p', 'sub')}${tx(s, 'name', s.name, 'p', 'name')}</div></section>`;
  R.end = (s) => `<section class="sl dark" style="${pv('violet')}">${dots()}<div class="hero center-v">${tx(s, 'title', s.title, 'h1')}${s.note ? tx(s, 'note', s.note, 'p', 'endnote') : ''}${tx(s, 'name', s.name, 'p', 'sub')}</div></section>`;
  R.divider = (s) => `<section class="sl dark" style="${pv('violet')}">${dots()}<div class="hero center-v">${tx(s, 'chip', s.chip, 'div', 'chip amber')}${tx(s, 'title', s.title, 'h1')}</div></section>`;
  function dots() { return `<div class="dots" aria-hidden="true"><span class="d1"></span><span class="d2"></span><span class="d3"></span><span class="d4"></span><span class="d5"></span><span class="d6"></span></div>`; }
  R.agenda = (s) => `<section class="sl light">${tx(s, 'title', s.title, 'h2', 'h-big')}<div class="rows${s.items.length > 5 ? ' six' : ''}">${s.items.map((it, i) => `
    <div class="row" style="${pv(ORDER[i])}"><span class="num">${i + 1}</span>${tx(s, 'i' + i, it[1], 'span', 'rtext')}${tx(s, 't' + i, it[0], 'span', 'pill')}</div>`).join('')}</div></section>`;
  R.rows = (s) => `<section class="sl light">${tx(s, 'title', s.title, 'h2', 'h-big')}<div class="rows">${s.items.map((it, i) => `
    <div class="row" style="${pv(ORDER[i])}"><span class="ic">${ico(it[0])}</span><span class="rtext"><b>${tx(s, 'l' + i, it[1])}</b> ${tx(s, 'x' + i, it[2])}</span>${tx(s, 't' + i, it[3], 'span', 'pill')}</div>`).join('')}</div></section>`;
  R.line = (s, c) => `<section class="sl light">${tx(s, 'title', s.title, 'h2', 'h-big')}
    <div class="line-wrap"><div class="cards3">${s.steps.map((st, i) => `<div class="card" style="${pv(ORDER[i])}"><span class="ic">${ico(st[0])}</span>${tx(s, 's' + i, st[1], 'p', 'ctitle')}</div>`).join('')}</div>
    ${c.mode === 'board' ? joinPanel(null, 'teal', 'סרקו כדי להצטרף') : ''}</div>
    ${scaleBar('teal')}${tx(s, 'note', s.note, 'p', 'note')}</section>`;
  function scaleBar(col, val) {
    const tr = [0.25, 0.42, 0.6, 0.8, 1];
    return `<div class="scale" style="${pv(col)}"><div class="bar"></div>${[1, 2, 3, 4, 5].map((n) => `<span class="pt${val === n ? ' me' : ''}" style="opacity:${tr[n - 1]}"></span>`).join('')}
      <span class="lab agree">מסכים/ה לגמרי</span><span class="lab dis">לא מסכים/ה בכלל</span></div>`;
  }
  function joinPanel(slide, col, label) {
    const n = slide ? count(slide.id) : presence;
    return `<aside class="join" style="${pv(col)}"><div class="qr">${qrSvg(JOIN_URL, 240)}</div>
      <div class="join-txt"><b>${esc(label)}</b><span class="url" dir="ltr">${esc(shortUrl())}</span>
      <span class="counter"><span class="cn">${n}</span> ${slide ? 'תגובות התקבלו' : 'מחוברים'}</span></div>
      ${slide ? phoneMock(slide) : ''}</aside>`;
  }
  function phoneMock(slide) {
    let inner = '';
    if (slide.type === 'statement') inner = `<p class="pm-q">${esc(slide.text)}</p><div class="pm-slider"><span></span></div><div class="pm-labs"><span>מסכים/ה</span><span>לא מסכים/ה</span></div><div class="pm-btn">שליחה</div>`;
    else if (slide.type === 'closing') inner = `<p class="pm-q">התובנה שלי מהמפגש</p><div class="pm-input">שם מלא</div><div class="pm-area"></div><div class="pm-btn">שליחה</div>`;
    else inner = `<p class="pm-q">${esc(slide.q)}</p><div class="pm-area">כתבו כאן...</div><div class="pm-btn">שליחה</div>`;
    return `<div class="phone" aria-hidden="true"><div class="notch"></div>${inner}</div>`;
  }
  R.statement = (s, c) => {
    if (c.mode === 'flow') return `<section class="sl light" style="${pv(s.color)}"><div class="chip solid">היגד ${s.n} מתוך ${s.total}</div><div class="st-card">${tx(s, 'text', s.text, 'p')}</div></section>`;
    return `<section class="sl tinted" style="${pv(s.color)}"><div class="st-layout"><div class="st-main"><div class="chip solid">היגד ${s.n} מתוך ${s.total}</div>
      <div class="st-card">${tx(s, 'text', s.text, 'p')}</div>${scaleBar(s.color)}</div>${joinPanel(s, s.color, 'סרקו והזיזו את הסליידר')}</div></section>`;
  };
  R.stats = (r, c) => {
    const s = byId(r.of); const data = resp(s.id); const vals = Object.values(data).map((x) => x.v);
    const counts = [1, 2, 3, 4, 5].map((n) => vals.filter((v) => v === n).length);
    const max = Math.max(1, ...counts); const total = vals.length;
    const mine = c.myUid && data[c.myUid] ? data[c.myUid].v : null;
    const tr = [0.25, 0.42, 0.6, 0.8, 1];
    return `<section class="sl light" style="${pv(s.color)}"><div class="chip solid">היגד ${s.n}: התוצאות</div>${tx(s, 'text', s.text, 'h2', 'h-mid')}
      <div class="hist" role="img" aria-label="${esc(counts.map((n, i) => (i + 1) + ': ' + n).join(', '))}">${[5, 4, 3, 2, 1].map((n) => `
      <div class="hcol${mine === n ? ' mine' : ''}"><span class="hval">${counts[n - 1]}</span><div class="hbar" style="height:${(counts[n - 1] / max) * 100}%;opacity:${tr[n - 1]}"></div><span class="hlab">${n}</span>${mine === n ? '<span class="you">הבחירה שלך</span>' : ''}</div>`).join('')}</div>
      <div class="hfoot"><span>מסכים/ה לגמרי</span><span class="tot">${total} משתתפים</span><span>לא מסכים/ה בכלל</span></div></section>`;
  };
  R.question = (s, c) => {
    const link = s.link ? (c.mode === 'board' || c.summary ? `<a class="qlink" href="${esc(s.link[1])}" target="_blank" rel="noopener">${ico('play')} ${esc(s.link[0])}</a>` : `<p class="qlink">${ico('play')} ${esc(s.link[0])} (מוקרן על הלוח)</p>`) : '';
    if (c.mode === 'flow') return `<section class="sl solidbg" style="${pv(s.color)}"><div class="chip white">שאלה לדיון</div>${tx(s, 'q', s.q, 'h2', 'qtext')}${s.sub ? tx(s, 'sub', s.sub, 'p', 'qsub') : ''}${link}</section>`;
    return `<section class="sl solidbg" style="${pv(s.color)}"><span class="qmark" aria-hidden="true">?</span><div class="q-layout"><div class="q-main">
      <div class="chip white">שאלה לדיון</div>${tx(s, 'q', s.q, 'h2', 'qtext')}${s.sub ? tx(s, 'sub', s.sub, 'p', 'qsub') : ''}${link}</div>
      ${joinPanel(s, s.color, 'סרקו וכתבו תגובה')}</div></section>`;
  };
  R.closing = (s, c) => `<section class="sl light">${tx(s, 'title', s.title, 'h2', 'h-big')}<div class="${c.mode === 'board' ? 'cl-layout' : ''}"><div class="cards3 tall">${s.steps.map((st, i) => `
    <div class="card center" style="${pv(['rose', 'teal', 'violet'][i])}"><span class="numdot">${i + 1}</span><span class="ic big">${ico(st[0])}</span>${tx(s, 's' + i, st[1], 'p', 'ctitle')}</div>`).join('')}</div>
    ${c.mode === 'board' ? joinPanel(s, 'rose', 'סרקו וכתבו תובנה') : ''}</div></section>`;
  R.wall = (r, c) => {
    const s = byId(r.of); const data = resp(s.id);
    const items = Object.entries(data).filter(([, x]) => typeof x.v === 'string' && x.v.trim()).sort((a, b) => (a[1].t || 0) - (b[1].t || 0));
    const title = s.type === 'closing' ? (r.title || 'התובנות שלנו') : s.q;
    const n = items.length; const size = n <= 6 ? 'xl' : n <= 12 ? 'l' : n <= 20 ? 'm' : n <= 32 ? 's' : 'xs';
    return `<section class="sl light wallsl" style="${pv(s.color)}"><div class="wall-head"><div class="chip solid">${n} תגובות</div><h2 class="h-mid">${esc(title)}</h2></div>
      <div class="wall ${size}">${n ? items.map(([uid, x], i) => `<div class="note${c.myUid === uid ? ' mine' : ''}" style="${pv(ORDER[i % 6])};--r:${((i * 37) % 7) - 3}deg">${c.myUid === uid ? '<span class="you">שלך</span>' : ''}${esc(x.v)}</div>`).join('') : '<p class="empty">עדיין אין תגובות</p>'}</div></section>`;
  };
  R.insight = (s) => `<section class="sl light">${head(s, ORDER[s.col0 || 0], true)}<div class="grid4">${s.cards.map((cd, i) => `
    <div class="card" style="${pv(ORDER[((s.col0 || 0) + i + 1) % 6])}"><span class="ic">${ico(cd[0])}</span><div>${tx(s, 'h' + i, cd[1], 'p', 'ctitle')}${tx(s, 'b' + i, cd[2], 'p', 'cbody')}</div></div>`).join('')}</div>
    ${s.source ? tx(s, 'source', s.source, 'p', 'source') : ''}</section>`;
  function head(s, col, missing) {
    return `<div class="head" style="${pv(col)}">${tx(s, 'label', s.label, 'span', 'chip soft')}${missing ? '<span class="missing">ומה חסר כאן?</span>' : ''}</div>${tx(s, 'title', s.title, 'h2', 'h-big')}`;
  }
  R.news = (s, c) => {
    const col = s.good ? 'green' : 'rose'; const live = c.mode === 'board' || c.summary;
    return `<section class="sl light" style="${pv(col)}"><div class="head" style="${pv(col)}"><span class="chip soft">מהחדשות</span></div>${tx(s, 'title', s.title, 'h2', 'h-big')}
    <div class="news">${s.items.map((it, i) => {
      const inner = `<span class="ic">${ico('play')}</span><span class="ntext"><span class="src">${esc(it[0])}</span>${tx(s, 'n' + i, it[1], 'span', 'ntitle')}</span>`;
      return live && !editing ? `<a class="nitem" href="${esc(it[2])}" target="_blank" rel="noopener">${inner}</a>` : `<div class="nitem">${inner}</div>`;
    }).join('')}</div>${live ? '' : '<p class="note">הכתבות מוקרנות על הלוח המרכזי</p>'}</section>`;
  };
  R.course = (s) => `<section class="sl light">${head(s, 'blue')}<div class="cards4">${s.items.map((it, i) => `
    <div class="card center" style="${pv(ORDER[i])}"><span class="numdot">${i + 1}</span><span class="ic big">${ico(it[0])}</span>${tx(s, 'i' + i, it[1], 'p', 'ctitle')}</div>`).join('')}</div>
    <div class="banner" style="${pv('amber')}"><span class="ic">${ico('wand-sparkles')}</span><p><b>${tx(s, 'bh', s.bannerHead)}</b> ${tx(s, 'b', s.banner)}</p></div></section>`;
  R.compare = (s) => `<section class="sl light${s.tease ? ' teased' : ''}">${head(s, 'teal', true)}<div class="cmp">
    <div class="card col" style="${pv('teal')}"><div class="chead"><span class="ic">${ico('mic')}</span><b>היום</b></div><ul>${s.now.map((t, i) => tx(s, 'n' + i, t, 'li')).join('')}</ul></div>
    <div class="card col gray"><div class="chead"><span class="ic">${ico('keyboard')}</span><b>פעם</b></div><ul>${s.then.map((t, i) => tx(s, 't' + i, t, 'li')).join('')}</ul></div></div>
    ${s.tease ? `<div class="banner" style="${pv('amber')}"><span class="ic">${ico('sparkles')}</span>${tx(s, 'tease', s.tease, 'p')}</div>` : ''}</section>`;
  R.demo = (s) => `<section class="sl light">${head(s, 'rose')}<div class="cmp">
    <div class="card col" style="${pv('teal')}"><div class="chead"><span class="ic">${ico('mic')}</span><b>היום: מדברים</b></div>${tx(s, 'now', s.now, 'p', 'quote')}</div>
    <div class="card col gray"><div class="chead"><span class="ic">${ico('keyboard')}</span><b>פעם: מקלידים</b></div>${tx(s, 'then', s.then, 'p', 'mono')}</div></div>
    <div class="banner solid" style="${pv('amber')}">${tx(s, 'bottom', s.bottom, 'p')}</div></section>`;
  R.ministry = (s) => `<section class="sl light">${head(s, 'blue')}<div class="cards3">${s.cards.map((cd, i) => `
    <div class="card" style="${pv(cd[3])}"><span class="ic">${ico(cd[0])}</span>${tx(s, 'h' + i, cd[1], 'p', 'ctitle')}${tx(s, 'b' + i, cd[2], 'p', 'cbody')}</div>`).join('')}</div>${tx(s, 'source', s.source, 'p', 'source')}</section>`;

  function renderSlide(s, ctx) { return (R[s.type] || (() => '<section class="sl light"></section>'))(s, ctx); }

  // ---------- presenter (board) ----------
  function fitStage() {
    const st = document.querySelector('.stage'); if (!st) return;
    const bar = document.querySelector('.ctrl');
    const room = bar && window.matchMedia('(max-width: 1000px), (pointer: coarse)').matches ? bar.offsetHeight : 0;
    const k = Math.min(window.innerWidth / 1600, (window.innerHeight - room) / 900);
    st.style.top = `calc(50% - ${room / 2}px)`;
    st.style.transform = `translate(-50%,-50%) scale(${k})`;
  }
  // Is the person typing in a field right now? (phone keyboards resize the window)
  const typing = () => { const a = document.activeElement; return !!(a && /input|textarea/i.test(a.tagName) && a.type !== 'range' && app.contains(a)); };
  let lastWide = null;
  const isWide = () => window.innerWidth >= 1000 && window.innerHeight >= 560;
  window.addEventListener('resize', () => {
    fitStage();
    if (mode !== 'phone') return;
    // Opening the on-screen keyboard fires resize: never rebuild the form under the person's fingers
    if (typing()) return;
    const w = isWide();
    if (w !== lastWide) { lastWide = w; lastPhoneKey = ''; renderPhone(); }
  });
  function renderBoard() {
    const i = Math.max(0, Math.min(DECK.length - 1, state.index || 0));
    const s = DECK[i];
    app.className = 'board' + (editing ? ' editing' : '');
    app.innerHTML = `<div class="stage">${renderSlide(s, { mode: 'board' })}</div>
      <nav class="ctrl" aria-label="שליטה במצגת">
        <button data-a="prev" aria-label="השקף הקודם">${ico('chevron-right')}</button>
        <span class="pos">${i + 1} / ${DECK.length}</span>
        <button data-a="next" aria-label="השקף הבא">${ico('chevron-left')}</button>
        <span class="sep"></span>
        <span class="pres">${ico('users')} ${presence}</span>
        ${INTERACTIVE[s.type] ? `<span class="pres">${ico('inbox')} ${count(s.id)}</span>` : ''}
        <span class="sep"></span>
        <button data-a="edit" class="${editing ? 'on' : ''}">${ico('pencil')} ${editing ? 'סיום עריכה' : 'עריכת טקסטים'}</button>
        <button data-a="full">${ico('maximize')} מסך מלא</button>
        <button data-a="end" class="${state.ended ? 'on' : ''}">${ico('flag')} ${state.ended ? 'המפגש הסתיים: סיכום פתוח' : 'סיום המפגש'}</button>
        <button data-a="csv">${ico('download')} נוכחות</button>
        <button data-a="reset" class="danger">${ico('rotate-ccw')} איפוס</button>
        <button data-a="logout">${ico('log-out')} יציאה</button>
      </nav>`;
    fitStage(); icons();
  }
  const openFor = (n) => (INTERACTIVE[DECK[n].type] ? DECK[n].id : null);
  function go(d) { const n = Math.max(0, Math.min(DECK.length - 1, (state.index || 0) + d)); if (n !== state.index) be.setState({ index: n, open: openFor(n) }); }
  function bindBoard() {
    document.addEventListener('keydown', (e) => {
      if (mode !== 'board' || e.target.isContentEditable || /input|textarea/i.test(e.target.tagName)) return;
      if (['ArrowLeft', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); go(1); }
      if (['ArrowRight', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); go(-1); }
      if (e.key === 'f' || e.key === 'F') toggleFull();
    });
    app.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'next') go(1);
      if (a === 'prev') go(-1);
      if (a === 'full') toggleFull();
      if (a === 'edit') { editing = !editing; renderBoard(); }
      if (a === 'end') { if (state.ended || confirm('לסיים את המפגש ולפתוח למורים את עמוד הסיכום?')) be.setState({ ended: !state.ended, open: state.ended ? openFor(state.index || 0) : null }); }
      if (a === 'csv') downloadCsv();
      if (a === 'logout') { if (confirm('לצאת ממסך המנחה?')) { await be.signOut(); location.href = location.pathname; } }
      if (a === 'reset') { if (confirm('איפוס ימחק את כל התגובות ואת רשימת הנוכחות. להמשיך?') && confirm('בטוח? אי אפשר לבטל את הפעולה.')) be.reset(); }
    });
    app.addEventListener('focusout', (e) => {
      const el = e.target; if (!el.classList || !el.classList.contains('ed') || !editing) return;
      const v = el.textContent.trim(); const k = el.dataset.k;
      const cur = Object.prototype.hasOwnProperty.call(content, k) ? content[k] : el.dataset.def;
      if (v !== cur) be.setContent(k, v === el.dataset.def ? null : v);
    });
  }
  function toggleFull() { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); }
  async function downloadCsv() {
    const att = await be.getAttendance(); const ins = resp('closing');
    const rows = [['שם', 'תובנה', 'שעה']].concat(Object.entries(att).map(([uid, a]) => [a.name, (ins[uid] && ins[uid].v) || '', a.t ? new Date(a.t).toLocaleTimeString('he-IL') : '']));
    const csv = '﻿' + rows.map((r) => r.map((c) => { let v = String(c); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'נוכחות ' + new Date().toLocaleDateString('he-IL').replace(/\./g, '-') + '.csv'; a.click();
  }

  // ---------- participant (phone) ----------
  const draftKey = (id) => 'aipd-draft-' + id;
  let lastPhoneKey = '';
  function renderPhone(force) {
    const s = DECK[Math.max(0, Math.min(DECK.length - 1, state.index || 0))];
    if (state.ended) return renderSummary();
    const mine = resp(s.id)[me.uid];
    const k = s.id + '|' + (mine ? 'done' : 'todo');
    // Don't rebuild a form the person is typing in
    if (!force && INTERACTIVE[s.type] && k === lastPhoneKey && document.activeElement && /input|textarea/i.test(document.activeElement.tagName)) return;
    if (!force && INTERACTIVE[s.type] && k === lastPhoneKey) return;
    lastPhoneKey = k;
    // Wide screens (laptop / projector) mirror the board full-screen when there is nothing to fill in
    lastWide = isWide();
    if (!INTERACTIVE[s.type] && lastWide) {
      app.className = 'board mirror';
      app.innerHTML = `<div class="stage">${renderSlide(s, { mode: 'board' })}</div>`;
      fitStage(); icons(); return;
    }
    app.className = 'phoneview';
    let body;
    if (INTERACTIVE[s.type]) body = mine && !editMine ? doneView(s, mine) : formView(s, mine);
    else body = `<p class="live-tag">${ico('presentation')} מוצג עכשיו על הלוח</p><div class="flow">${renderSlide(s, { mode: 'flow', myUid: me.uid })}</div>`;
    app.innerHTML = `<header class="ph-head"><span>השתלמות AI למורים · מפגש 1</span></header><main class="ph-main" aria-live="polite">${body}</main>`;
    icons(); bindForm(s);
  }
  let editMine = false;
  function formView(s, mine) {
    const d = localStorage.getItem(draftKey(s.id));
    if (s.type === 'statement') {
      const v = mine ? mine.v : (d ? +d : 3);
      return `<form class="pform" style="${pv(s.color)}"><div class="chip solid">היגד ${s.n} מתוך ${s.total}</div><p class="pq">${esc(content[key(s, 'text')] || s.text)}</p>
        <label class="sr" for="rng">מידת ההסכמה שלי, מ-1 עד 5</label>
        <input id="rng" type="range" min="1" max="5" step="1" value="${v}" dir="ltr">
        <div class="rlabs" dir="ltr"><span>1<br>לא מסכים/ה</span><span>2</span><span>3</span><span>4</span><span>5<br>מסכים/ה</span></div>
        <p class="rval">בחרת: <b>${v}</b></p><button type="submit" class="send">שליחה</button></form>`;
    }
    if (s.type === 'closing') {
      let dn = '', di = '';
      try { const o = JSON.parse(d || '{}'); dn = o.n || ''; di = o.i || ''; } catch (e) {}
      if (mine) di = mine.v;
      return `<form class="pform" style="${pv('rose')}"><div class="chip solid">תובנה ונוכחות</div><p class="pq">איזו תובנה אחת אתם לוקחים מהמפגש?</p>
        <label for="nm">שם מלא (לרישום הנוכחות, לא יוצג על הלוח)</label><input id="nm" required maxlength="80" autocomplete="name" value="${esc(dn || localStorage.getItem('aipd-name') || '')}">
        <label for="tx">התובנה שלי (תוצג על הלוח בלי שם)</label><textarea id="tx" required maxlength="400" rows="5">${esc(di)}</textarea>
        <button type="submit" class="send">שליחה</button></form>`;
    }
    const v = mine ? mine.v : (d || '');
    return `<form class="pform" style="${pv(s.color)}"><div class="chip solid">שאלה לדיון</div><p class="pq">${esc(content[key(s, 'q')] || s.q)}</p>
      ${s.sub ? `<p class="psub">${esc(content[key(s, 'sub')] || s.sub)}</p>` : ''}
      <label for="tx" class="sr">התגובה שלי</label><textarea id="tx" required maxlength="400" rows="6" placeholder="כתבו כאן...">${esc(v)}</textarea>
      <p class="hint">התגובה אנונימית ותוצג על הלוח בלי שם</p><button type="submit" class="send">שליחה</button></form>`;
  }
  function doneView(s, mine) {
    const shown = s.type === 'statement' ? `בחרת: <b>${esc(mine.v)}</b> מתוך 5` : esc(mine.v);
    return `<div class="done" style="${pv(s.color || 'rose')}"><span class="ic big">${ico('circle-check')}</span><h2>תודה! התגובה נשלחה</h2>
      <p class="mine-box">${shown}</p><button class="ghost" data-a="editmine">${ico('pencil')} שינוי התגובה</button>
      <p class="hint">התשובות של כולם יוצגו על הלוח בעוד רגע</p></div>`;
  }
  function bindForm(s) {
    const f = app.querySelector('form.pform');
    const em = app.querySelector('[data-a="editmine"]');
    if (em) em.onclick = () => { editMine = true; lastPhoneKey = ''; renderPhone(true); };
    if (!f) return;
    const rng = f.querySelector('#rng'), txa = f.querySelector('#tx'), nm = f.querySelector('#nm');
    if (rng) rng.oninput = () => { f.querySelector('.rval b').textContent = rng.value; localStorage.setItem(draftKey(s.id), rng.value); };
    const saveDraft = () => {
      if (s.type === 'closing') localStorage.setItem(draftKey(s.id), JSON.stringify({ n: nm.value, i: txa.value }));
      else if (txa) localStorage.setItem(draftKey(s.id), txa.value);
    };
    if (txa) txa.oninput = saveDraft; if (nm) nm.oninput = saveDraft;
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = f.querySelector('.send'); btn.disabled = true; btn.textContent = 'שולח...';
      try {
        if (s.type === 'statement') await be.submit(s.id, +rng.value);
        else if (s.type === 'closing') {
          const name = nm.value.trim(), ins = txa.value.trim(); if (!name || !ins) throw new Error('empty');
          localStorage.setItem('aipd-name', name);
          await be.submitAttendance(name); await be.submit(s.id, ins);
        } else { const t = txa.value.trim(); if (!t) throw new Error('empty'); await be.submit(s.id, t); }
        localStorage.removeItem(draftKey(s.id)); editMine = false; lastPhoneKey = ''; renderPhone(true);
      } catch (err) { btn.disabled = false; btn.textContent = 'שליחה'; alertBox('לא הצלחנו לשלוח. בדקו את החיבור ונסו שוב.'); }
    };
  }
  function alertBox(msg) { const p = document.createElement('p'); p.className = 'err'; p.setAttribute('role', 'alert'); p.textContent = msg; app.querySelector('form')?.appendChild(p); setTimeout(() => p.remove(), 5000); }

  function renderSummary() {
    if (lastPhoneKey === 'summary-' + JSON.stringify(responses).length && app.className === 'phoneview summary') return;
    lastPhoneKey = 'summary-' + JSON.stringify(responses).length;
    app.className = 'phoneview summary';
    const parts = DECK.filter((s) => !INTERACTIVE[s.type] && s.type !== 'question').map((s) => `<div class="flow">${renderSlide(s, { mode: 'flow', summary: true, myUid: me.uid })}</div>`);
    app.innerHTML = `<header class="ph-head"><span>סיכום המפגש</span></header><main class="ph-main">
      <div class="intro"><h1>מה עברנו יחד</h1><p>כאן אפשר לחזור לכל שלבי המפגש, לראות את התגובות של כולם ולחזור לכתבות. התגובות שלכם מסומנות.</p></div>${parts.join('')}</main>`;
    icons();
  }

  // ---------- boot ----------
  function icons() { if (window.lucide) lucide.createIcons({ attrs: { 'stroke-width': 2 } }); }
  function render(force) { if (mode === 'board') renderBoard(); else renderPhone(force); }
  function skeleton() { app.className = 'loading'; app.innerHTML = `<div class="skel" aria-busy="true" aria-label="טוען"><div class="sk sk1"></div><div class="sk sk2"></div><div class="sk sk3"></div><div class="sk sk3"></div></div>`; }

  async function boot() {
    skeleton();
    be = window.makeBackend();
    if (!be) { app.className = 'msg'; app.innerHTML = '<div class="msgbox"><h1>המערכת עדיין לא מחוברת</h1><p>חסרות הגדרות Firebase בקובץ firebase-config.js.</p></div>'; return; }
    try { me = await be.init(WANT_HOST); } catch (e) { app.className = 'msg'; app.innerHTML = '<div class="msgbox"><h1>אין חיבור</h1><p>בדקו את החיבור לאינטרנט ורעננו את הדף.</p></div>'; return; }
    if (WANT_HOST && !me.isAdmin) {
      app.className = 'msg';
      app.innerHTML = `<div class="msgbox"><h1>מסך המנחה</h1><p>הכניסה למסך המנחה מותרת רק לנדב.</p><button class="send" id="gsi">כניסה עם Google</button></div>`;
      await be.prepareAdmin().catch(() => {});
      const btn = document.getElementById('gsi'); let busy = false;
      btn.onclick = async () => {
        if (busy) return; busy = true; btn.disabled = true; btn.textContent = 'פותח את חלון הכניסה...';
        try { const ok = await be.signInAdmin(); if (ok) { me.isAdmin = true; start(); return; } if (be.isAdmin === false && be.email) alert('החשבון הזה אינו חשבון המנחה.'); }
        catch (e) {
          const quiet = ['auth/cancelled-popup-request', 'auth/popup-closed-by-user', 'auth/user-cancelled'];
          if (!quiet.includes(e && e.code)) alert('הכניסה לא הצליחה. נסו שוב בעוד רגע.');
        }
        busy = false; btn.disabled = false; btn.textContent = 'כניסה עם Google';
      };
      return;
    }
    start();
  }
  let started = false;
  function start() {
    if (started) return; started = true;
    mode = me.isAdmin && WANT_HOST ? 'board' : 'phone';
    if (mode === 'board') bindBoard();
    be.onContent((c) => { content = c; if (mode === 'phone' && typing()) return; render(true); });
    be.onState((s) => { const changed = s.index !== state.index || s.ended !== state.ended; state = s; if (changed) { editMine = false; lastPhoneKey = ''; } render(changed); });
    be.onResponses((r) => { responses = r; if (mode === 'board') { const s = DECK[state.index || 0]; if (INTERACTIVE[s.type] || s.type === 'stats' || s.type === 'wall') render(); else updateCounters(); } else { const s = DECK[state.index || 0]; if (s.type === 'stats' || s.type === 'wall' || state.ended) render(true); else if (INTERACTIVE[s.type]) render(); } });
    be.onPresence((n) => { presence = n; updateCounters(); });
  }
  function updateCounters() {
    const p = document.querySelector('.ctrl .pres'); if (p) p.lastChild.textContent = ' ' + presence;
    const s = DECK[state.index || 0];
    if (s && s.type === 'line') { const c = document.querySelector('.join .cn'); if (c) c.textContent = presence; }
    if (s && s.type === 'title') { const c = document.querySelector('.tjoin .cn'); if (c) c.textContent = presence; }
  }
  boot();
})();
