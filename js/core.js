/* NeuroForge 138 · NRL HYPERDRIVE 2026 scouting: shared code used by every page.
   Plain ES5 + XMLHttpRequest on purpose, so it runs on Android 7 phones (old Chrome) and on laptops.
   The scouting key and the admin password are checked by the server, never in this file. */
(function (W) {
  'use strict';
  var N = W.NRL = {};
  var CFG = W.NRL_CONFIG || {};
  N.API = CFG.apiUrl || '';
  N.CODE = 'NRL26:';

  /* ================= helpers ================= */
  N.$ = function (id) { return document.getElementById(id); };
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  N.esc = function (s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); };
  N.num = function (v) { var n = parseInt(v, 10); return isNaN(n) ? 0 : n; };
  N.trim = function (s) { return String(s === undefined || s === null ? '' : s).replace(/^\s+|\s+$/g, ''); };
  N.pad2 = function (n) { return n < 10 ? '0' + n : String(n); };
  N.each = function (a, fn) { if (a) for (var i = 0; i < a.length; i++) fn(a[i], i); };
  N.copy = function (o) { return JSON.parse(JSON.stringify(o)); };
  N.uid = function () { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6); };
  N.when = function (ts) { if (!ts) return ''; var d = new Date(ts); return N.pad2(d.getHours()) + ':' + N.pad2(d.getMinutes()) + ', ' + d.getDate() + '/' + (d.getMonth() + 1); };
  N.fmt1 = function (x) { return (Math.round(x * 10) / 10).toFixed(1); };
  N.pct = function (a, b) { return b ? Math.round(100 * a / b) + '%' : '-'; };
  N.buzz = function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 12); } catch (e) {} };
  N.setText = function (id, t) { var el = N.$(id); if (el) el.textContent = t; };
  N.busy = function (id, on, text) { var el = N.$(id); if (el) { el.disabled = !!on; if (text) el.textContent = text; } };
  N.b64enc = function (str) { return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  N.b64dec = function (s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, ''); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); };

  function store(kind) { try { return kind === 's' ? W.sessionStorage : W.localStorage; } catch (e) { return null; } }
  N.get = function (k, d, kind) { var s = store(kind); if (!s) return d; try { var v = s.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  N.set = function (k, v, kind) { var s = store(kind); if (!s) return; try { if (v === null || v === undefined) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); } catch (e) {} };

  /* ================= HYPERDRIVE game data (Game Manual table 4.5.1 + nationals thresholds) ================= */
  N.END = [{ v: 0, l: 'None' }, { v: 1, l: 'Engage' }, { v: 2, l: 'Dock' }, { v: 3, l: 'Balance' }];
  N.END_PTS = [0, 3, 8, 15];
  N.MTYPES = [{ v: 'Q', l: 'Qual' }, { v: 'QF', l: 'Quarter' }, { v: 'SF', l: 'Semi' }, { v: 'F', l: 'Final' }, { v: 'X', l: 'Practice' }];
  N.POS = [{ v: 'R1', l: 'R1', c: 'red' }, { v: 'R2', l: 'R2', c: 'red' }, { v: 'B1', l: 'B1', c: 'blue' }, { v: 'B2', l: 'B2', c: 'blue' }];
  N.POS_INDEX = { R1: 0, R2: 1, B1: 2, B2: 3 };
  N.YNU = [{ v: 1, l: 'Yes' }, { v: 0, l: 'No' }, { v: 2, l: 'Not sure' }];
  N.PAY = [{ v: 0, l: 'No try' }, { v: 1, l: 'Missed' }, { v: 2, l: 'Scored' }];
  N.DEF = [{ v: 0, l: 'None' }, { v: 1, l: 'Some' }, { v: 2, l: 'A lot' }];
  N.CARD = [{ v: 0, l: 'None' }, { v: 1, l: 'Yellow', c: 'yel' }, { v: 2, l: 'Red', c: 'bad' }];
  N.RATE_WORD = ['Not rated', 'Poor', 'Weak', 'OK', 'Good', 'Great'];
  N.MATCH_SECS = 150;   // 2:30
  N.LEVELUP_SECS = 30;  // LEVEL UP = final 30 s

  /* Every stored match field. Used by the War Room editor, team pages and the CSV export. */
  N.MATCH_FIELDS = [
    { k: 'mtype', l: 'Match type', t: 'seg', o: N.MTYPES },
    { k: 'match', l: 'Match #', t: 'num', req: true },
    { k: 'pos', l: 'Position', t: 'seg', o: N.POS, req: true },
    { k: 'team', l: 'Team #', t: 'num', req: true },
    { k: 'hp', l: 'High Pole cores', t: 'count', pts: 3 },
    { k: 'sp', l: 'Star Pole cores', t: 'count', pts: 5 },
    { k: 'dz', l: 'Drop Zone cores', t: 'count', pts: 1 },
    { k: 'miss', l: 'Missed cores', t: 'count' },
    { k: 'sb', l: 'Squad reached STARBURST', t: 'chk' },
    { k: 'sbt', l: 'Time to STARBURST (seconds into the match)', t: 'num' },
    { k: 'vault', l: 'Took golden cores from the Vault', t: 'chk' },
    { k: 'gsp', l: 'Golden cores on Star Pole', t: 'count', pts: 7 },
    { k: 'gdz', l: 'Golden cores in Drop Zone', t: 'count', pts: 3 },
    { k: 'map', l: 'Star Maps finished', t: 'count', pts: 10 },
    { k: 'pay', l: 'Payload', t: 'seg', o: N.PAY },
    { k: 'ap', l: 'Apex Pole cores', t: 'count', pts: 9 },
    { k: 'end', l: 'Space Station', t: 'seg', o: N.END },
    { k: 'endx', l: 'Space Station: tried, failed', t: 'chk' },
    { k: 'defp', l: 'Played defense', t: 'seg', o: N.DEF },
    { k: 'defd', l: 'Got defended', t: 'chk' },
    { k: 'minor', l: 'Minor fouls', t: 'count' },
    { k: 'major', l: 'Major fouls', t: 'count' },
    { k: 'card', l: 'Card', t: 'seg', o: N.CARD },
    { k: 'noshow', l: 'No show', t: 'chk' },
    { k: 'died', l: 'Died / lost link', t: 'chk' },
    { k: 'tip', l: 'Tipped over', t: 'chk' },
    { k: 'broke', l: 'Broke / lost a part', t: 'chk' },
    { k: 'stuck', l: 'Got stuck', t: 'chk' },
    { k: 'drv', l: 'Driver rating', t: 'rate' },
    { k: 'ovr', l: 'Robot rating', t: 'rate' },
    { k: 'sq', l: 'Squad final score', t: 'num' },
    { k: 'hmg', l: 'Map: green tiles', t: 'heat' },
    { k: 'hmr', l: 'Map: red tiles', t: 'heat' },
    { k: 'hmb', l: 'Map: blue tiles', t: 'heat' },
    { k: 'n', l: 'Extra comments', t: 'text' },
    { k: 'scout', l: 'Scout', t: 'str', req: true }
  ];

  /* The pit visit: one question per screen. 'many' and 'rates' questions store several fields. */
  N.PIT_STEPS = [
    { k: 'dt', q: 'What drivetrain does it have?', t: 'one', o: [{ v: 'tank', l: 'Tank / 2-wheel' }, { v: '4wd', l: '4-wheel' }, { v: 'mec', l: 'Mecanum' }, { v: 'omni', l: 'Omni / X-drive' }, { v: 'oth', l: 'Something else' }] },
    { k: 'spd', q: 'How fast does it drive?', t: 'rate', lo: 'Slow', hi: 'Very fast' },
    { k: 'agl', q: 'How well does it turn and line up?', t: 'rate', lo: 'Clumsy', hi: 'Spot on' },
    { q: 'Where does it pick up cores?', t: 'many', o: [{ k: 'pkf', l: 'Floor / Spike Marks' }, { k: 'pks', l: 'Source (from the human player)' }] },
    { k: 'cap', q: 'How many cores can it hold at once?', t: 'count', max: 12 },
    { q: 'Where can it score cores?', t: 'many', o: [{ k: 'shp', l: 'High Pole' }, { k: 'ssp', l: 'Star Pole' }, { k: 'sdz', l: 'Drop Zone' }, { k: 'sap', l: 'Apex Pole' }] },
    { k: 'vlt', q: 'Can it get golden cores out of the Vault?', t: 'one', o: N.YNU },
    { k: 'smap', q: 'Can it build the Star Map?', t: 'one', o: N.YNU },
    { k: 'cargo', q: 'Does it have a Cargo Bay for the Payload?', t: 'one', o: N.YNU },
    { k: 'end', q: 'Best it can do on the Space Station?', t: 'one', o: N.END },
    { k: 'role', q: 'What is its main job in a match?', t: 'one', o: [{ v: 'core', l: 'Scoring cores' }, { v: 'star', l: 'Star Map / golden cores' }, { v: 'pay', l: 'Payload' }, { v: 'def', l: 'Defense' }, { v: 'all', l: 'A bit of everything' }] },
    { k: 'pdef', q: 'Will they play defense if a partner asks?', t: 'one', o: [{ v: 1, l: 'Yes' }, { v: 0, l: 'No' }, { v: 2, l: 'Not sure' }] },
    { k: 'chg', q: 'What changed since regionals?', t: 'one', o: [{ v: 0, l: 'Nothing' }, { v: 1, l: 'Small changes' }, { v: 2, l: 'Big changes' }, { v: 3, l: 'New robot' }] },
    { q: 'Rating', t: 'rates', o: [{ k: 'rel', l: 'Reliability', lo: 'Shaky', hi: 'Rock solid' }, { k: 'ovr', l: 'Overall', lo: 'Weak', hi: 'Great' }] },
    { k: 'n', q: 'Extra comments', t: 'text', ph: 'Cores per trip, cycle time, problems they told you about, what they are fixing...' }
  ];
  N.PIT_FIELDS = (function () {
    var f = [{ k: 'team', l: 'Team #', t: 'num', req: true }];
    N.each(N.PIT_STEPS, function (s) {
      if (s.t === 'many') N.each(s.o, function (o) { f.push({ k: o.k, l: s.q.replace(/\?$/, '') + ': ' + o.l, short: o.l, g: s.q, t: 'chk' }); });
      else if (s.t === 'rates') N.each(s.o, function (o) { f.push({ k: o.k, l: o.l + ' rating', t: 'rate' }); });
      else f.push({ k: s.k, l: s.q, t: s.t === 'one' ? 'seg' : s.t, o: s.o, max: s.max });
    });
    f.push({ k: 'scout', l: 'Scout', t: 'str', req: true });
    return f;
  })();
  N.fieldsOf = function (type) { return type === 'pit' ? N.PIT_FIELDS : N.MATCH_FIELDS; };
  N.optLabel = function (opts, v) { for (var i = 0; opts && i < opts.length; i++) if (String(opts[i].v) === String(v)) return opts[i].l; return v === undefined || v === null ? '' : String(v); };

  /* This robot's own share of its squad's points. The Payload bonus (10) needs both robots, so each gets 5. */
  N.calc = function (e) {
    function g(k) { return N.num(e[k]); }
    var end = g('end'), endPts = N.END_PTS[end] || 0;
    var corePts = g('hp') * 3 + g('sp') * 5 + g('dz');
    var goldPts = g('gsp') * 7 + g('gdz') * 3 + g('map') * 10;
    var lvl = endPts + g('ap') * 9;
    var payPts = g('pay') === 2 ? 5 : 0;
    var times = [];
    N.each(String(e.log || '').split(','), function (part) {
      var bits = part.split(':'), t = parseInt(bits[0], 10);
      if (bits.length === 2 && t >= 0 && /^(hp|sp|dz|ap|gsp|gdz)$/.test(bits[1])) times.push(t);
    });
    times.sort(function (a, b) { return a - b; });
    return {
      est: corePts + goldPts + lvl + payPts, corePts: corePts, goldPts: goldPts, lvl: lvl, payPts: payPts, end: end,
      cores: g('hp') + g('sp') + g('dz') + g('ap'), gold: g('gsp') + g('gdz'), star: g('sp') * 5 + g('gsp') * 7,
      foul: g('minor') * 3 + g('major') * 15,
      prob: g('noshow') + g('died') + g('tip') + g('broke') + g('stuck'),
      cycle: times.length >= 3 ? (times[times.length - 1] - times[0]) / (times.length - 1) : 0
    };
  };
  N.mmss = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + N.pad2(s % 60); };
  /* "Roughly when" choices for STARBURST when the scout did not run the clock: stored as the middle of the window. */
  N.SB_WINDOWS = [{ v: 15, l: '0:00–0:30' }, { v: 45, l: '0:30–1:00' }, { v: 75, l: '1:00–1:30' }, { v: 105, l: '1:30–2:00' }, { v: 135, l: '2:00–2:30' }];
  N.mlabel = function (e) { var t = e.mtype || 'Q', n = N.num(e.match); return t === 'Q' ? 'Q' + N.pad2(n) : (t === 'X' ? 'Practice ' + n : t + ' ' + n); };
  N.elabel = function (e) { return e.type === 'pit' ? 'Pit visit · Team ' + e.team : N.mlabel(e) + ' · ' + (e.pos || '?') + ' · Team ' + e.team; };

  /* ================= server ================= */
  N.api = function (action, body, cb) {
    var xhr = new XMLHttpRequest(), done = false;
    function fin(err, res) { if (!done) { done = true; cb(err, res); } }
    try { xhr.open('POST', N.API, true); } catch (e) { return fin({ net: true, msg: 'The server address is wrong.' }); }
    xhr.setRequestHeader('Content-Type', 'text/plain;charset=utf-8');
    xhr.timeout = 30000;
    xhr.onload = function () {
      var r = null;
      try { r = JSON.parse(xhr.responseText); } catch (e) {}
      if (!r) return fin({ net: xhr.status === 0 || xhr.status >= 500, msg: 'The server sent back something unexpected (HTTP ' + xhr.status + ').' });
      if (!r.ok) return fin({ code: r.code || '', msg: r.error || 'Server error.' });
      fin(null, r);
    };
    xhr.onerror = function () { fin({ net: true, msg: 'No connection.' }); };
    xhr.ontimeout = function () { fin({ net: true, msg: 'The server took too long.' }); };
    body = body || {}; body.action = action;
    xhr.send(JSON.stringify(body));
  };

  /* Tokens are signed by the server. Here we only read the expiry time to know when to ask again. */
  function tokOk(t) { if (!t || typeof t !== 'string') return false; try { return JSON.parse(N.b64dec(t.split('.')[0])).e > Date.now(); } catch (e) { return false; } }
  N.scoutTok = function () { var t = N.get('nrl.tok', ''); return tokOk(t) ? t : ''; };
  N.adminTok = function () { var t = N.get('nrl.adm', '', 's'); return tokOk(t) ? t : ''; };
  N.anyTok = function () { return N.scoutTok() || N.adminTok(); };
  N.forget = function (adminOnly) { N.set('nrl.adm', null, 's'); if (!adminOnly) N.set('nrl.tok', null); };
  N.keepTokens = function (r) { if (r.scoutToken) N.set('nrl.tok', r.scoutToken); if (r.adminToken) N.set('nrl.adm', r.adminToken, 's'); };

  /* ================= saved entries + sync ================= */
  N.queue = function () { return N.get('nrl.queue', []); };
  N.syncing = false;
  N.onChange = null;   // a page can set this to repaint after a sync
  N.addEntry = function (e) { var q = N.queue(); q.push(e); N.set('nrl.queue', q); N.paint(); N.trySync(); };
  N.finalize = function (d) {
    var e = {}, k;
    for (k in d) if (d.hasOwnProperty(k) && k.charAt(0) !== '_' && d[k] !== '' && d[k] !== null && d[k] !== undefined) e[k] = d[k];
    e.scout = N.trim(e.scout);
    if (typeof e.n === 'string') { e.n = N.trim(e.n); if (!e.n) delete e.n; }
    if (!e.ts) e.ts = Date.now();
    return e;
  };
  N.trySync = function (manual) {
    var q = N.queue();
    if (!q.length) { if (manual) N.toast('Nothing is waiting to send.'); N.paint(); return; }
    if (N.syncing) return;
    var tok = N.anyTok();
    if (!tok) { if (manual) N.lock('Type the scouting key again to send what is saved on this phone.'); return; }
    N.syncing = true; N.paint();
    N.api('submit', { token: tok, entries: q.slice(0, 20) }, function (err, r) {
      N.syncing = false;
      if (err) {
        if (err.code === 'auth') { N.forget(); N.lock('Your key has expired. Type it again to send the entries saved on this phone.'); return; }
        if (manual) N.toast(err.net ? 'Still offline. Your entries stay saved on this phone.' : err.msg);
        N.paint(); return;
      }
      var gone = {}, bad = {}, rest = [], sent = N.get('nrl.sent', []), rej = N.get('nrl.rejected', []);
      N.each(r.saved, function (id) { gone[id] = 1; });
      N.each(r.dup, function (id) { gone[id] = 1; });
      N.each(r.bad, function (id) { bad[id] = 1; });
      N.each(N.queue(), function (e) {
        if (gone[e.id]) sent.unshift({ id: e.id, l: N.elabel(e), t: Date.now() });
        else if (bad[e.id]) rej.push(e);
        else rest.push(e);
      });
      N.set('nrl.queue', rest); N.set('nrl.sent', sent.slice(0, 50)); N.set('nrl.rejected', rej);
      N.paint();
      if (rest.length && ((r.saved || []).length || (r.dup || []).length)) setTimeout(function () { N.trySync(manual); }, 200);
      else if (!rest.length) N.toast('All entries sent ✓');
    });
  };

  /* The status line at the top of every page ("All entries sent", "3 waiting to send", "Offline"). */
  N.paint = function () {
    var q = N.queue().length, on = navigator.onLine !== false, cls, txt;
    if (N.syncing) { cls = 'busy'; txt = 'Sending entries…'; }
    else if (!on) { cls = 'off'; txt = q ? 'Offline · <b>' + q + '</b> saved on this phone' : 'Offline'; }
    else if (q) { cls = 'wait'; txt = '<b>' + q + '</b> waiting to send'; }
    else { cls = 'ok'; txt = 'All entries sent'; }
    var els = document.querySelectorAll('.js-status');
    for (var i = 0; i < els.length; i++) { els[i].className = 'strip js-status ' + cls; els[i].innerHTML = '<span class="dot"></span>' + txt; }
    if (N.onChange && !painting) { painting = true; try { N.onChange(); } finally { painting = false; } }
  };
  var painting = false;

  /* Match schedule (pasted by the admin) so the team fills itself in from match + position. */
  N.fetchSchedule = function () {
    var tok = N.anyTok(); if (!tok) return;
    N.api('config', { token: tok }, function (err, r) { if (!err && r.schedule) { N.set('nrl.sched', r.schedule); if (N.onSchedule) N.onSchedule(); } });
  };
  N.schedTeam = function (mtype, match, pos) {
    var row = N.get('nrl.sched', {})[(mtype || 'Q') + N.num(match)], i = N.POS_INDEX[pos];
    return row && i !== undefined && row[i] ? N.num(row[i]) : 0;
  };

  /* ================= share codes (for when there is no internet) ================= */
  N.codeFor = function (e) { return N.CODE + N.b64enc(JSON.stringify(e)); };
  N.readCodes = function (text) {
    var codes = String(text).match(/NRL26:[A-Za-z0-9_\-]+/g) || [], out = [], bad = 0;
    N.each(codes, function (c) {
      try { var e = JSON.parse(N.b64dec(c.slice(N.CODE.length))); if (e && e.id && (e.type === 'match' || e.type === 'pit')) out.push(e); else bad++; }
      catch (x) { bad++; }
    });
    return { entries: out, bad: bad, found: codes.length };
  };
  N.share = function (text) {
    if (navigator.share) {
      try { navigator.share({ title: 'Scouting codes', text: text }).then(null, function (e) { if (!e || e.name !== 'AbortError') N.copyText(text); }); return; }
      catch (x) {}
    }
    N.copyText(text);
  };
  N.copyText = function (text) {
    var ta = document.createElement('textarea'), ok = false;
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { ta.setSelectionRange(0, text.length); } catch (e) {}
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    if (ok) N.toast('Copied. Paste it in WhatsApp for the admin.'); else N.modal('Copy this', '<textarea class="inp mono" rows="8" readonly>' + N.esc(text) + '</textarea>');
  };

  /* ================= UI bits ================= */
  var toastT;
  N.toast = function (msg) {
    var el = N.$('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
    el.textContent = msg; el.className = 'toast show';
    clearTimeout(toastT); toastT = setTimeout(function () { el.className = 'toast'; }, 2800);
  };
  N.modal = function (title, html) {
    var el = document.createElement('div'); el.className = 'modal';
    el.innerHTML = '<div class="card"><h2>' + N.esc(title) + '</h2>' + html + '<button type="button" class="btn ghost block" style="margin-top:14px" data-close="1">Close</button></div>';
    el.addEventListener('click', function (ev) { if (ev.target === el || (ev.target.getAttribute && ev.target.getAttribute('data-close'))) document.body.removeChild(el); }, false);
    document.body.appendChild(el);
  };
  /* In-page yes/no question (native confirm() looks out of place and is blocked in some app views). */
  N.ask = function (q, yes, cb, danger) {
    var el = document.createElement('div'); el.className = 'modal';
    el.innerHTML = '<div class="card"><p class="askq">' + N.esc(q) + '</p><div class="askrow">' +
      '<button type="button" class="btn ghost" data-no="1">Cancel</button>' +
      '<button type="button" class="btn' + (danger ? ' danger' : '') + '" data-yes="1">' + N.esc(yes || 'Yes') + '</button></div></div>';
    el.addEventListener('click', function (ev) {
      var t = ev.target, y = t.getAttribute && t.getAttribute('data-yes'), n = t.getAttribute && t.getAttribute('data-no');
      if (t !== el && !y && !n) return;
      document.body.removeChild(el);
      if (y) cb();
    }, false);
    document.body.appendChild(el);
  };
  N.bar = function (sub) {
    return '<a class="strip js-status" href="sync.html"></a>' +
      '<div class="bar"><a class="home" href="index.html"><img src="img/icon-96.png" alt=""><span>NeuroForge 138<small>' + N.esc(sub || 'Scouting') + '</small></span></a><span class="grow"></span>' +
      '<a class="pill" href="index.html">Home</a></div>';
  };
  /* Click delegation: elements with data-act="name" call acts[name](element). */
  N.delegate = function (root, acts) {
    root.addEventListener('click', function (ev) {
      var el = ev.target;
      while (el && el !== root && el.nodeType === 1 && !el.getAttribute('data-act')) el = el.parentNode;
      if (!el || el === root || el.nodeType !== 1) return;
      var fn = acts[el.getAttribute('data-act')];
      if (fn) fn(el, el.getAttribute('data-v'));
    }, false);
  };

  /* ================= lock screen (the scouting key) ================= */
  var readyFn = null;
  N.lock = function (msg) {
    var app = N.$('app'), q = N.queue().length;
    if (!N.API) msg = 'This copy of the site has no server address yet. Put the Apps Script web app URL in config.js.';
    app.innerHTML = '<div class="lock"><img class="emblem" src="img/emblem.png" alt="NeuroForge 138">' +
      '<p class="kicker">NRL HYPERDRIVE 2026 · Team 138</p><h1>Scouting</h1>' +
      '<p class="mute">For NeuroForge scouts only. Type the scouting key to come in.</p>' +
      (N.API ? '<input id="key" class="inp" type="password" placeholder="Scouting key" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' +
        '<label class="show"><input type="checkbox" id="showkey"> Show key</label>' +
        '<button type="button" class="btn block" id="unlock">Unlock</button>' : '') +
      '<p class="err" id="lockerr">' + N.esc(msg || '') + '</p>' +
      (q ? '<p class="mute small">' + q + (q === 1 ? ' entry is' : ' entries are') + ' saved on this phone. They will be sent after you unlock.</p>' : '') +
      '</div>';
    if (!N.API) return;
    var key = N.$('key');
    N.$('showkey').onchange = function () { key.type = this.checked ? 'text' : 'password'; };
    key.onkeydown = function (ev) { if (ev.keyCode === 13) go(); };
    N.$('unlock').onclick = go;
    function go() {
      var k = N.trim(key.value);
      if (!k) { N.setText('lockerr', 'Type the scouting key.'); return; }
      N.busy('unlock', true, 'Checking…');
      N.api('login', { key: k }, function (err, r) {
        N.busy('unlock', false, 'Unlock');
        if (err) {
          N.setText('lockerr', err.net ? 'No connection to the server. Check the internet and try again.' : (err.code === 'badkey' ? 'That key is not right.' : err.msg));
          try { key.focus(); key.select(); } catch (e) {}
          return;
        }
        N.keepTokens(r);
        start();
      });
    }
  };
  function start() {
    if (readyFn) readyFn();
    N.paint(); N.fetchSchedule(); N.trySync();
  }

  /* Every page calls this once. ready() draws the page after the key check passes. */
  N.boot = function (ready) {
    readyFn = ready;
    W.addEventListener('online', function () { N.paint(); N.trySync(); }, false);
    W.addEventListener('offline', function () { N.paint(); }, false);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && N.queue().length) N.trySync(); }, false);
    document.addEventListener('focusin', kb, false);
    document.addEventListener('focusout', kb, false);
    setInterval(function () { if (N.queue().length) N.trySync(); }, 30000);
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      try { navigator.serviceWorker.register('sw.js').then(null, function () {}); } catch (e) {}
    }
    if (!N.API || !N.anyTok()) N.lock(''); else start();
  };
  function kb(ev) {
    var t = ev.target, tag = t && t.tagName, on = ev.type === 'focusin' && (tag === 'TEXTAREA' || (tag === 'INPUT' && t.type !== 'checkbox'));
    if (on) document.body.className += ' kb'; else document.body.className = document.body.className.replace(/\s*\bkb\b/g, '');
  }
})(window);
