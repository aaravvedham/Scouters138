/* Match scouting: Before the Buzzer (setup) -> Live (tap tiles while the clock runs) -> Debrief -> Saved. */
(function (N) {
  'use strict';
  var KEY = 'nrl.draft.match', M = null, timer = null, app = null, warned30 = false;

  /* ---------- the live tiles ---------- */
  var SECS = [
    { h: 'Cores', note: 'Tap every core it scores', tiles: [
      { k: 'hp', kind: 'count', t: 'High Pole', p: '+3 each', c: 'core' },
      { k: 'sp', kind: 'count', t: 'Star Pole', p: '+5 each', c: 'core' },
      { k: 'dz', kind: 'count', t: 'Drop Zone', p: '+1 each', c: 'core' },
      { k: 'miss', kind: 'count', t: 'Missed', p: 'dropped / fell off', c: 'miss' }] },
    { h: 'STARBURST & golden cores', note: 'Golden cores only after STARBURST', tiles: [
      { k: 'sb', kind: 'toggle', t: 'STARBURST', p: 'tap when the squad hits it', c: 'gold' },
      { k: 'vault', kind: 'toggle', t: 'Into the Vault', p: 'took golden cores', c: 'gold' },
      { k: 'gsp', kind: 'count', t: 'Golden on Star Pole', p: '+7 each', c: 'gold' },
      { k: 'gdz', kind: 'count', t: 'Golden in Drop Zone', p: '+3 each', c: 'gold' },
      { k: 'map', kind: 'count', t: 'Star Map finished', p: '+10 bonus', c: 'gold', max: 2 }] },
    { h: 'Payload', tiles: [
      { k: 'pay', kind: 'one', v: 2, t: 'Payload scored', p: 'in the Drop Zone' },
      { k: 'pay', kind: 'one', v: 1, t: 'Payload missed', p: 'tried, no score', c: 'bad' }] },
    { h: 'Level Up', lvl: true, note: 'Last 30 seconds', tiles: [
      { k: 'ap', kind: 'count', t: 'Apex Pole', p: '+9 each', c: 'core' },
      { k: 'endx', kind: 'toggle', t: 'Station failed', p: 'tried, did not stay on', c: 'bad' },
      { k: 'end', kind: 'one', v: 1, t: 'Engage', p: '+3', w3: 1 },
      { k: 'end', kind: 'one', v: 2, t: 'Dock', p: '+8', w3: 1 },
      { k: 'end', kind: 'one', v: 3, t: 'Balance', p: '+15', w3: 1 }] },
    { h: 'Defense & fouls', tiles: [
      { k: 'defp', kind: 'cycle', t: 'Playing defense', o: N.DEF },
      { k: 'defd', kind: 'toggle', t: 'Got defended', p: 'slowed down by them' },
      { k: 'minor', kind: 'count', t: 'Minor foul', p: '+3 to the other squad' },
      { k: 'major', kind: 'count', t: 'Major foul', p: '+15 to the other squad' },
      { k: 'card', kind: 'one', v: 1, t: 'Yellow card', p: '' },
      { k: 'card', kind: 'one', v: 2, t: 'Red card', p: '', c: 'bad' }] }
  ];
  var PROBLEMS = [{ k: 'noshow', l: 'No show' }, { k: 'died', l: 'Died / lost link' }, { k: 'tip', l: 'Tipped over' }, { k: 'broke', l: 'Broke / lost a part' }, { k: 'stuck', l: 'Got stuck' }];
  var TILES = [];
  N.each(SECS, function (s) { N.each(s.tiles, function (t) { t.id = TILES.length; TILES.push(t); }); });

  /* ---------- state ---------- */
  function fresh() {
    var last = N.get('nrl.last', {});
    var e = { id: N.uid(), type: 'match', v: 2, scout: N.get('nrl.scout', ''), mtype: last.mtype || 'Q', pos: last.pos || '',
      hp: 0, sp: 0, dz: 0, miss: 0, gsp: 0, gdz: 0, map: 0, ap: 0, minor: 0, major: 0, pay: 0, end: 0, defp: 0, card: 0 };
    if (last.match) e.match = last.match + 1;
    var st = N.schedTeam(e.mtype, e.match, e.pos); if (st) { e.team = st; e._auto = 1; }
    return { stage: 'setup', e: e, hist: [], log: [], clock: 0 };
  }
  function save() { N.set(KEY, M); }
  function elapsed() { return M.clock ? (Date.now() - M.clock) / 1000 : -1; }
  function autoTeam() {
    var e = M.e, st = N.schedTeam(e.mtype, e.match, e.pos);
    if (e.team && !e._auto) return false;
    if (st) { e.team = st; e._auto = 1; return true; }
    if (e._auto) { delete e.team; e._auto = 0; return true; }
    return false;
  }

  /* ---------- page ---------- */
  function render() {
    stopTimer();
    var s = M.stage;
    app.innerHTML = s === 'live' ? liveHtml() : s === 'debrief' ? debriefHtml() : s === 'done' ? doneHtml() : setupHtml();
    N.paint();
    if (s === 'live') { paintLive(); startTimer(); }
    if (s === 'debrief') initPad();
  }

  function choiceRow(k, opts, cur, extra) {
    var h = '<div class="choices">';
    N.each(opts, function (o, i) {
      h += '<button type="button" class="choice' + (o.c ? ' ' + o.c : '') + (extra ? ' ' + extra : '') + (String(cur) === String(o.v) ? ' on' : '') +
        '" data-act="set" data-k="' + k + '" data-i="' + i + '">' + N.esc(o.l) + '</button>';
    });
    return h + '</div>';
  }
  function rateRow(k, cur) {
    var h = '<div class="rate">';
    for (var r = 1; r <= 5; r++) h += '<button type="button" class="choice' + (N.num(cur) >= r ? ' on' : '') + '" data-act="rate" data-k="' + k + '" data-v="' + r + '">' + r + '</button>';
    return h + '</div><div class="ratewords"><span>Poor</span><span>' + N.RATE_WORD[N.num(cur)] + '</span><span>Great</span></div>';
  }

  function setupHtml() {
    var e = M.e, started = M.hist.length > 0;
    return N.bar('Match scouting') + '<div class="wrap">' +
      '<p class="kicker">Match scouting · step 1 of 3</p><h1>Before the Buzzer</h1>' +
      '<p class="lede">Pick the one robot you will watch for the whole match.</p>' +
      '<div class="card framed">' +
      '<span class="lbl">Match type</span>' + choiceRow('mtype', N.MTYPES, e.mtype) +
      '<span class="lbl">Match number</span><div class="stepper"><button type="button" data-act="step" data-v="-1">−</button>' +
      '<input class="inp big" id="in-match" data-k="match" type="number" inputmode="numeric" pattern="[0-9]*" value="' + N.esc(e.match || '') + '"><button type="button" class="plus" data-act="step" data-v="1">+</button></div>' +
      '<span class="lbl">Robot you are watching</span>' + choiceRow('pos', N.POS, e.pos, 'tall') +
      '<span class="lbl">Team number</span><input class="inp big" id="in-team" data-k="team" type="number" inputmode="numeric" pattern="[0-9]*" placeholder="e.g. 138" value="' + N.esc(e.team || '') + '">' +
      '<div class="note" id="autonote"' + (e._auto ? '' : ' hidden') + '>Filled in from the match schedule</div>' +
      '<span class="lbl">Your name</span><input class="inp" id="in-scout" data-k="scout" type="text" autocomplete="off" autocapitalize="words" spellcheck="false" value="' + N.esc(e.scout || '') + '">' +
      '<p class="err" id="err"></p>' +
      '<button type="button" class="btn block" data-act="ready">' + (started ? 'Back to the match' : 'Ready for the buzzer') + '</button>' +
      '</div>' +
      (started ? '<p class="center"><button type="button" class="linkbtn" data-act="restart">Throw this match away and start over</button></p>' : '') +
      '</div>';
  }

  function liveHtml() {
    var e = M.e, side = e.pos && e.pos.charAt(0) === 'B' ? 'blue' : 'red';
    var h = '<a class="strip js-status" href="sync.html"></a><div class="wrap">' +
      '<div class="livebar"><button type="button" class="clock" id="clock" data-act="clock"><b id="clockt">2:30</b><span id="clocks">Tap at buzzer</span></button>' +
      '<div class="who ' + side + '"><b>Team ' + N.esc(e.team) + '</b><span>' + N.esc(N.mlabel(e)) + ' · ' + N.esc(e.pos) + '</span></div>' +
      '<div class="score"><b id="pts">0</b><span>points</span></div></div>' +
      '<p class="phase" id="phase">Core scoring</p>';
    N.each(SECS, function (s) {
      h += '<div class="sec"' + (s.lvl ? ' id="lvlsec"' : '') + '><h3>' + N.esc(s.h) + '</h3>' + (s.note ? '<span class="mute">' + N.esc(s.note) + '</span>' : '') + '</div><div class="tiles">';
      N.each(s.tiles, function (t) { h += '<button type="button" class="tile" id="tile' + t.id + '" data-act="tap" data-v="' + t.id + '"></button>'; });
      h += '</div>';
    });
    h += '<div class="sec"><h3>Problems</h3></div><div class="chips">';
    N.each(PROBLEMS, function (p) { h += '<button type="button" class="chip bad" id="chip-' + p.k + '" data-act="prob" data-v="' + p.k + '">' + N.esc(p.l) + '</button>'; });
    h += '</div><div class="sec"><h3>Last taps</h3></div><div class="log" id="log"></div>' +
      '<p class="center"><button type="button" class="linkbtn" data-act="setup">Change match, robot or team</button></p></div>' +
      '<div class="dock"><div class="in"><button type="button" class="btn ghost" data-act="undo" id="undo">Undo</button>' +
      '<button type="button" class="btn" data-act="finish" id="finish">Match over</button></div></div>';
    return h;
  }

  function tileInner(t) {
    var e = M.e, v = e[t.k], on = false, cls = 'tile', p = t.p, n = '';
    if (t.kind === 'count') { n = '<span class="n' + (N.num(v) ? ' nz' : '') + '">' + N.num(v) + '</span>'; }
    else if (t.kind === 'toggle') { on = !!N.num(v); }
    else if (t.kind === 'one') { on = N.num(v) === t.v; }
    else if (t.kind === 'cycle') { on = N.num(v) > 0; p = N.optLabel(t.o, N.num(v)); }
    if (t.k === 'sb' && on) p = e.sbt !== undefined ? 'at ' + N.mmss(e.sbt) + ' into the match' : 'reached (no clock)';
    if (t.c) cls += ' ' + t.c;
    if (t.w3) cls += ' w3';
    if (on) cls += ' on';
    var lvlNow = elapsed() >= N.MATCH_SECS - N.LEVELUP_SECS;
    if (lvlNow && (t.k === 'ap' || t.k === 'end' || t.k === 'endx')) cls += ' hot';
    if ((t.k === 'gsp' || t.k === 'gdz' || t.k === 'map') && !N.num(e.sb) && !N.num(v)) cls += ' dim';
    return { cls: cls, html: '<span class="t">' + N.esc(t.t) + '</span><span class="p">' + N.esc(p) + '</span>' + n };
  }

  function paintLive() {
    N.each(TILES, function (t) { var el = N.$('tile' + t.id); if (!el) return; var x = tileInner(t); el.className = x.cls; el.innerHTML = x.html; });
    N.each(PROBLEMS, function (p) { var el = N.$('chip-' + p.k); if (el) el.className = 'chip bad' + (N.num(M.e[p.k]) ? ' on' : ''); });
    N.setText('pts', N.calc(M.e).est);
    var log = N.$('log');
    if (log) {
      var rows = [];
      for (var i = M.hist.length - 1; i >= 0 && rows.length < 6; i--) { var hh = M.hist[i]; rows.push((hh.t >= 0 ? '<b>' + N.mmss(hh.t) + '</b> ' : '') + N.esc(hh.label)); }
      log.innerHTML = rows.length ? rows.join(' · ') : 'Nothing yet. Start the clock at the buzzer, then tap as it scores.';
    }
    N.busy('undo', !M.hist.length);
    tick();
  }

  function tick() {
    var el = N.$('clock'); if (!el) return;
    var s = elapsed(), left = N.MATCH_SECS - s, ph = N.$('phase');
    if (s < 0) { el.className = 'clock'; N.setText('clockt', '2:30'); N.setText('clocks', 'Tap at buzzer'); if (ph) { ph.className = 'phase'; ph.textContent = 'Clock not started'; } return; }
    if (left <= 0) {
      el.className = 'clock over'; N.setText('clockt', '0:00'); N.setText('clocks', 'Match over');
      if (ph) { ph.className = 'phase'; ph.textContent = 'Buzzer. Tap “Match over” for the debrief'; }
      return;
    }
    var lvl = left <= N.LEVELUP_SECS;
    el.className = 'clock ' + (lvl ? 'lvl' : 'run');
    N.setText('clockt', N.mmss(Math.ceil(left))); N.setText('clocks', lvl ? 'Level Up' : 'left');
    if (ph) { ph.className = 'phase' + (lvl ? ' lvl' : ''); ph.textContent = lvl ? 'Level Up · Space Station + Apex Pole' : 'Core scoring'; }
    if (lvl && !warned30) {
      warned30 = true; N.buzz([90, 60, 90]);
      N.each(TILES, function (t) { if (t.k === 'ap' || t.k === 'end' || t.k === 'endx') { var x = N.$('tile' + t.id); if (x) x.className = tileInner(t).cls; } });
    }
  }
  function startTimer() { stopTimer(); warned30 = elapsed() >= N.MATCH_SECS - N.LEVELUP_SECS; timer = setInterval(tick, 250); }
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }

  /* Every change goes through here so Undo can put it back. */
  function change(keys, label, logKey, fn) {
    var prev = {}, e = M.e, t = elapsed();
    N.each(keys, function (k) { prev[k] = e[k]; });
    var entry = { prev: prev, logLen: M.log.length, label: label, t: t >= 0 ? Math.round(t) : -1 };
    fn(e);
    if (logKey && t >= 0) M.log.push(Math.round(t) + ':' + logKey);
    M.hist.push(entry);
    if (M.hist.length > 300) M.hist.shift();
    save();
  }

  function fly(el, text) {
    if (!el || !text) return;
    var s = document.createElement('span'); s.className = 'fly'; s.textContent = text; el.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 800);
  }

  /* ---------- actions ---------- */
  var ACT = {
    set: function (el) {
      var k = el.getAttribute('data-k'), i = N.num(el.getAttribute('data-i')), e = M.e, opts;
      if (M.stage === 'setup') {
        opts = k === 'mtype' ? N.MTYPES : N.POS; e[k] = opts[i].v;
        if (autoTeam()) { var ti = N.$('in-team'); if (ti) ti.value = e.team || ''; }
        save(); render(); return;
      }
      if (k === 'sbwin') { var w = SBCHOICES[i]; if (w.v < 0) { e.sb = 0; delete e.sbt; } else { e.sb = 1; e.sbt = w.v; } M.sbEdit = 0; }
      else { opts = k === 'end' ? N.END : k === 'pay' ? N.PAY : null; if (opts) e[k] = opts[i].v; }
      save(); render();
    },
    rate: function (el) { var k = el.getAttribute('data-k'), v = N.num(el.getAttribute('data-v')); M.e[k] = N.num(M.e[k]) === v ? 0 : v; save(); render(); },
    step: function (el, d) {
      var e = M.e; e.match = Math.max(1, Math.min(200, N.num(e.match) + N.num(d)));
      autoTeam(); save(); render();
    },
    ready: function () {
      var e = M.e, miss = [];
      if (!(N.num(e.match) >= 1)) miss.push('match number');
      if (!e.pos) miss.push('robot position');
      if (!(N.num(e.team) >= 1 && N.num(e.team) <= 99999)) miss.push('team number');
      if (!N.trim(e.scout)) miss.push('your name');
      if (miss.length) { N.setText('err', 'Still needed: ' + miss.join(', ') + '.'); return; }
      N.set('nrl.scout', N.trim(e.scout));
      M.stage = 'live'; save(); render(); window.scrollTo(0, 0);
    },
    restart: function () { N.ask('Throw away everything tapped for this match?', 'Throw it away', function () { M = fresh(); M.e.match = M.e.match || ''; save(); render(); }, true); },
    setup: function () { M.stage = 'setup'; save(); render(); window.scrollTo(0, 0); },
    clock: function () {
      if (!M.clock) { M.clock = Date.now(); warned30 = false; save(); N.buzz(30); tick(); N.toast('Clock running. 2:30 to go.'); return; }
      N.ask('Restart the clock from 2:30? Only do this if you started it at the wrong time.', 'Restart clock', function () { M.clock = Date.now(); warned30 = false; save(); paintLive(); });
    },
    tap: function (el, id) {
      var t = TILES[N.num(id)], e = M.e, flyText = '';
      if (t.kind === 'count') {
        var max = t.max || 60;
        if (N.num(e[t.k]) >= max) { N.toast(t.t + ' is already at ' + max + '.'); return; }
        change([t.k], t.t + ' +1', t.k, function (x) { x[t.k] = N.num(x[t.k]) + 1; });
        flyText = (t.p.indexOf('+') === 0 && t.k !== 'minor' && t.k !== 'major') ? t.p.split(' ')[0] : '+1';
      } else if (t.kind === 'toggle') {
        var on = !N.num(e[t.k]);
        if (t.k === 'sb') {
          change(['sb', 'sbt'], on ? 'STARBURST' : 'STARBURST undone', on ? 'sb' : '', function (x) {
            x.sb = on ? 1 : 0; var s = elapsed();
            if (on && s >= 0) x.sbt = Math.round(s); else delete x.sbt;
          });
        } else change([t.k], t.t + (on ? '' : ' off'), '', function (x) { x[t.k] = on ? 1 : 0; });
      } else if (t.kind === 'one') {
        var to = N.num(e[t.k]) === t.v ? 0 : t.v;
        change([t.k], to ? t.t : t.t + ' off', to ? t.k + t.v : '', function (x) { x[t.k] = to; });
        if (to && t.p) flyText = t.p;
      } else if (t.kind === 'cycle') {
        var nv = (N.num(e[t.k]) + 1) % t.o.length;
        change([t.k], t.t + ': ' + t.o[nv].l, '', function (x) { x[t.k] = nv; });
      }
      N.buzz(); paintLive(); fly(N.$('tile' + t.id), flyText);
    },
    prob: function (el, k) {
      var on = !N.num(M.e[k]), label = el.textContent;
      change([k], label + (on ? '' : ' off'), '', function (x) { x[k] = on ? 1 : 0; });
      N.buzz(); paintLive();
    },
    undo: function () {
      var h = M.hist.pop(); if (!h) return;
      for (var k in h.prev) if (h.prev.hasOwnProperty(k)) { if (h.prev[k] === undefined) delete M.e[k]; else M.e[k] = h.prev[k]; }
      M.log.length = h.logLen; save(); N.buzz(25); paintLive(); N.toast('Undid: ' + h.label);
    },
    finish: function () {
      var go = function () { M.stage = 'debrief'; save(); render(); window.scrollTo(0, 0); };
      if (elapsed() >= 0 && elapsed() < N.MATCH_SECS - 5) N.ask('The clock still has ' + N.mmss(N.MATCH_SECS - elapsed()) + ' left. Go to the debrief now?', 'Match is over', go);
      else go();
    },
    back: function () { M.stage = 'live'; save(); render(); window.scrollTo(0, 0); },
    sbedit: function () { M.sbEdit = 1; save(); render(); },
    hmpen: function (el, k) {
      M.pen = k; save(); if (pad) pad.setPen(k);
      N.each(N.HM_COLORS, function (c) { var b = N.$('pen-' + c.k); if (b) b.className = 'pen' + (c.k === k ? ' on' : ''); });
    },
    hmundo: function () { if (pad && !pad.undo()) N.toast('Nothing to undo'); },
    hmclear: function () { if (pad && M.e._hm && M.e._hm.length) N.ask('Clear the whole map?', 'Clear', function () { pad.clear(); }, true); },
    saveEntry: function () {
      var e = M.e;
      if (!(N.num(e.team) >= 1) || !(N.num(e.match) >= 1) || !e.pos || !N.trim(e.scout)) { N.setText('err', 'Team, match, robot or your name is missing. Use “Back to the match”, then “Change match”.'); return; }
      var sc = N.$('in-sq'); if (sc) { var v = parseInt(sc.value, 10); if (isNaN(v)) delete e.sq; else e.sq = v; }
      var nt = N.$('in-n'); if (nt) e.n = nt.value;
      if (M.log.length) e.log = M.log.join(',');
      var out = N.finalize(e);
      N.set('nrl.last', { mtype: out.mtype, pos: out.pos, match: N.num(out.match) });
      N.set('nrl.scout', out.scout);
      N.addEntry(out);
      M.stage = 'done'; M.saved = out; save(); render(); window.scrollTo(0, 0);
    },
    next: function () { M = fresh(); save(); render(); window.scrollTo(0, 0); }
  };

  /* STARBURST "roughly when" picker in the debrief (used when the clock was not running). */
  var SBCHOICES = [{ v: -1, l: 'Not reached' }].concat(N.SB_WINDOWS);

  function debriefHtml() {
    var e = M.e, c = N.calc(e), h = N.bar('Match scouting') + '<div class="wrap">' +
      '<p class="kicker">Match scouting · step 3 of 3</p><h1>Debrief</h1>' +
      '<p class="lede">Team ' + N.esc(e.team) + ' · ' + N.esc(N.mlabel(e)) + ' · ' + N.esc(e.pos) + '</p>' +
      '<div class="card framed"><div class="stats">' +
      '<div class="stat"><b>' + c.est + '</b><span>Points (this robot)</span></div>' +
      '<div class="stat"><b>' + c.cores + '</b><span>Cores scored</span></div>' +
      '<div class="stat"><b>' + c.gold + '</b><span>Golden cores</span></div>' +
      '<div class="stat"><b>' + (N.num(e.sb) && e.sbt !== undefined ? N.mmss(e.sbt) : (N.num(e.sb) ? '?' : '-')) + '</b><span>Time to STARBURST</span></div></div>' +
      '<div class="kv"><span>Cores</span><b>' + c.corePts + ' pts</b></div><div class="kv"><span>Golden cores + Star Maps</span><b>' + c.goldPts + ' pts</b></div>' +
      '<div class="kv"><span>Level Up (station + Apex)</span><b>' + c.lvl + ' pts</b></div><div class="kv"><span>Payload (half the squad bonus)</span><b>' + c.payPts + ' pts</b></div></div>';
    h += mapCard();
    h += '<div class="card framed"><span class="lbl">STARBURST</span>';
    if (N.num(e.sb) && e.sbt !== undefined && !M.sbEdit) {
      h += '<p>Squad hit STARBURST about <b>' + N.mmss(e.sbt) + '</b> into the match.</p><button type="button" class="btn ghost small" data-act="sbedit">Change</button>';
    } else {
      var cur = !N.num(e.sb) ? -1 : (e.sbt === undefined ? 'x' : e.sbt);
      h += '<p class="mute small">About when did the squad reach STARBURST?</p>' + choiceRowCustom('sbwin', SBCHOICES, cur, 'two');
    }
    h += '<span class="lbl">Space Station</span>' + choiceRow('end', N.END, N.num(e.end)) +
      '<span class="lbl">Payload</span>' + choiceRow('pay', N.PAY, N.num(e.pay)) +
      '<span class="lbl">Squad final score (if you saw it)</span><input class="inp" id="in-sq" data-k="sq" type="number" inputmode="numeric" pattern="[0-9]*" value="' + N.esc(e.sq === undefined ? '' : e.sq) + '"></div>';
    h += '<div class="card framed"><h2>Rating</h2><span class="lbl">Driver</span>' + rateRow('drv', e.drv) + '<span class="lbl">Robot</span>' + rateRow('ovr', e.ovr) + '</div>';
    h += '<div class="card framed"><h2>Extra comments</h2><textarea class="inp" id="in-n" data-k="n" placeholder="Fast intake, slow at the Star Map, tips when turning, good partner...">' + N.esc(e.n || '') + '</textarea></div>' +
      '<p class="err" id="err"></p><button type="button" class="btn block" data-act="saveEntry">Save entry</button>' +
      '<p class="center"><button type="button" class="linkbtn" data-act="back">Back to the match</button></p></div>';
    return h;
  }
  /* "Where it played": drag over the tiles. The strip beside the map is left free for scrolling the page. */
  function mapCard() {
    var pen = M.pen || 'g', h = '<div class="card framed"><h2>Where It Played</h2>' +
      '<p class="mute small">Drag your finger over the tiles where the robot spent its time. Go over a spot again to make it darker. Scroll with the strip on the right.</p>' +
      '<div class="hmwrap"><div class="hmpad" id="hmpad"></div><div class="hmgut" aria-hidden="true"><span class="ar">↕</span><span>Scroll</span><span class="ar">↕</span></div></div>' +
      '<div class="hmtools">';
    N.each(N.HM_COLORS, function (c) { h += '<button type="button" class="pen' + (pen === c.k ? ' on' : '') + '" id="pen-' + c.k + '" data-act="hmpen" data-v="' + c.k + '" style="color:' + c.c + '"><i style="background:' + c.c + '"></i><span>' + c.l + '</span></button>'; });
    return h + '<span class="grow"></span><button type="button" class="btn ghost small" data-act="hmundo">Undo</button><button type="button" class="btn ghost small" data-act="hmclear">Clear</button></div></div>';
  }
  var pad = null;
  function initPad() {
    var box = N.$('hmpad');
    pad = null;
    if (!box || !N.HeatPad) return;
    if (!M.e._hm) M.e._hm = [];
    pad = N.HeatPad(box, M.e._hm, function (L) {
      N.each(N.HM_COLORS, function (c) { var s = N.hmEncode(L[c.k]); if (s) M.e[c.f] = s; else delete M.e[c.f]; });
      save();
    });
    pad.setPen(M.pen || 'g');
  }
  function choiceRowCustom(k, opts, cur, cls) {
    var h = '<div class="choices' + (cls ? ' ' + cls : '') + '">';
    N.each(opts, function (o, i) { h += '<button type="button" class="choice' + (String(cur) === String(o.v) ? ' on' : '') + '" data-act="set" data-k="' + k + '" data-i="' + i + '">' + N.esc(o.l) + '</button>'; });
    return h + '</div>';
  }

  function doneHtml() {
    var s = M.saved || M.e, c = N.calc(s), nxt = { mtype: s.mtype, match: N.num(s.match) + 1 };
    return N.bar('Match scouting') + '<div class="wrap"><div class="done"><div class="big">✓</div><h1>Saved</h1>' +
      '<p class="lede">' + N.esc(N.elabel(s)) + ' · ' + c.est + ' points</p>' +
      '<p class="mute">It sends by itself when there is internet. Check the line at the top.</p>' +
      '<button type="button" class="btn block" data-act="next">Scout the next match (' + N.esc(N.mlabel(nxt)) + ')</button>' +
      '<p><a class="btn ghost block" href="index.html">Home</a></p></div></div>';
  }

  /* ---------- typing ---------- */
  function onInput(ev) {
    var t = ev.target, k = t && t.getAttribute && t.getAttribute('data-k'); if (!k || !M) return;
    var e = M.e;
    if (k === 'match' || k === 'team' || k === 'sq') {
      var n = parseInt(t.value, 10); if (isNaN(n)) delete e[k]; else e[k] = n;
      if (k === 'team') { e._auto = 0; var an = N.$('autonote'); if (an) an.hidden = true; }
      if (k === 'match' && autoTeam()) { var ti = N.$('in-team'); if (ti) ti.value = e.team || ''; var an2 = N.$('autonote'); if (an2) an2.hidden = !e._auto; }
    } else e[k] = t.value;
    save();
  }

  N.boot(function () {
    app = N.$('app');
    M = N.get(KEY, null);
    if (!M || !M.e || !M.e.id) M = fresh();
    if (M.stage === 'done') M = fresh();
    if (!app._wired) {
      app._wired = 1;
      N.delegate(app, ACT);
      app.addEventListener('input', onInput, false);
      N.onSchedule = function () { if (M && M.stage === 'setup' && autoTeam()) { save(); render(); } };
    }
    render();
  });
})(window.NRL);
