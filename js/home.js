/* Home: the landing page with the arena picture, the four cards and the weekend timeline. */
(function (N) {
  'use strict';

  function arena() { return N.arenaSvg(); }

  var DAYS = [
    { d: 'Day 1 · Saturday 12 December' },
    { t: '8:00 am', x: 'Robot inspection. Best time for pit visits' },
    { t: '11:00 am', x: 'Qualification Q01–Q12' },
    { t: '2:30 pm', x: 'Qualification Q13–Q37' },
    { d: 'Day 2 · Sunday 13 December' },
    { t: '8:30 am', x: 'Qualification Q38–Q55' },
    { t: '10:45 am', x: 'Rankings' },
    { t: '11:00 am', x: 'Squad Selection: the pick list matters here' },
    { t: '12:45 pm', x: 'Quarterfinals, then Semifinals at 2:15' },
    { t: '3:15 pm', x: 'Division Finals' },
    { t: '4:45 pm', x: 'Champion of Champions' }
  ];

  function card(kicker, title, text, href, btn, id) {
    return '<div class="card framed"><p class="kicker">' + kicker + '</p><h2>' + title + '</h2><p' + (id ? ' id="' + id + '"' : '') + '>' + text + '</p>' +
      '<a class="btn" href="' + href + '">' + btn + '</a></div>';
  }

  function render() {
    var draft = N.get('nrl.draft.match', null), cont = '';
    if (draft && draft.stage && draft.stage !== 'setup' && draft.stage !== 'done' && draft.e) cont = 'Continue ' + N.esc(N.mlabel(draft.e)) + ' · Team ' + N.esc(draft.e.team);
    var h = '<a class="strip js-status" href="sync.html"></a><div class="wrap">' +
      '<div class="hero"><img class="emblem" src="img/emblem.png" alt="NeuroForge 138 emblem">' +
      '<p class="kicker">NRL HYPERDRIVE 2026 · VJTI Mumbai · 12–13 Dec</p><h1>Scout the Field</h1>' +
      '<p class="lede">Every robot at nationals, watched and written down, so we pick the right partners at Squad Selection.</p>' + arena() + '</div>' +
      card('Live · one match, 2 min 30 s', 'Scout a Match', 'Watch one robot. Start the clock at the buzzer and tap every core, golden core and Space Station move as it happens.', 'match.html', cont || 'Start scouting') +
      card('Pit · about 3 minutes', 'Visit a Pit', 'Fifteen quick questions at their table: drivetrain, cores, the Vault, the Payload and the Space Station.', 'pit.html', 'Start a pit visit') +
      card('This phone · works offline', 'Your Entries', '', 'sync.html', 'Open', 'mine') +
      card('Admin · password', 'War Room', 'Rankings, team pages, the pick list, exports and the match schedule.', 'admin.html', 'Open the War Room') +
      '<div class="card framed"><p class="kicker">The weekend, in order</p><h2>When to Scout</h2><ul class="timeline">';
    N.each(DAYS, function (r) { h += r.d ? '<li class="day">' + N.esc(r.d) + '</li>' : '<li><time>' + N.esc(r.t) + '</time><span>' + N.esc(r.x) + '</span></li>'; });
    h += '</ul></div><p class="foot">Forged in code. Built to score.</p></div>';
    N.$('app').innerHTML = h;
    mine();
  }
  function mine() {
    var q = N.queue().length, s = N.get('nrl.sent', []).length, el = N.$('mine');
    if (!el) return;
    el.textContent = (q ? q + ' waiting to send, ' : 'Nothing waiting to send, ') + s + ' sent from this phone. Share codes from here if there is no internet.';
  }

  N.boot(function () { N.onChange = mine; render(); });
})(window.NRL);
