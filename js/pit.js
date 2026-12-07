/* Pit visit: one question per screen, big answers, then a summary to check before saving. */
(function (N) {
  'use strict';
  var KEY = 'nrl.draft.pit', STEPS = N.PIT_STEPS, P = null, app = null, advT = null;

  function fresh() { return { step: 0, e: { id: N.uid(), type: 'pit', v: 2, scout: N.get('nrl.scout', '') } }; }
  function save() { N.set(KEY, P); }
  var LAST = STEPS.length + 1;   // the summary screen

  function answerText(s) {
    var e = P.e, out = [];
    if (s.t === 'many') { N.each(s.o, function (o) { if (N.num(e[o.k])) out.push(o.l); }); return out.length ? out.join(', ') : ''; }
    if (s.t === 'rates') { N.each(s.o, function (o) { if (N.num(e[o.k])) out.push(o.l + ' ' + e[o.k] + '/5'); }); return out.join(', '); }
    var v = e[s.k];
    if (v === undefined || v === '') return '';
    if (s.t === 'one') return N.optLabel(s.o, v);
    if (s.t === 'rate') return v ? v + '/5 (' + N.RATE_WORD[N.num(v)] + ')' : '';
    if (s.t === 'count') return String(v);
    return String(v).length > 60 ? String(v).slice(0, 60) + '…' : String(v);
  }

  function rateRow(k, cur, lo, hi) {
    var h = '<div class="rate">';
    for (var r = 1; r <= 5; r++) h += '<button type="button" class="choice tall' + (N.num(cur) >= r ? ' on' : '') + '" data-act="rate" data-k="' + k + '" data-v="' + r + '">' + r + '</button>';
    return h + '</div><div class="ratewords"><span>' + N.esc(lo || 'Poor') + '</span><span>' + N.esc(hi || 'Great') + '</span></div>';
  }

  function render() {
    clearTimeout(advT);
    var h = N.bar('Pit visit') + '<div class="wrap">', e = P.e, st = P.step;
    if (P.done) {
      h += '<div class="done"><div class="big">✓</div><h1>Saved</h1><p class="lede">Pit visit · Team ' + N.esc(P.done) + '</p>' +
        '<p class="mute">It sends by itself when there is internet.</p>' +
        '<button type="button" class="btn block" data-act="another">Visit another pit</button><p><a class="btn ghost block" href="index.html">Home</a></p></div>';
    } else if (st === 0) {
      var seen = [];
      N.each(N.get('nrl.sent', []), function (s) { var m = /^Pit visit · Team (\d+)/.exec(s.l); if (m && seen.indexOf(m[1]) < 0) seen.push(m[1]); });
      h += '<p class="kicker">Pit visit · about 3 minutes</p><h1>Which Pit?</h1><p class="lede">Walk up, say hi, and ask the questions one by one. Answers save as you go.</p>' +
        '<div class="card framed"><span class="lbl">Team number</span><input class="inp big" id="in-team" data-k="team" type="number" inputmode="numeric" pattern="[0-9]*" placeholder="e.g. 138" value="' + N.esc(e.team || '') + '">' +
        '<span class="lbl">Your name</span><input class="inp" data-k="scout" type="text" autocomplete="off" autocapitalize="words" spellcheck="false" value="' + N.esc(e.scout || '') + '">' +
        '<p class="err" id="err"></p><button type="button" class="btn block" data-act="begin">Start the questions</button></div>' +
        (seen.length ? '<p class="mute small">Pits you already sent from this phone: ' + N.esc(seen.join(', ')) + '</p>' : '') +
        (e.team || answered() ? '<p class="center"><button type="button" class="linkbtn" data-act="restart">Start over</button></p>' : '');
    } else if (st === LAST) {
      h += '<p class="kicker">Pit visit · Team ' + N.esc(e.team) + '</p><h1>Check and Save</h1><div class="card framed"><ul class="summary">';
      N.each(STEPS, function (s, i) {
        var a = answerText(s);
        h += '<li><span>' + N.esc(s.q) + '</span><b>' + (a ? N.esc(a) : '<i class="mute">skipped</i>') + '</b><button type="button" class="btn ghost small" data-act="go" data-v="' + (i + 1) + '">Edit</button></li>';
      });
      h += '</ul></div><p class="err" id="err"></p><button type="button" class="btn block" data-act="saveEntry">Save pit visit</button>' +
        '<p class="center"><button type="button" class="linkbtn" data-act="go" data-v="0">Change team</button></p>';
    } else {
      var s = STEPS[st - 1];
      h += '<p class="kicker">Team ' + N.esc(e.team) + ' · question ' + st + ' of ' + STEPS.length + '</p>' +
        '<div class="progress"><i style="width:' + Math.round(100 * st / STEPS.length) + '%"></i></div><div class="step"><h1>' + N.esc(s.q) + '</h1>';
      if (s.t === 'one') {
        h += '<div class="choices col">';
        N.each(s.o, function (o, i) { h += '<button type="button" class="choice' + (e[s.k] !== undefined && String(e[s.k]) === String(o.v) ? ' on' : '') + '" data-act="one" data-v="' + i + '">' + N.esc(o.l) + '</button>'; });
        h += '</div>';
      } else if (s.t === 'many') {
        h += '<p class="mute">Tap all that fit.</p><div class="choices col">';
        N.each(s.o, function (o) { h += '<button type="button" class="choice' + (N.num(e[o.k]) ? ' on' : '') + '" data-act="many" data-v="' + o.k + '">' + N.esc(o.l) + '</button>'; });
        h += '</div>';
      } else if (s.t === 'rate') {
        h += rateRow(s.k, e[s.k], s.lo, s.hi);
      } else if (s.t === 'rates') {
        N.each(s.o, function (o) { h += '<span class="lbl">' + N.esc(o.l) + '</span>' + rateRow(o.k, e[o.k], o.lo, o.hi); });
      } else if (s.t === 'count') {
        h += '<div class="stepper"><button type="button" data-act="cnt" data-v="-1">−</button><input class="inp big" id="in-cnt" data-k="' + s.k + '" type="number" inputmode="numeric" pattern="[0-9]*" value="' + N.esc(e[s.k] === undefined ? '' : e[s.k]) + '"><button type="button" class="plus" data-act="cnt" data-v="1">+</button></div>';
      } else if (s.t === 'text') {
        h += '<textarea class="inp" data-k="' + s.k + '" placeholder="' + N.esc(s.ph || '') + '">' + N.esc(e[s.k] || '') + '</textarea>';
      }
      var auto = s.t === 'one' || s.t === 'rate';
      h += '</div><div class="stepnav"><button type="button" class="btn ghost" data-act="go" data-v="' + (st - 1) + '">Back</button><span class="grow"></span>' +
        '<button type="button" class="btn' + (auto ? ' ghost' : '') + '" data-act="go" data-v="' + (st + 1) + '">' + (auto ? 'Skip' : (st === STEPS.length ? 'Review' : 'Next')) + '</button></div>';
    }
    app.innerHTML = h + '</div>';
    N.paint();
  }
  function answered() { var n = 0; for (var k in P.e) if (P.e.hasOwnProperty(k) && !/^(id|type|v|scout|team)$/.test(k)) n++; return n; }
  function advance() { clearTimeout(advT); advT = setTimeout(function () { P.step = Math.min(LAST, P.step + 1); save(); render(); window.scrollTo(0, 0); }, 260); }

  var ACT = {
    begin: function () {
      var e = P.e;
      if (!(N.num(e.team) >= 1 && N.num(e.team) <= 99999)) { N.setText('err', 'Type the team number.'); return; }
      if (!N.trim(e.scout)) { N.setText('err', 'Type your name.'); return; }
      N.set('nrl.scout', N.trim(e.scout));
      P.step = answered() ? LAST : 1; save(); render(); window.scrollTo(0, 0);
    },
    go: function (el, v) { P.step = Math.max(0, Math.min(LAST, N.num(v))); save(); render(); window.scrollTo(0, 0); },
    one: function (el, i) { var s = STEPS[P.step - 1]; P.e[s.k] = s.o[N.num(i)].v; save(); N.buzz(); render(); advance(); },
    many: function (el, k) { P.e[k] = N.num(P.e[k]) ? 0 : 1; save(); N.buzz(); render(); },
    rate: function (el, v) {
      var k = el.getAttribute('data-k'), s = STEPS[P.step - 1]; v = N.num(v);
      P.e[k] = N.num(P.e[k]) === v ? 0 : v; save(); N.buzz(); render();
      if (s.t === 'rate' && P.e[k]) advance();
    },
    cnt: function (el, d) { var s = STEPS[P.step - 1], max = s.max || 99; P.e[s.k] = Math.max(0, Math.min(max, N.num(P.e[s.k]) + N.num(d))); save(); render(); },
    saveEntry: function () {
      var e = P.e;
      if (!(N.num(e.team) >= 1) || !N.trim(e.scout)) { N.setText('err', 'Team number or your name is missing.'); return; }
      var out = N.finalize(e);
      N.addEntry(out);
      N.set(KEY, null);
      P = fresh(); P.done = out.team; render(); window.scrollTo(0, 0);
    },
    another: function () { P = fresh(); save(); render(); },
    restart: function () { N.ask('Clear all the answers for this pit?', 'Clear', function () { P = fresh(); save(); render(); }, true); }
  };

  function onInput(ev) {
    var t = ev.target, k = t && t.getAttribute && t.getAttribute('data-k'); if (!k || !P) return;
    if (k === 'team' || (STEPS[P.step - 1] && STEPS[P.step - 1].t === 'count')) { var n = parseInt(t.value, 10); if (isNaN(n)) delete P.e[k]; else P.e[k] = n; }
    else P.e[k] = t.value;
    save();
  }

  N.boot(function () {
    app = N.$('app');
    P = N.get(KEY, null);
    if (!P || !P.e || !P.e.id) P = fresh();
    if (!app._wired) { app._wired = 1; N.delegate(app, ACT); app.addEventListener('input', onInput, false); }
    render();
  });
})(window.NRL);
