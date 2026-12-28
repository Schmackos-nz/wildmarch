// Links browsers to each other for Wildmarch. PeerJS's public service introduces them; after that the game's own bytes go straight
// from one to the other, or through a relay when a network allows nothing else. Whoever invites runs the world for everybody.
window.friends = (() => {
  const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789', PIECE = 48 << 10, NAME = 'wildmarch-'; const $ = id => document.getElementById(id);
  const OPEN = 1, DATA = 2, GONE = 3, FAILED = 4; const events = [], links = new Map(); let peer = null, hosting = false, count = 0, tries = 0, beat = null;
  const room = () => (/^#join=([a-z0-9]{12})$/.exec(location.hash) || [])[1]; const none = new Uint8Array(0);
  const newCode = () => { const r = crypto.getRandomValues(new Uint8Array(12)); return Array.from(r, v => LETTERS[v % LETTERS.length]).join(''); };
  const code = fresh => { let c = null; try { c = localStorage.getItem('wm.room'); } catch {} if (fresh || !/^[a-z0-9]{12}$/.test(c || '')) { c = newCode(); try { localStorage.setItem('wm.room', c); } catch {} } return c; };
  const link = () => location.origin + location.pathname + '#join=' + code();
  const tell = (kind, who, data = none) => { const b = new Uint8Array(5 + data.length); b[0] = kind; new DataView(b.buffer).setInt32(1, who, true); b.set(data, 5); events.push(b); };
  const fail = text => tell(FAILED, 0, new TextEncoder().encode(text)); const status = t => { $('fr-state').textContent = t; };
  const crowd = () => { const n = links.size; status(n === 0 ? 'Waiting for friends. Keep this page open while they play.' : n === 1 ? 'One friend is here.' : n + ' friends are here.'); };

  function drop(who) { const c = links.get(who); if (!c) return; links.delete(who); try { c.close(); } catch {} if (hosting) crowd(); }
  function wire(c, who) {
    links.set(who, c); let up = false; const over = () => { if (links.get(who) !== c) return; drop(who); if (up) tell(GONE, who); else if (!hosting) fail('Your friend\'s world could not be reached.'); };
    c.on('open', () => { up = true; c.dataChannel.binaryType = 'arraybuffer'; tell(OPEN, who); if (hosting) crowd(); }); c.on('close', over); c.on('error', over);
    c.on('iceStateChanged', s => { if (s === 'failed') over(); });
    c.on('data', d => { if (d instanceof ArrayBuffer) tell(DATA, who, new Uint8Array(d)); else if (ArrayBuffer.isView(d)) tell(DATA, who, new Uint8Array(d.buffer, d.byteOffset, d.byteLength)); });
    setTimeout(() => { if (!up) over(); }, 25000);
  }
  // A hidden page draws nothing, so nothing would move for anybody else. A worker keeps the time instead.
  function pulse(on) {
    if (!on) { if (beat) beat.terminate(); beat = null; return; } if (beat) return;
    beat = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }))); beat.onmessage = () => { if (document.hidden && links.size && window.game) window.game.SendMessage('Wildmarch', 'Beat'); };
  }
  function leave() { hosting = false; pulse(false); for (const w of [...links.keys()]) drop(w); const p = peer; peer = null; if (p) p.destroy(); events.length = 0; $('friends').hidden = true; }

  function host(fresh) {
    hosting = true; pulse(true); status('Opening your world to friends...'); $('fr-link').value = fresh ? '' : link(); const p = peer = new Peer(NAME + code(fresh)); $('fr-link').value = link();
    p.on('open', () => { if (peer === p) { tries = 0; crowd(); } }); p.on('connection', c => { if (peer === p && links.size < 8) wire(c, ++count); else c.on('open', () => c.close()); });
    p.on('disconnected', () => setTimeout(() => { if (peer === p && !p.destroyed && p.disconnected) p.reconnect(); }, 4000)); // friends already here are not affected
    p.on('error', e => {
      if (peer !== p) return;
      if (e.type === 'unavailable-id') { p.destroy(); tries++; status('Opening your world to friends...'); setTimeout(() => { if (peer === p) host(tries > 3); }, 3000); } // just after a reload the old name is still taken for a moment
      else if (e.type === 'browser-incompatible') status('This browser cannot connect to others.');
      else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { status('The service that introduces friends is not answering. Trying again...'); if (p.destroyed) setTimeout(() => { if (peer === p) host(); }, 5000); }
    });
  }
  function invite() { if (!hosting) { leave(); host(); } $('friends').hidden = false; $('fr-copy').focus(); $('fr-link').select(); }
  function join() {
    leave(); pulse(true); const to = room(); if (!to) { fail('That invitation is not complete. Ask for the link again.'); return; } const p = peer = new Peer();
    p.on('open', () => { if (peer === p && !links.size) wire(p.connect(NAME + to, { reliable: true, serialization: 'raw' }), 0); });
    p.on('error', e => { if (peer !== p || links.get(0)?.open) return; links.delete(0); fail(e.type === 'peer-unavailable' ? 'Your friend\'s world is not open right now.' : e.type === 'browser-incompatible' ? 'This browser cannot connect to others.' : 'Your friend could not be looked up. Try again in a minute.'); });
  }
  function send(who, b) { const c = links.get(who); if (!c || !c.open) return; if (c.bufferSize > 400) { drop(who); tell(GONE, who); return; } for (let i = 0; i < b.length; i += PIECE) c.send(b.slice(i, i + PIECE).buffer); }

  addEventListener('DOMContentLoaded', () => {
    const shut = () => { $('friends').hidden = true; $('unity-canvas').focus(); }; $('fr-done').onclick = shut;
    $('fr-copy').onclick = async () => { try { await navigator.clipboard.writeText($('fr-link').value); $('fr-copy').textContent = 'Copied'; } catch { $('fr-link').select(); $('fr-copy').textContent = 'Press Ctrl+C'; } setTimeout(() => { $('fr-copy').textContent = 'Copy link'; }, 2000); };
    $('fr-stop').onclick = () => { for (const w of links.keys()) tell(GONE, w); const gone = events.slice(); leave(); events.push(...gone); code(true); shut(); };
    $('friends').addEventListener('keydown', e => { if (e.key === 'Escape') shut(); e.stopPropagation(); });
  });
  return { invite, invited: () => !!room(), join, leave, send, shut: who => setTimeout(() => drop(who), 300), next: () => events.length ? events[0].length : 0, take: () => events.shift(), get hosting() { return hosting; } };
})();
