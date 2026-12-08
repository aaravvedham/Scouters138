/* War Room (admin): rankings, team pages, pick list, entry editing, CSV export, code + CSV import, match schedule.
   Needs the admin password; the server checks it and every request carries the signed admin token. */
(function (N) {
  'use strict';
  var esc = N.esc, app = null, D = null, loading = false, loadErr = '', msg = '';
  var view = 'rank', team = 0, sort = { k: 'est', d: -1 }, ef = { type: 'match', q: '', del: false }, edit = null, back = 'entries';
  var pickT = null, pickDirty = false;

  function render() {
    var h = N.bar('War Room') + '<div class="wrap wide">';
    if (!N.adminTok()) h += loginHtml();
    else if (!D) {
      h += head() + (loadErr ? '<div class="card framed"><p class="err">' + esc(loadErr) + '</p><button type="button" class="btn" data-act="reload">Try again</button></div>' : '<div class="card framed center mute">Loading the scouting data…</div>');
      if (!loading && !loadErr) load();
    } else if (view === 'edit' && edit) h += editHtml();
    else h += head() + (view === 'team' ? teamHtml() : view === 'picks' ? picksHtml() : view === 'entries' ? entriesHtml() : view === 'tools' ? toolsHtml() : rankHtml());
    app.innerHTML = h + '</div>';
    N.paint();
  }

  function head() {
    var tabs = [['rank', 'Rankings'], ['picks', 'Pick list'], ['entries', 'Entries'], ['tools', 'Tools']], h = '<p class="kicker">Admin</p><h1>War Room</h1><div class="tabs">';
    N.each(tabs, function (t) { h += '<button type="button" class="pill' + (view === t[0] || (view === 'team' && t[0] === 'rank') ? ' on' : '') + '" data-act="view" data-v="' + t[0] + '">' + t[1] + '</button>'; });
    return h + '<button type="button" class="pill" data-act="reload">Refresh</button><button type="button" class="pill" data-act="lockadmin">Lock</button></div>';
  }

  function loginHtml() {
    return '<p class="kicker">Admin · password</p><h1>War Room</h1><div class="card framed" style="max-width:480px">' +
      '<p>Seeing and editing the scouting data needs the admin password.</p>' +
      '<input id="admpw" class="inp" type="password" placeholder="Admin password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' +
      '<label class="show"><input type="checkbox" id="showadm"> Show password</label>' +
      '<button type="button" class="btn block" id="admbtn" data-act="login" style="margin-top:12px">Open the War Room</button><p class="err" id="admerr">' + esc(msg) + '</p></div>';
  }

  function load() {
    loading = true; loadErr = '';
    N.api('list', { token: N.adminTok() }, function (err, r) {
      loading = false;
      if (err) { if (err.code === 'auth' || err.code === 'admin') { N.forget(true); msg = 'The admin login has expired. Type the password again.'; } else loadErr = err.msg + (err.net ? ' Check the internet.' : ''); render(); return; }
      D = { match: r.match || [], pit: r.pit || [], picks: r.picks || {}, schedule: r.schedule || {}, at: Date.now() };
      if (!D.picks.list) D.picks.list = [];
      if (!D.picks.dnp) D.picks.dnp = [];
      N.set('nrl.sched', D.schedule);
      render();
    });
  }
  function adminErr(err) {
    if (err.code === 'auth' || err.code === 'admin') { N.forget(true); D = null; msg = 'The admin login has expired. Type the password again.'; render(); }
    else N.toast(err.msg);
  }

  /* ---------- numbers per team ---------- */
  function live(list) { var o = []; N.each(list, function (e) { if (!N.num(e.del)) o.push(e); }); return o; }
  function avg(a) { var s = 0; N.each(a, function (x) { s += x; }); return a.length ? s / a.length : 0; }
  function latest(list) { var b = null; N.each(list, function (e) { if (!b || N.num(e.ts) > N.num(b.ts)) b = e; }); return b; }
  function teams() {
    var T = {}, out = [];
    function get(t) { t = N.num(t); if (!T[t]) { T[t] = { team: t, ms: [], pits: [] }; out.push(T[t]); } return T[t]; }
    N.each(live(D.match), function (e) { get(e.team).ms.push(e); });
    N.each(live(D.pit), function (e) { get(e.team).pits.push(e); });
    N.each(out, function (t) {
      var n = t.ms.length, s = { est: 0, max: 0, cores: 0, gold: 0, star: 0, lvl: 0, foul: 0, pay: 0, dock: 0, prob: 0, cyc: 0, cycN: 0, sbN: 0, sbT: 0, sbTN: 0 }, drv = [], ovr = [];
      N.each(t.ms, function (e) {
        var c = N.calc(e);
        s.est += c.est; if (c.est > s.max) s.max = c.est;
        s.cores += c.cores; s.gold += c.gold; s.star += c.star; s.lvl += c.lvl; s.foul += c.foul;
        if (N.num(e.pay) === 2) s.pay++;
        if (c.end >= 2) s.dock++;
        if (c.prob) s.prob++;
        if (c.cycle) { s.cyc += c.cycle; s.cycN++; }
        if (N.num(e.sb)) { s.sbN++; if (e.sbt !== undefined && e.sbt !== '') { s.sbT += N.num(e.sbt); s.sbTN++; } }
        if (N.num(e.drv)) drv.push(N.num(e.drv));
        if (N.num(e.ovr)) ovr.push(N.num(e.ovr));
      });
      t.n = n; t.est = n ? s.est / n : 0; t.max = s.max; t.cores = n ? s.cores / n : 0; t.gold = n ? s.gold / n : 0;
      t.star = n ? s.star / n : 0; t.lvl = n ? s.lvl / n : 0; t.foul = n ? s.foul / n : 0; t.payR = n ? s.pay / n : 0;
      t.dockR = n ? s.dock / n : 0; t.probN = s.prob; t.cycle = s.cycN ? s.cyc / s.cycN : 0;
      t.sbN = s.sbN; t.sbR = n ? s.sbN / n : 0; t.sbt = s.sbTN ? s.sbT / s.sbTN : 0;
      t.drv = avg(drv); t.ovr = avg(ovr); t.pit = latest(t.pits); t.pitOvr = t.pit ? N.num(t.pit.ovr) : 0;
    });
    return out;
  }
  function teamIndex() { var i = {}; N.each(teams(), function (t) { i[t.team] = t; }); return i; }
  function inList(list, t) { for (var i = 0; i < list.length; i++) if (N.num(list[i]) === N.num(t)) return i; return -1; }
  function mark(t) {
    var i = inList(D.picks.list, t);
    if (i >= 0) return '<span class="tag">#' + (i + 1) + '</span>';
    return inList(D.picks.dnp, t) >= 0 ? '<span class="tag bad">No</span>' : '';
  }

  /* ---------- Rankings ---------- */
  var COLS = [['team', 'Team'], ['n', 'Played'], ['est', 'Avg pts'], ['max', 'Best'], ['cores', 'Cores'], ['gold', 'Golden'], ['star', 'Star pts'],
    ['lvl', 'Lvl Up'], ['cycle', 'Cycle s'], ['sbt', 'Starburst'], ['payR', 'Payload'], ['dockR', 'Dock+'], ['foul', 'Foul pts'],
    ['probN', 'Problems'], ['drv', 'Driver'], ['ovr', 'Rating'], ['pitOvr', 'Pit']];
  var LOW_GOOD = { team: 1, cycle: 1, sbt: 1, foul: 1, probN: 1 };
  function cell(r, k) {
    if (k === 'team') return '<b>' + r.team + '</b>' + mark(r.team);
    if (k === 'pitOvr') return r.pitOvr ? r.pitOvr + '/5' : '<span class="mute">-</span>';
    if (k === 'n') return String(r.n);
    if (!r.n) return '<span class="mute">-</span>';
    switch (k) {
      case 'est': return '<b>' + N.fmt1(r.est) + '</b>';
      case 'cores': case 'gold': case 'star': case 'lvl': case 'foul': return N.fmt1(r[k]);
      case 'cycle': return r.cycle ? String(Math.round(r.cycle)) : '<span class="mute">-</span>';
      case 'sbt': return r.sbN ? (r.sbt ? N.mmss(r.sbt) : '?') + ' <span class="mute">' + N.pct(r.sbN, r.n) + '</span>' : '<span class="mute">never</span>';
      case 'payR': case 'dockR': return Math.round(r[k] * 100) + '%';
      case 'drv': case 'ovr': return r[k] ? N.fmt1(r[k]) : '<span class="mute">-</span>';
      default: return String(r[k]);
    }
  }
  function sortVal(r, k) { var v = r[k] || 0; if ((k === 'cycle' || k === 'sbt') && !v) return sort.d > 0 ? 1e9 : -1e9; return v; }
  function rankHtml() {
    var rows = teams(), k = sort.k, d = sort.d;
    rows.sort(function (a, b) { var x = sortVal(a, k), y = sortVal(b, k); return x === y ? a.team - b.team : (x < y ? -d : d); });
    var h = '<p class="mute">' + rows.length + ' teams · ' + live(D.match).length + ' match + ' + live(D.pit).length + ' pit entries · loaded ' + N.when(D.at) + '</p>';
    if (!rows.length) return h + '<div class="card framed mute">No scouting data yet. Entries appear here as scouts send them.</div>';
    h += '<div class="tw"><table><thead><tr>';
    N.each(COLS, function (c) { h += '<th class="' + (k === c[0] ? 'on' + (d > 0 ? ' up' : '') : '') + '" data-act="sort" data-v="' + c[0] + '">' + c[1] + '</th>'; });
    h += '</tr></thead><tbody>';
    N.each(rows, function (r) { h += '<tr data-act="team" data-v="' + r.team + '">'; N.each(COLS, function (c) { h += '<td>' + cell(r, c[0]) + '</td>'; }); h += '</tr>'; });
    return h + '</tbody></table></div><p class="mute small">Tap a column to sort, tap a team to open its page. <b>Avg pts</b> is the robot’s own share: cores, golden cores, Star Maps, Level Up and half the Payload bonus. ' +
      '<b>Cycle s</b> is the average time between scores (needs the clock). <b>Starburst</b> is the average time its squads hit STARBURST, and how often. <b>Dock+</b> is Dock or Balance.</p>';
  }

  /* ---------- Team page ---------- */
  var MT_ORDER = { X: 0, Q: 1, QF: 2, SF: 3, F: 4 };
  function kv(k, v) { return '<div class="kv"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'; }
  function stat(v, l) { return '<div class="stat"><b>' + v + '</b><span>' + esc(l) + '</span></div>'; }
  function teamHtml() {
    var t = teamIndex()[team];
    var h = '<button type="button" class="btn ghost small" data-act="view" data-v="rank">← Rankings</button>';
    if (!t) return h + '<div class="card framed">No data for team ' + esc(team) + '.</div>';
    var pi = inList(D.picks.list, t.team), di = inList(D.picks.dnp, t.team);
    h += '<div class="card framed"><h2>Team ' + t.team + '</h2><div class="btnrow">' +
      '<button type="button" class="btn small' + (pi >= 0 ? '' : ' ghost') + '" data-act="pickToggle" data-v="' + t.team + '">' + (pi >= 0 ? '★ Pick list #' + (pi + 1) : '☆ Add to pick list') + '</button>' +
      '<button type="button" class="btn small ' + (di >= 0 ? 'danger' : 'ghost') + '" data-act="dnpToggle" data-v="' + t.team + '">' + (di >= 0 ? 'Marked: do not pick' : 'Do not pick') + '</button></div>' +
      '<div class="stats" style="margin-top:12px">' + stat(t.n, 'Matches seen') + stat(t.n ? N.fmt1(t.est) : '-', 'Avg points') + stat(t.n ? t.max : '-', 'Best match') +
      stat(t.n ? N.fmt1(t.cores) : '-', 'Cores / match') + stat(t.cycle ? Math.round(t.cycle) + ' s' : '-', 'Cycle time') +
      stat(t.sbN ? (t.sbt ? N.mmss(t.sbt) : '?') : '-', 'Time to STARBURST') + stat(t.n ? Math.round(t.dockR * 100) + '%' : '-', 'Dock or Balance') +
      stat(t.n ? Math.round(t.payR * 100) + '%' : '-', 'Payload scored') + stat(t.probN, 'Matches with problems') + '</div></div>';
    h += mapCard(t.ms);
    var ms = t.ms.slice().sort(function (a, b) { return (MT_ORDER[a.mtype] || 1) - (MT_ORDER[b.mtype] || 1) || N.num(a.match) - N.num(b.match); });
    if (ms.length) {
      var seen = {};
      N.each(ms, function (e) { var key = N.mlabel(e); seen[key] = (seen[key] || 0) + 1; });
      h += '<div class="card framed"><h2>Matches</h2><div class="tw"><table><thead><tr><th>Match</th><th>Pos</th><th>Pts</th><th>Cores</th><th>Golden</th><th>Station</th><th>Starburst</th><th>Fouls</th><th>Driver</th><th>Rating</th><th>Scout</th><th></th></tr></thead><tbody>';
      N.each(ms, function (e) {
        var c = N.calc(e);
        h += '<tr><td><b>' + esc(N.mlabel(e)) + '</b>' + (seen[N.mlabel(e)] > 1 ? '<span class="tag">2 scouts</span>' : '') + '</td><td>' + esc(e.pos) + '</td><td><b>' + c.est + '</b></td><td>' + c.cores + '</td><td>' + c.gold +
          '</td><td>' + esc(N.optLabel(N.END, N.num(e.end))) + (N.num(e.endx) ? ' (failed)' : '') + '</td><td>' + (N.num(e.sb) ? (e.sbt !== undefined && e.sbt !== '' ? N.mmss(e.sbt) : 'yes') : '-') +
          '</td><td>' + (c.foul ? c.foul : '-') + '</td><td>' + (N.num(e.drv) || '-') + '</td><td>' + (N.num(e.ovr) || '-') + '</td><td class="l">' + esc(e.scout) +
          '</td><td><button type="button" class="btn ghost small" data-act="edit" data-v="' + esc(e.id) + '">Edit</button></td></tr>';
      });
      h += '</tbody></table></div></div>';
    }
    var notes = '';
    N.each(ms, function (e) {
      var probs = [];
      N.each([['noshow', 'no show'], ['died', 'died'], ['tip', 'tipped'], ['broke', 'broke'], ['stuck', 'stuck']], function (p) { if (N.num(e[p[0]])) probs.push(p[1]); });
      if (e.n || probs.length) notes += '<div class="quote">' + (e.n ? esc(e.n) : '') + (probs.length ? ' <span class="tag bad">' + esc(probs.join(', ')) + '</span>' : '') + '<div class="meta">' + esc(N.mlabel(e)) + ' · ' + esc(e.scout) + '</div></div>';
    });
    if (notes) h += '<div class="card framed"><h2>Extra Comments</h2>' + notes + '</div>';
    N.each(t.pits.slice().sort(function (a, b) { return N.num(b.ts) - N.num(a.ts); }), function (p) {
      h += '<div class="card framed"><h2>Pit Visit</h2>' + pitHtml(p) + '<button type="button" class="btn ghost small" data-act="edit" data-v="' + esc(p.id) + '" style="margin-top:10px">Edit</button></div>';
    });
    if (!t.pits.length) h += '<div class="card framed mute">No pit visit yet.</div>';
    return h;
  }
  /* "Where it plays": every scout's drawing for this team added up into one map (the pen colour is only the
     scout's choice of ink, so all colours count the same). Red and Blue matches stay apart because the
     field is drawn the same way for both. Darker = it was there more often. */
  function mapCard(list) {
    var side = { R: { n: 0, A: N.hmZeros() }, B: { n: 0, A: N.hmZeros() } }, any = false;
    N.each(list, function (e) {
      if (!N.hmHas(e)) return;
      var s = String(e.pos || '').charAt(0) === 'R' ? side.R : side.B, L = N.hmLayers(e);
      s.n++; any = true;
      N.each(N.HM_COLORS, function (c) { for (var i = 0; i < L[c.k].length; i++) s.A[i] += L[c.k][i]; });
    });
    if (!any) return '';
    function one(s, name) {
      if (!s.n) return '<div><span class="lbl">' + name + ' · no maps</span></div>';
      var max = 0, i;
      for (i = 0; i < s.A.length; i++) if (s.A[i] > max) max = s.A[i];
      return '<div><span class="lbl">' + name + ' · ' + s.n + (s.n === 1 ? ' match' : ' matches') + '</span>' + N.hmView({ g: s.A }, max || 1, null) + '</div>';
    }
    return '<div class="card framed"><h2>Where It Plays</h2><div class="hmpair">' + one(side.R, 'On Red') + one(side.B, 'On Blue') + '</div>' +
      '<p class="mute small">Every scout’s drawing for this team added up, whatever pen colour they used. Darker tiles = it was there more often.</p></div>';
  }
  function pitHtml(p) {
    var h = '', groups = [], gv = {};
    N.each(N.PIT_FIELDS, function (f) {
      if (f.k === 'team' || f.k === 'scout' || f.k === 'n') return;
      var v = p[f.k];
      if (f.t === 'chk') { if (!gv[f.g]) { gv[f.g] = []; groups.push(f.g); } if (N.num(v)) gv[f.g].push(f.short); return; }
      if (v === undefined || v === '') return;
      if (f.t === 'rate') { if (N.num(v)) h += kv(f.l, v + '/5'); return; }
      h += kv(f.l, f.t === 'seg' ? N.optLabel(f.o, v) : String(v));
    });
    N.each(groups, function (g) { h += kv(g, gv[g].length ? gv[g].join(', ') : 'none'); });
    if (p.n) h += '<div class="quote">' + esc(p.n) + '</div>';
    return h + '<p class="mute small" style="margin-top:8px">By ' + esc(p.scout) + ' · ' + esc(N.when(N.num(p.ts))) + '</p>';
  }

  /* ---------- Pick list ---------- */
  function pickState() { return pickDirty ? 'Saving…' : 'Saved to the server'; }
  function picksHtml() {
    var P = D.picks, idx = teamIndex(), h = '<div class="card framed"><h2>Pick List</h2>' +
      '<p class="mute small">The order we would pick in at Squad Selection. The top 8 teams become Captains and pick 2 teams each: round 1 goes 1→8, round 2 goes 8→1.</p>' +
      '<div class="addrow"><input class="inp" id="pickin" type="number" inputmode="numeric" placeholder="Team #"><button type="button" class="btn small" data-act="pickAdd">Add</button><button type="button" class="btn ghost small" data-act="dnpAdd" style="margin-left:6px">No</button></div>' +
      '<p class="mute small" id="pickstate">' + pickState() + '</p>';
    if (P.list.length) {
      h += '<ol class="picks">';
      N.each(P.list, function (tm, i) {
        var s = idx[tm];
        h += '<li><span class="rank">' + (i + 1) + '</span><div class="grow"><b data-act="team" data-v="' + tm + '">Team ' + esc(tm) + '</b><div class="meta">' +
          (s && s.n ? N.fmt1(s.est) + ' pts avg · best ' + s.max + ' · ' + s.n + ' seen' + (s.sbt ? ' · STARBURST ' + N.mmss(s.sbt) : '') : 'no match data yet') + '</div></div>' +
          '<button type="button" class="btn ghost small" data-act="pickMove" data-v="' + i + ':-1">↑</button><button type="button" class="btn ghost small" data-act="pickMove" data-v="' + i + ':1">↓</button>' +
          '<button type="button" class="btn danger small" data-act="pickRm" data-v="' + i + '">✕</button></li>';
      });
      h += '</ol>';
    } else h += '<p class="mute">Empty. Add teams here or from a team page.</p>';
    h += '</div><div class="card framed"><h2>Do Not Pick</h2>';
    if (P.dnp.length) { h += '<div class="chips">'; N.each(P.dnp, function (tm, i) { h += '<button type="button" class="chip bad on" data-act="dnpRm" data-v="' + i + '">' + esc(tm) + ' ✕</button>'; }); h += '</div>'; }
    else h += '<p class="mute">Nobody yet.</p>';
    var sug = teams().filter(function (t) { return t.n && inList(P.list, t.team) < 0 && inList(P.dnp, t.team) < 0; }).sort(function (a, b) { return b.est - a.est; }).slice(0, 12);
    h += '</div>' + (sug.length ? '<div class="card framed"><h2>Best Not on the List</h2><p class="mute small">By average points. Tap to add.</p><div class="chips">' +
      sug.map(function (t) { return '<button type="button" class="chip" data-act="pickAddT" data-v="' + t.team + '">+ ' + t.team + ' · ' + N.fmt1(t.est) + '</button>'; }).join('') + '</div></div>' : '');
    return h;
  }
  function savePicks() {
    pickDirty = true; N.setText('pickstate', pickState());
    clearTimeout(pickT);
    pickT = setTimeout(function () {
      N.api('setPicks', { token: N.adminTok(), picks: D.picks }, function (err) {
        pickDirty = !!err; N.setText('pickstate', err ? 'Not saved: ' + err.msg : pickState());
        if (err) adminErr(err);
      });
    }, 500);
  }
  function addPick(tm, dnp) {
    tm = N.num(tm); if (!(tm >= 1 && tm <= 99999)) { N.toast('Type a team number.'); return; }
    var P = D.picks, a = dnp ? P.dnp : P.list, b = dnp ? P.list : P.dnp, i = inList(b, tm);
    if (i >= 0) b.splice(i, 1);
    if (inList(a, tm) < 0) a.push(tm);
    savePicks(); render();
  }

  /* ---------- Entries + editor ---------- */
  function entriesHtml() {
    return '<div class="tabs"><button type="button" class="pill' + (ef.type === 'match' ? ' on' : '') + '" data-act="etype" data-v="match">Match</button><button type="button" class="pill' + (ef.type === 'pit' ? ' on' : '') + '" data-act="etype" data-v="pit">Pit</button></div>' +
      '<div class="card framed"><div class="addrow"><input class="inp" data-q="1" type="number" inputmode="numeric" placeholder="Filter by team #" value="' + esc(ef.q) + '"></div>' +
      '<label class="show"><input type="checkbox" id="showdel"' + (ef.del ? ' checked' : '') + '> Show deleted</label><ul class="list" id="entrylist">' + entryList() + '</ul></div>';
  }
  function entryList() {
    var out = [], q = N.trim(ef.q);
    N.each(D[ef.type], function (e) { if ((ef.del || !N.num(e.del)) && (!q || String(e.team).indexOf(q) === 0)) out.push(e); });
    out.sort(function (a, b) { return N.num(b.ts) - N.num(a.ts); });
    if (!out.length) return '<li class="item mute">No entries.</li>';
    return out.map(function (e) {
      return '<li class="item' + (N.num(e.del) ? ' deleted' : '') + '"><div class="grow"><b>' + esc(N.elabel(e)) + '</b>' + (e.type === 'match' ? ' · ' + N.calc(e).est + ' pts' : '') +
        '<div class="meta">' + esc(e.scout || '?') + ' · ' + esc(N.when(N.num(e.ts))) + (N.num(e.del) ? ' · deleted' : '') + '</div></div>' +
        '<button type="button" class="btn ghost small" data-act="edit" data-v="' + esc(e.id) + '">Edit</button></li>';
    }).join('');
  }
  function findEntry(id) { var r = null; N.each(D.match.concat(D.pit), function (e) { if (e.id === id) r = e; }); return r; }
  function editField(f, e) {
    var v = e[f.k], h = '<span class="lbl">' + esc(f.l) + '</span>';
    if (f.t === 'seg' || f.t === 'chk') {
      var opts = f.t === 'chk' ? [{ v: 1, l: 'Yes' }, { v: 0, l: 'No' }] : f.o, cur = f.t === 'chk' ? N.num(v) : v;
      h += '<div class="choices">';
      N.each(opts, function (o, i) { h += '<button type="button" class="choice' + (o.c ? ' ' + o.c : '') + (cur !== undefined && String(cur) === String(o.v) ? ' on' : '') + '" data-act="eset" data-v="' + f.k + ':' + i + '">' + esc(o.l) + '</button>'; });
      return h + '</div>';
    }
    if (f.t === 'rate') {
      h += '<div class="rate">';
      for (var r = 1; r <= 5; r++) h += '<button type="button" class="choice' + (N.num(v) >= r ? ' on' : '') + '" data-act="erate" data-v="' + f.k + ':' + r + '">' + r + '</button>';
      return h + '</div>';
    }
    if (f.t === 'heat') {
      if (f.k !== 'hmg') return '';
      h = '<span class="lbl">Where it played (map)</span>';
      if (!N.hmHas(e)) return h + '<p class="mute small">No map drawn.</p>';
      return h + '<div class="hmmini">' + N.hmView(N.hmLayers(e), 0, null) + '</div><button type="button" class="btn ghost small" data-act="hmclearEdit" style="margin-top:8px">Remove map</button>';
    }
    if (f.t === 'text') return h + '<textarea class="inp" data-ek="' + f.k + '">' + esc(v || '') + '</textarea>';
    if (f.t === 'str') return h + '<input class="inp" type="text" data-ek="' + f.k + '" value="' + esc(v || '') + '">';
    return h + '<input class="inp" type="number" inputmode="numeric" data-ek="' + f.k + '" data-num="1" value="' + esc(v === undefined ? '' : v) + '">';
  }
  function editHtml() {
    var e = edit, F = N.fieldsOf(e.type), h = '<p class="kicker">War Room · edit entry</p><h1>' + esc(N.elabel(e)) + '</h1><div class="card framed editgrid">';
    N.each(F, function (f) { h += '<div id="ef-' + f.k + '">' + editField(f, e) + '</div>'; });
    h += (e.log ? '<p class="mute small" style="margin-top:14px">Tap log (seconds:action): ' + esc(e.log) + '</p>' : '') + '</div><p class="err" id="err"></p><div class="btnrow">' +
      '<button type="button" class="btn" id="savebtn" data-act="saveEdit">Save changes</button><button type="button" class="btn ghost" data-act="cancelEdit">Cancel</button>' +
      (N.num(e.del) ? '<button type="button" class="btn ghost" data-act="restore">Restore entry</button>' : '<button type="button" class="btn danger" data-act="del">Delete entry</button>') + '</div>';
    return h;
  }
  function pushUpdate(e, done) {
    N.api('update', { token: N.adminTok(), entry: e }, function (err) {
      if (err) { adminErr(err); done(false); return; }
      var list = D[e.type], hit = false;
      for (var i = 0; i < list.length; i++) if (list[i].id === e.id) { list[i] = e; hit = true; }
      if (!hit) list.push(e);
      done(true);
    });
  }
  function fieldOf(type, k) { var r = null; N.each(N.fieldsOf(type), function (f) { if (f.k === k) r = f; }); return r; }

  /* ---------- Tools ---------- */
  var MT_KEYS = ['X', 'Q', 'QF', 'SF', 'F'];
  function schedText(s) {
    var keys = [];
    for (var k in s) if (s.hasOwnProperty(k)) keys.push(k);
    keys.sort(function (a, b) {
      var ma = /^([A-Z]+)(\d+)$/.exec(a) || ['', 'Q', '0'], mb = /^([A-Z]+)(\d+)$/.exec(b) || ['', 'Q', '0'];
      return MT_KEYS.indexOf(ma[1]) - MT_KEYS.indexOf(mb[1]) || N.num(ma[2]) - N.num(mb[2]);
    });
    return keys.map(function (k) { var m = /^([A-Z]+)(\d+)$/.exec(k); return (m ? m[1] + N.pad2(N.num(m[2])) : k) + ' ' + s[k].join(' '); }).join('\n');
  }
  function parseSchedule(text) {
    var out = {}, n = 0, bad = [];
    N.each(String(text).split(/\r?\n/), function (line) {
      line = N.trim(line); if (!line) return;
      var m = /^(QF|SF|Q|F|X)?[\s#\-]*0*(\d{1,3})(?!\d)/i.exec(line);
      if (!m) { bad.push(line); return; }
      var nums = [];
      N.each(line.slice(m[0].length).split(/[\s,;|\t]+/), function (tk) {
        if (!tk || tk.indexOf(':') >= 0 || /^(am|pm)$/i.test(tk)) return;
        tk = tk.replace(/^#/, '');
        if (/^\d{1,5}$/.test(tk)) nums.push(N.num(tk));
      });
      if (nums.length < 4) { bad.push(line); return; }
      out[(m[1] || 'Q').toUpperCase() + N.num(m[2])] = nums.slice(-4); n++;
    });
    return { sched: out, n: n, bad: bad };
  }
  function toolsHtml() {
    return '<div class="grid2"><div class="card framed"><h2>Export</h2><p class="mute small">Spreadsheet files (CSV) for Excel or Google Sheets. Deleted entries are left out. Keep a copy: Import CSV can put the entries back.</p>' +
      '<div class="btnrow"><button type="button" class="btn small" data-act="csv" data-v="match">Match CSV</button><button type="button" class="btn small" data-act="csv" data-v="pit">Pit CSV</button></div></div>' +
      '<div class="card framed"><h2>Import Codes</h2><p class="mute small">Paste the codes scouts shared from Your Entries (they start with NRL26:). Codes already saved are skipped.</p>' +
      '<textarea class="inp mono" id="importbox" rows="4" placeholder="NRL26:..."></textarea><button type="button" class="btn small" id="importbtn" data-act="import" style="margin-top:10px">Import</button><p class="mute small" id="importmsg"></p></div></div>' +
      csvCard() +
      '<div class="card framed"><h2>Match Schedule</h2><p class="mute small">One match per line: the match number, then the 4 teams in R1 R2 B1 B2 order. Rows copied from the NRL Championship Portal work, e.g. <code>Q01 11:00 AM #159 #127 #181 #288</code>. ' +
      'Playoffs: <code>QF1</code>, <code>SF2</code>, <code>F1</code>. Scouts then get the team filled in when they pick match + robot.</p>' +
      '<textarea class="inp mono" id="schedbox" rows="10">' + esc(schedText(D.schedule)) + '</textarea><button type="button" class="btn small" id="schedbtn" data-act="schedSave" style="margin-top:10px">Save schedule</button><p class="mute small" id="schedmsg"></p></div>' +
      '<div class="card framed"><h2>About</h2><p class="mute small">Server: ' + esc(N.API) + '<br>Data loaded ' + esc(N.when(D.at)) + '. Match points use the nationals values from the Game Manual.</p></div>' +
      '<div class="card framed wipezone"><h2>Wipe All Data</h2><p class="mute small">Deletes every match entry, every pit entry and the pick list from the server, for everyone. ' +
      'Use it to clear out test data before the event. The match schedule stays. Download the CSVs first: Import CSV can put the entries back (not the pick list).</p><button type="button" class="btn danger small" data-act="wipeOpen">Wipe all data…</button></div>';
  }

  /* Wipe all data: the admin password again + a tick box. The red button only works once the box is ticked. */
  function wipeDialog() {
    var el = document.createElement('div'), busy = false;
    el.className = 'modal';
    el.innerHTML = '<div class="card"><h2>Wipe All Data?</h2>' +
      '<p class="askq">This deletes <b>' + D.match.length + ' match ' + (D.match.length === 1 ? 'entry' : 'entries') + '</b>, <b>' + D.pit.length + ' pit ' + (D.pit.length === 1 ? 'entry' : 'entries') + '</b> and the pick list, for every phone and laptop.</p>' +
      '<p class="mute small">Download the CSVs first if you might need them: Tools → Import CSV can put the entries back (not the pick list). The match schedule stays.</p>' +
      '<span class="lbl">Admin password</span><input id="wipepw" class="inp" type="password" placeholder="Admin password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' +
      '<label class="show"><input type="checkbox" id="wipeok"> I understand everything will be deleted</label><p class="err" id="wipeerr"></p>' +
      '<div class="askrow"><button type="button" class="btn ghost" data-no="1">Cancel</button><button type="button" class="btn wipe" id="wipebtn" disabled>Delete everything</button></div></div>';
    function box() { return N.$('wipeok'); }
    function sync() { var b = N.$('wipebtn'); if (b && !busy) b.disabled = !box().checked; }
    function close() { if (!busy && el.parentNode) el.parentNode.removeChild(el); }
    function go() {
      if (busy || !box().checked) return;
      var pw = N.trim(N.$('wipepw').value);
      if (!pw) { N.setText('wipeerr', 'Type the admin password.'); N.$('wipepw').focus(); return; }
      busy = true; N.setText('wipeerr', ''); N.busy('wipebtn', true, 'Deleting…');
      N.api('wipe', { token: N.adminTok(), password: pw }, function (err, r) {
        busy = false;
        if (err) {
          N.busy('wipebtn', false, 'Delete everything'); sync();
          if (err.code === 'auth' || err.code === 'admin') { close(); adminErr(err); return; }
          N.setText('wipeerr', err.code === 'badpw' ? 'That password is not right.' : err.msg + (err.net ? ' Check the internet.' : ''));
          return;
        }
        close();
        D = null; view = 'rank'; render(); window.scrollTo(0, 0);
        N.toast('Wiped: ' + N.num(r.match) + ' match and ' + N.num(r.pit) + ' pit entries deleted.');
      });
    }
    el.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t === el || (t.getAttribute && t.getAttribute('data-no'))) { close(); return; }
      if (t.id === 'wipebtn') go();
      sync();
    }, false);
    el.addEventListener('change', sync, false);
    el.addEventListener('keydown', function (ev) { if (ev.keyCode === 13 && ev.target && ev.target.id === 'wipepw') go(); }, false);
    document.body.appendChild(el);
    sync();
    N.$('wipepw').focus();
  }
  function csvCell(v) { var s = String(v === undefined || v === null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  /* Map tiles for the CSV as "column+row:times", columns A-L left to right, rows 1-12 top (Red side) to bottom. */
  function heatCells(v) {
    if (!v) return '';
    var a = N.hmDecode(v), out = [], i, n = N.HM_N;
    for (i = 0; i < a.length; i++) if (a[i]) out.push('ABCDEFGHIJKL'.charAt(i % n) + (Math.floor(i / n) + 1) + ':' + a[i]);
    return out.join(' ');
  }
  function csv(type) {
    var F = N.fieldsOf(type), head = [], rows = [];
    N.each(F, function (f) { head.push(f.l); });
    if (type === 'match') head.push('Points (this robot)', 'Cores', 'Golden cores', 'Star Pole points', 'Level Up points', 'Foul points given', 'Cycle time (s)', 'Tap log');
    head.push('Saved at', 'Entry id');
    var list = live(D[type]).slice().sort(function (a, b) { return N.num(a.team) - N.num(b.team) || N.num(a.match) - N.num(b.match); });
    N.each(list, function (e) {
      var r = [];
      N.each(F, function (f) { var v = e[f.k]; r.push(f.t === 'seg' ? (v === undefined ? '' : N.optLabel(f.o, v)) : f.t === 'chk' ? (N.num(v) ? 'Yes' : '') : f.t === 'heat' ? heatCells(v) : (v === undefined ? '' : v)); });
      if (type === 'match') { var c = N.calc(e); r.push(c.est, c.cores, c.gold, c.star, c.lvl, c.foul, c.cycle ? Math.round(c.cycle) : '', e.log || ''); }
      r.push(N.num(e.ts) ? new Date(N.num(e.ts)).toISOString() : '', e.id);
      rows.push(r);
    });
    return [head].concat(rows).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  }
  function download(name, text) {
    try {
      var blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }), url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
      N.toast('Downloading ' + name);
    } catch (e) { N.modal(name, '<textarea class="inp mono" rows="10" readonly>' + esc(text) + '</textarea>'); }
  }
  function importBatches(entries, done, acc, prog) {
    acc = acc || { saved: 0, dup: 0, bad: 0 };
    if (!entries.length) { done(null, acc); return; }
    N.api('submit', { token: N.adminTok(), entries: entries.slice(0, 50) }, function (err, r) {
      if (err) { done(err, acc); return; }
      acc.saved += (r.saved || []).length; acc.dup += (r.dup || []).length; acc.bad += (r.bad || []).length;
      if (prog) prog(acc);
      importBatches(entries.slice(50), done, acc, prog);
    });
  }

  /* ---------- Import CSV ----------
     Takes the Match / Pit CSVs from Export (to put back wiped or lost entries) or a sheet filled in by hand
     (lots of entries fast). Columns are found by their Export name or the short field name (hp, pos, ...), in any
     order. A row without an Entry id gets one made from what is in it, so importing the same file twice adds nothing. */
  var imp = null, impMsg = '', impBad = false, impBusy = false, dragN = 0;
  var CSV_EXTRA = { 'tap log': 'log', log: 'log', 'saved at': 'ts', ts: 'ts', 'entry id': 'id', id: 'id' };
  var CSV_QUIET = ['points (this robot)', 'cores', 'golden cores', 'star pole points', 'level up points', 'foul points given', 'cycle time (s)', 'type', 'v', 'rcv', 'upd', 'del'];
  var CSV_SHARED = { team: 1, scout: 1, n: 1, end: 1, ovr: 1 };   // in both match and pit entries
  var CSV_YES = { yes: 1, y: 1, 'true': 1, '1': 1, x: 1, '✓': 1, '✔': 1 }, CSV_NO = { no: 1, n: 1, 'false': 1, '0': 1 };

  function hkey(s) { return N.trim(s).toLowerCase().replace(/\s+/g, ' '); }
  function nOf(s, ch) { return String(s).split(ch).length - 1; }
  function parseCsv(text) {
    var first = text.split(/\r?\n/, 1)[0], sep = nOf(first, ';') > nOf(first, ',') ? ';' : ',';
    if (nOf(first, '\t') > nOf(first, sep)) sep = '\t';
    var rows = [], row = [], cell = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text.charAt(i);
      if (q) {
        if (c !== '"') cell += c;
        else if (text.charAt(i + 1) === '"') { cell += '"'; i++; }
        else q = false;
      } else if (c === '"' && cell === '') q = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\r' || c === '\n') {
        if (c === '\r' && text.charAt(i + 1) === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function colMap(type) { var m = {}; N.each(N.fieldsOf(type), function (f) { m[hkey(f.k)] = f; m[hkey(f.l)] = f; }); return m; }
  function csvType(head) {
    var best = '', top = 0, tie = false;
    N.each(['match', 'pit'], function (t) {
      var m = colMap(t), n = 0;
      N.each(head, function (h) { var f = m[hkey(h)]; if (f && !CSV_SHARED[f.k]) n++; });
      if (n > top) { top = n; best = t; tie = false; } else if (n && n === top) tie = true;
    });
    return tie ? '' : best;
  }
  function whole(s) { s = String(s).replace(/\.0+$/, ''); return /^\d+$/.test(s) ? parseInt(s, 10) : null; }
  function heatVal(s) {
    var G = N.HM_N, a = N.hmZeros(), bad = '';
    if (s.length === G * G && /^\d+$/.test(s)) return { v: N.hmEncode(N.hmDecode(s)) || undefined };
    N.each(s.split(/[\s,;]+/), function (tk) {
      if (!tk || bad) return;
      var m = /^([A-Za-z])(\d{1,2}):(\d)$/.exec(tk), col = m ? 'ABCDEFGHIJKL'.indexOf(m[1].toUpperCase()) : -1, row = m ? N.num(m[2]) : 0;
      if (col < 0 || col >= G || row < 1 || row > G) { bad = tk; return; }
      a[(row - 1) * G + col] = N.num(m[3]);
    });
    return bad ? { err: 'tiles look like A1:2 (column A, row 1, painted twice)' } : { v: N.hmEncode(a) || undefined };
  }
  /* One cell -> { v: stored value } (v undefined = leave it out) or { err: what to write instead } */
  function csvVal(f, s) {
    var low = hkey(s), n, m, i, lo, hi;
    if (f.t === 'text' || f.t === 'str') return { v: s };
    if (f.t === 'heat') return heatVal(s);
    if (f.t === 'chk') return CSV_YES.hasOwnProperty(low) ? { v: 1 } : CSV_NO.hasOwnProperty(low) ? { v: 0 } : { err: 'use Yes or No' };
    if (f.t === 'seg') {
      for (i = 0; i < f.o.length; i++) if (hkey(f.o[i].l) === low || hkey(f.o[i].v) === low) return { v: f.o[i].v };
      return { err: 'use ' + f.o.map(function (o) { return o.l; }).join(', ') };
    }
    if (f.t === 'rate') {
      for (i = 0; i < N.RATE_WORD.length; i++) if (hkey(N.RATE_WORD[i]) === low) return { v: i };
      n = whole(s);
      return n !== null && n <= 5 ? { v: n } : { err: 'use 0 to 5' };
    }
    if (f.k === 'sbt' && (m = /^(\d{1,2}):(\d\d)(:00)?$/.exec(s))) return { v: N.num(m[1]) * 60 + N.num(m[2]) };   // 1:30 (Excel makes it 1:30:00)
    lo = f.k === 'team' || f.k === 'match' ? 1 : 0;
    hi = f.k === 'match' ? 999 : f.t === 'count' ? 99 : 99999;
    n = whole(s);
    return n !== null && n >= lo && n <= hi ? { v: n } : { err: 'use a whole number from ' + lo + ' to ' + hi };
  }
  function rowHash(e) {
    var keys = [], s = '', h1 = 0x811c9dc5, h2 = 5381, i, c, k;
    for (k in e) if (e.hasOwnProperty(k)) keys.push(k);
    keys.sort();
    N.each(keys, function (key) { s += key + '=' + e[key] + '|'; });
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      h1 ^= c; h1 = (h1 + (h1 << 1) + (h1 << 4) + (h1 << 7) + (h1 << 8) + (h1 << 24)) >>> 0;   // FNV-1a
      h2 = ((h2 << 5) + h2 + c) >>> 0;                                                         // djb2
    }
    return h1.toString(36) + '-' + h2.toString(36);
  }
  function csvRow(type, cols, cells) {
    var e = { type: type, v: 2 }, errs = [], errK = {}, id = '', ts = 0, j, c, s, r;
    for (j = 0; j < cols.length; j++) {
      c = cols[j]; s = N.trim(cells[j]);
      if (!c || s === '') continue;
      if (/^'[=+\-@]/.test(s)) s = s.slice(1);   // Export puts ' before = + - @ so spreadsheets do not run them
      if (c.k === 'id') { if (/^[A-Za-z0-9_-]{6,40}$/.test(s)) id = s; }
      else if (c.k === 'ts') { ts = Date.parse(s); if (isNaN(ts)) ts = /^\d{12,14}$/.test(s) ? parseInt(s, 10) : 0; }
      else if (c.k === 'log') e.log = s;
      else {
        r = csvVal(c.f, s);
        if (r.err) { errK[c.k] = 1; errs.push(c.f.l + ' "' + (s.length > 24 ? s.slice(0, 24) + '…' : s) + '": ' + r.err); }
        else if (r.v !== undefined) e[c.k] = r.v;
      }
    }
    if (!e.team && !errK.team) errs.push('no Team #');
    if (type === 'match') {
      if (!e.match && !errK.match) errs.push('no Match #');
      if (!e.pos && !errK.pos) errs.push('no Position (R1, R2, B1 or B2)');
    }
    if (errs.length) return { errs: errs };
    if (type === 'match' && !e.mtype) e.mtype = 'Q';
    if (!e.scout) e.scout = 'CSV import';
    e.id = id || 'csv' + rowHash(e);
    e.ts = ts > 0 ? ts : Date.now();
    return { e: e };
  }
  function csvLoad(name, text) {
    text = String(text).replace(/^﻿/, '');
    if (text.indexOf('\u0000') >= 0) { csvFail('"' + name + '" is not a CSV file.'); return; }
    var rows = parseCsv(text), hi = -1, i, r;
    for (i = 0; i < rows.length; i++) if (N.trim(rows[i].join(''))) { hi = i; break; }
    if (hi < 0) { csvFail('"' + name + '" is empty.'); return; }
    var head = rows[hi], type = csvType(head);
    if (!type) { csvFail('Could not tell if "' + name + '" has match or pit entries. Its first row needs the column names, like the Match CSV or Pit CSV from Export or a template.'); return; }
    var map = colMap(type), cols = [], ignored = [], hasTeam = false;
    N.each(head, function (h) {
      var k = hkey(h), f = map[k];
      if (f) { cols.push({ k: f.k, f: f }); if (f.k === 'team') hasTeam = true; }
      else if (CSV_EXTRA[k]) cols.push({ k: CSV_EXTRA[k] });
      else { cols.push(null); if (k && CSV_QUIET.indexOf(k) < 0) ignored.push(N.trim(h)); }
    });
    if (!hasTeam) { csvFail('"' + name + '" has no Team # column.'); return; }
    var ready = [], probs = [], seen = {}, rep = 0, n = 0;
    for (i = hi + 1; i < rows.length; i++) {
      if (!N.trim(rows[i].join(''))) continue;
      n++;
      r = csvRow(type, cols, rows[i]);
      if (r.errs) probs.push('Row ' + (i + 1) + ': ' + r.errs.join('; '));
      else if (seen[r.e.id]) rep++;
      else { seen[r.e.id] = 1; ready.push(r.e); }
    }
    if (!n) { csvFail('"' + name + '" has the column names but no rows under them.'); return; }
    imp = { name: name, type: type, n: n, ready: ready, probs: probs, ignored: ignored, rep: rep };
    impMsg = ''; impBad = false; paintCsv();
  }
  function csvFail(m) { imp = null; impMsg = m; impBad = true; paintCsv(); }
  function readCsvFile(file) {
    if (!file || impBusy) return;
    var name = file.name || 'file';
    if (/\.(xlsx?|xlsm|ods|numbers)$/i.test(name)) { csvFail('"' + name + '" is a spreadsheet, not a CSV. Save it as CSV first: Excel: Save As, CSV UTF-8. Google Sheets: File, Download, CSV.'); return; }
    if (file.size > 3000000) { csvFail('"' + name + '" is too big for a scouting CSV. Is it the right file?'); return; }
    function read(enc) {
      var fr = new FileReader();
      fr.onload = function () {
        var text = String(fr.result || '');
        if (enc === 'utf-8' && text.indexOf('�') >= 0) { read('windows-1252'); return; }   // Excel's plain "CSV" is not UTF-8
        csvLoad(name, text);
      };
      fr.onerror = function () { csvFail('"' + name + '" could not be read.'); };
      fr.readAsText(file, enc);
    }
    read('utf-8');
  }
  /* Redraw just the Import CSV card (keeps whatever is typed in the other boxes); from another tab, open Tools. */
  function paintCsv() {
    var c = N.$('csvcard');
    if (view === 'tools' && c) { c.outerHTML = csvCard(); return; }
    view = 'tools'; render();
    c = N.$('csvcard'); if (c && c.scrollIntoView) c.scrollIntoView();
  }
  function csvCard() {
    var h = '<div class="card framed" id="csvcard"><h2>Import CSV</h2>', R, P;
    if (imp) {
      R = imp.ready.length; P = imp.probs.length;
      h += '<p><b>' + esc(imp.name) + '</b><br><span class="mute small">' + (imp.type === 'pit' ? 'Pit' : 'Match') + ' entries · ' + imp.n + ' row' + (imp.n === 1 ? '' : 's') + '</span></p>' +
        kv('Ready to import', R) + (imp.rep ? kv('Same row twice (left out)', imp.rep) : '') + (P ? kv('Rows with a problem (left out)', P) : '');
      if (P) {
        h += '<ul class="csvprob small">';
        N.each(imp.probs.slice(0, 8), function (p) { h += '<li>' + esc(p) + '</li>'; });
        h += (P > 8 ? '<li>…and ' + (P - 8) + ' more</li>' : '') + '</ul>';
      }
      if (imp.ignored.length) h += '<p class="mute small">Columns not used: ' + esc(imp.ignored.slice(0, 6).join(', ')) + (imp.ignored.length > 6 ? ' and ' + (imp.ignored.length - 6) + ' more' : '') + '.</p>';
      h += '<p class="mute small">Entries already on the server are skipped' + (P ? ', so you can fix those rows and drop the whole file in again.' : '.') + '</p><div class="btnrow">' +
        (R ? '<button type="button" class="btn small" id="csvgo" data-act="csvGo">Import ' + R + ' ' + (R === 1 ? 'entry' : 'entries') + '</button>' : '') +
        '<button type="button" class="btn ghost small" data-act="csvCancel">' + (R ? 'Cancel' : 'Choose another file') + '</button></div><p class="mute small" id="csvprog"></p>';
    } else {
      h += '<p class="mute small">Bring entries back after a wipe, or add lots at once from a spreadsheet: drop in a Match or Pit CSV from Export, or a filled-in template. ' +
        'Rows already on the server are skipped, so a file can go in twice. Deleted one entry by mistake? Use Entries → Show deleted.</p>' +
        '<label class="dropzone" id="dropzone" for="csvfile"><input type="file" id="csvfile" accept=".csv,.tsv,.txt,text/csv,text/comma-separated-values,text/plain,application/vnd.ms-excel">' +
        '<b>Drop a CSV file here</b><span>or tap to choose one</span></label>' +
        '<div class="btnrow" style="margin-top:10px"><button type="button" class="btn ghost small" data-act="csvTpl" data-v="match">Match template</button><button type="button" class="btn ghost small" data-act="csvTpl" data-v="pit">Pit template</button></div>';
    }
    if (impMsg) h += '<p class="small ' + (impBad ? 'err' : 'okmsg') + '">' + esc(impMsg) + '</p>';
    return h + '</div>';
  }
  function hasFiles(ev) {
    var t = ev.dataTransfer && ev.dataTransfer.types, i;
    for (i = 0; t && i < t.length; i++) if (t[i] === 'Files') return true;
    return false;
  }
  function dropGlow(on) { var z = N.$('dropzone'); if (z) z.className = 'dropzone' + (on ? ' over' : ''); }

  /* ---------- actions ---------- */
  var ACT = {
    login: function () {
      var pw = N.trim(N.$('admpw').value);
      if (!pw) { N.setText('admerr', 'Type the admin password.'); return; }
      N.busy('admbtn', true, 'Checking…');
      N.api('login', { key: pw }, function (err, r) {
        N.busy('admbtn', false, 'Open the War Room');
        if (err) { N.setText('admerr', err.net ? 'No connection to the server.' : (err.code === 'badkey' ? 'That password is not right.' : err.msg)); return; }
        if (!r.adminToken) { N.setText('admerr', 'That is the scouting key. The War Room needs the admin password.'); return; }
        N.keepTokens(r); msg = ''; D = null; view = 'rank'; render();
      });
    },
    lockadmin: function () { N.forget(true); D = null; msg = 'War Room locked.'; render(); },
    reload: function () { D = null; loadErr = ''; render(); },
    view: function (el, v) { view = v; impMsg = ''; render(); window.scrollTo(0, 0); },
    sort: function (el, k) { if (sort.k === k) sort.d = -sort.d; else { sort.k = k; sort.d = LOW_GOOD[k] ? 1 : -1; } render(); },
    team: function (el, t) { team = N.num(t); view = 'team'; render(); window.scrollTo(0, 0); },
    pickToggle: function (el, t) { var i = inList(D.picks.list, t); if (i >= 0) { D.picks.list.splice(i, 1); savePicks(); render(); } else addPick(t, false); },
    dnpToggle: function (el, t) { var i = inList(D.picks.dnp, t); if (i >= 0) { D.picks.dnp.splice(i, 1); savePicks(); render(); } else addPick(t, true); },
    pickAdd: function () { addPick(N.$('pickin').value, false); },
    dnpAdd: function () { addPick(N.$('pickin').value, true); },
    pickAddT: function (el, t) { addPick(t, false); },
    pickMove: function (el, v) {
      var p = v.split(':'), i = N.num(p[0]), j = i + N.num(p[1]), L = D.picks.list;
      if (j < 0 || j >= L.length) return;
      var x = L[i]; L[i] = L[j]; L[j] = x; savePicks(); render();
    },
    pickRm: function (el, i) { D.picks.list.splice(N.num(i), 1); savePicks(); render(); },
    dnpRm: function (el, i) { D.picks.dnp.splice(N.num(i), 1); savePicks(); render(); },
    etype: function (el, t) { ef.type = t; render(); },
    edit: function (el, id) { var e = findEntry(id); if (!e) return; edit = N.copy(e); back = view; view = 'edit'; render(); window.scrollTo(0, 0); },
    hmclearEdit: function () {
      N.ask('Remove the map from this entry? It is gone once you press Save changes.', 'Remove', function () {
        N.each(N.HM_COLORS, function (c) { delete edit[c.f]; });
        var box = N.$('ef-hmg'); if (box) box.innerHTML = editField({ k: 'hmg', t: 'heat', l: '' }, edit);
      }, true);
    },
    eset: function (el, v) {
      var p = v.split(':'), f = fieldOf(edit.type, p[0]), opts = f.t === 'chk' ? [{ v: 1 }, { v: 0 }] : f.o;
      edit[f.k] = opts[N.num(p[1])].v; N.$('ef-' + f.k).innerHTML = editField(f, edit);
    },
    erate: function (el, v) { var p = v.split(':'), f = fieldOf(edit.type, p[0]), r = N.num(p[1]); edit[f.k] = N.num(edit[f.k]) === r ? 0 : r; N.$('ef-' + f.k).innerHTML = editField(f, edit); },
    cancelEdit: function () { edit = null; view = back; render(); },
    saveEdit: function () {
      var miss = [];
      N.each(N.fieldsOf(edit.type), function (f) { if (f.req && (edit[f.k] === undefined || edit[f.k] === '')) miss.push(f.l); });
      if (miss.length) { N.setText('err', 'Fill in: ' + miss.join(', ') + '.'); return; }
      var e = N.finalize(edit);
      N.busy('savebtn', true, 'Saving…');
      pushUpdate(e, function (ok) { if (ok) { edit = null; view = back; render(); N.toast('Saved'); } else N.busy('savebtn', false, 'Save changes'); });
    },
    del: function () {
      N.ask('Delete this entry? It stops counting, and you can bring it back from Entries → Show deleted.', 'Delete', function () {
        var e = N.finalize(edit); e.del = 1;
        pushUpdate(e, function (ok) { if (ok) { edit = null; view = back; render(); N.toast('Deleted'); } });
      }, true);
    },
    restore: function () { var e = N.finalize(edit); e.del = 0; pushUpdate(e, function (ok) { if (ok) { edit = null; view = back; render(); N.toast('Restored'); } }); },
    wipeOpen: function () { wipeDialog(); },
    csv: function (el, t) { download('nrl138-' + t + '-' + new Date().toISOString().slice(0, 10) + '.csv', csv(t)); },
    'import': function () {
      var r = N.readCodes(N.$('importbox').value);
      if (!r.entries.length) { N.setText('importmsg', r.found ? 'Those codes could not be read. Ask the scout to share them again.' : 'No codes found. They start with NRL26:'); return; }
      N.busy('importbtn', true, 'Importing…');
      importBatches(r.entries, function (err, acc) {
        N.busy('importbtn', false, 'Import');
        if (err) { adminErr(err); N.setText('importmsg', 'Stopped: ' + err.msg); return; }
        N.$('importbox').value = '';
        N.setText('importmsg', acc.saved + ' imported, ' + acc.dup + ' were already saved' + (acc.bad + r.bad ? ', ' + (acc.bad + r.bad) + ' could not be used' : '') + '. Reloading…');
        setTimeout(function () { D = null; view = 'tools'; render(); }, 900);
      });
    },
    csvGo: function () {
      if (!imp || impBusy || !imp.ready.length) return;
      var total = imp.ready.length;
      impBusy = true; N.busy('csvgo', true, 'Importing…'); N.setText('csvprog', 'Sending ' + total + '…');
      importBatches(imp.ready, function (err, acc) {
        impBusy = false;
        if (err) {
          if (err.code === 'auth' || err.code === 'admin') { imp = null; adminErr(err); return; }
          N.busy('csvgo', false, 'Try again');
          N.setText('csvprog', 'Stopped after ' + (acc.saved + acc.dup + acc.bad) + ' of ' + total + ': ' + err.msg + (err.net ? ' Check the internet,' : '') + ' then press Try again. Rows already saved are skipped.');
          return;
        }
        impMsg = 'Imported ' + acc.saved + (acc.dup ? ', skipped ' + acc.dup + ' already on the server' : '') + (acc.bad ? ', ' + acc.bad + ' refused by the server' : '') + '.';
        impBad = false; imp = null;
        N.toast(impMsg);
        D = null; view = 'tools'; render();
      }, null, function (acc) { N.setText('csvprog', 'Sent ' + (acc.saved + acc.dup + acc.bad) + ' of ' + total + '…'); });
    },
    csvCancel: function () { if (impBusy) return; imp = null; impMsg = ''; paintCsv(); },
    csvTpl: function (el, t) {
      var head = [];
      N.each(N.fieldsOf(t), function (f) { head.push(f.l); });
      download('nrl138-' + t + '-template.csv', head.map(csvCell).join(',') + '\r\n');
    },
    schedSave: function () {
      var text = N.$('schedbox').value, p = parseSchedule(text);
      if (!p.n && N.trim(text)) { N.setText('schedmsg', 'No matches found. Each line needs a match number and 4 team numbers.'); return; }
      if (!p.n && !arguments[2]) { N.ask('Clear the match schedule?', 'Clear it', function () { ACT.schedSave(null, null, true); }, true); return; }
      N.busy('schedbtn', true, 'Saving…');
      N.api('setSchedule', { token: N.adminTok(), schedule: p.sched }, function (err) {
        N.busy('schedbtn', false, 'Save schedule');
        if (err) { adminErr(err); return; }
        D.schedule = p.sched; N.set('nrl.sched', p.sched);
        N.setText('schedmsg', 'Saved ' + p.n + ' matches.' + (p.bad.length ? ' Skipped ' + p.bad.length + ' line(s): ' + p.bad.slice(0, 3).join(' | ') : ''));
      });
    }
  };

  function onInput(ev) {
    var t = ev.target; if (!t || !t.getAttribute) return;
    if (t.id === 'csvfile') { if (ev.type === 'change') { var file = t.files && t.files[0]; t.value = ''; readCsvFile(file); } return; }
    var k = t.getAttribute('data-ek');
    if (k && edit) { if (t.getAttribute('data-num')) { var n = parseInt(t.value, 10); if (isNaN(n)) delete edit[k]; else edit[k] = n; } else edit[k] = t.value; return; }
    if (t.getAttribute('data-q')) { ef.q = t.value; var box = N.$('entrylist'); if (box) box.innerHTML = entryList(); return; }
    if (t.id === 'showdel') { ef.del = t.checked; var b2 = N.$('entrylist'); if (b2) b2.innerHTML = entryList(); return; }
    if (t.id === 'showadm') { var pw = N.$('admpw'); if (pw) pw.type = t.checked ? 'text' : 'password'; }
  }

  N.boot(function () {
    app = N.$('app');
    if (!app._wired) {
      app._wired = 1;
      N.delegate(app, ACT);
      app.addEventListener('input', onInput, false);
      app.addEventListener('change', onInput, false);
      app.addEventListener('keydown', function (ev) {
        if (ev.keyCode !== 13 || !ev.target) return;
        if (ev.target.id === 'admpw') ACT.login(); else if (ev.target.id === 'pickin') ACT.pickAdd();
      }, false);
      /* A CSV dropped anywhere in the War Room goes to Tools → Import CSV (and the browser does not open it). */
      window.addEventListener('dragenter', function (ev) { if (hasFiles(ev)) { dragN++; dropGlow(true); } }, false);
      window.addEventListener('dragleave', function (ev) { if (hasFiles(ev) && --dragN <= 0) { dragN = 0; dropGlow(false); } }, false);
      window.addEventListener('dragover', function (ev) { if (hasFiles(ev)) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; } }, false);
      window.addEventListener('drop', function (ev) {
        if (!hasFiles(ev)) return;
        ev.preventDefault(); dragN = 0; dropGlow(false);
        if (!D || !N.adminTok()) { N.toast('Open the War Room first, then drop the CSV.'); return; }
        if (view === 'edit') { N.toast('Save or cancel the edit first.'); return; }
        var fs = ev.dataTransfer.files;
        if (fs.length > 1) N.toast('One file at a time: using ' + fs[0].name);
        readCsvFile(fs[0]);
      }, false);
    }
    render();
  });
})(window.NRL);
