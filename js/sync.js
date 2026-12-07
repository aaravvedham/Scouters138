/* Your Entries: what is saved on this phone, what has been sent, and share codes for when there is no internet. */
(function (N) {
  'use strict';
  var app = null;

  function render() {
    var q = N.queue(), sent = N.get('nrl.sent', []), rej = N.get('nrl.rejected', []), on = navigator.onLine !== false, h;
    h = N.bar('Your entries') + '<div class="wrap"><p class="kicker">This phone · works offline</p><h1>Your Entries</h1>' +
      '<div class="card framed"><h2>' + (q.length ? q.length + ' waiting to send' : 'Everything is sent') + '</h2>' +
      '<p class="mute">' + (N.syncing ? 'Sending now…' : (on ? 'Online. Entries send by themselves every 30 seconds.' : 'Offline. Entries stay saved on this phone until there is internet.')) + '</p>' +
      '<button type="button" class="btn" data-act="send"' + (q.length ? '' : ' disabled') + '>Send now</button></div>';
    if (q.length) {
      h += '<div class="card framed"><h2>Waiting</h2><ul class="list">';
      for (var i = q.length - 1; i >= 0; i--) h += '<li class="item"><div class="grow"><b>' + N.esc(N.elabel(q[i])) + '</b><div class="meta">' + N.esc(N.when(q[i].ts)) + '</div></div><button type="button" class="btn ghost small" data-act="share" data-v="' + N.esc(q[i].id) + '">Share code</button></li>';
      h += '</ul><button type="button" class="btn ghost block" data-act="shareall" style="margin-top:12px">Share all as codes</button>' +
        '<p class="mute small" style="margin-top:10px">No internet at the venue? Send the codes to the admin on WhatsApp. They paste them into War Room → Tools → Import codes.</p></div>';
    }
    if (rej.length) {
      h += '<div class="card framed"><h2>Not accepted</h2><p class="mute small">The server turned these down (usually a wrong team number). Share the code with the admin so nothing is lost.</p><ul class="list">';
      N.each(rej, function (e) { h += '<li class="item"><div class="grow"><b>' + N.esc(N.elabel(e)) + '</b></div><button type="button" class="btn ghost small" data-act="sharerej" data-v="' + N.esc(e.id) + '">Share</button><button type="button" class="btn danger small" data-act="droprej" data-v="' + N.esc(e.id) + '">Remove</button></li>'; });
      h += '</ul></div>';
    }
    h += '<div class="card framed"><h2>Sent</h2>';
    if (sent.length) { h += '<ul class="list">'; N.each(sent, function (s) { h += '<li class="item"><div class="grow"><span class="tick">✓</span>' + N.esc(s.l) + '<div class="meta">' + N.esc(N.when(s.t)) + '</div></div></li>'; }); h += '</ul>'; }
    else h += '<p class="mute">Nothing sent from this phone yet.</p>';
    h += '</div><div class="card framed"><h2>This Phone</h2><span class="lbl">Scout name</span><div class="addrow"><input class="inp" id="scoutname" type="text" autocomplete="off" autocapitalize="words" value="' + N.esc(N.get('nrl.scout', '')) + '"><button type="button" class="btn small" data-act="name">Save</button></div>' +
      '<button type="button" class="btn danger block" data-act="lock" style="margin-top:16px">Lock this phone</button><p class="mute small" style="margin-top:8px">Removes the scouting key from this phone. Saved entries stay.</p></div></div>';
    app.innerHTML = h;
    N.paint();
  }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

  var ACT = {
    send: function () { N.trySync(true); },
    share: function (el, id) { var e = find(N.queue(), id); if (e) N.share(N.elabel(e) + '\n' + N.codeFor(e)); },
    shareall: function () { var out = []; N.each(N.queue(), function (e) { out.push(N.codeFor(e)); }); N.share(out.join('\n')); },
    sharerej: function (el, id) { var e = find(N.get('nrl.rejected', []), id); if (e) N.share(N.elabel(e) + '\n' + N.codeFor(e)); },
    droprej: function (el, id) {
      N.ask('Remove this entry from the phone? Share its code first if you still need it.', 'Remove', function () {
        var keep = []; N.each(N.get('nrl.rejected', []), function (e) { if (e.id !== id) keep.push(e); }); N.set('nrl.rejected', keep); render();
      }, true);
    },
    name: function () { var v = N.trim(N.$('scoutname').value); N.set('nrl.scout', v); N.toast(v ? 'Saved: ' + v : 'Name cleared'); },
    lock: function () {
      var q = N.queue().length;
      N.ask(q ? q + ' entries are still waiting to send. They stay saved on this phone. Lock anyway?' : 'Remove the scouting key from this phone?', 'Lock', function () {
        N.forget(); N.lock('Locked. Type the scouting key to come back in.');
      });
    }
  };

  N.boot(function () {
    app = N.$('app');
    if (!app._wired) { app._wired = 1; N.delegate(app, ACT); }
    N.onChange = function () { if (app.querySelector('.lock')) return; if (!document.activeElement || document.activeElement.id !== 'scoutname') render(); };
    render();
  });
})(window.NRL);
