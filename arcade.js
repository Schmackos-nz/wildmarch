// A casino computer: one of the other games in a frame over Wildmarch, which goes on quietly underneath.
window.arcade = (() => {
  const HOME = 'https://schmackos-nz.github.io/'; const $ = id => document.getElementById(id); let frame = null;
  const tell = what => window.game && window.game.SendMessage('Wildmarch', 'Arcade', what);
  function stop() { if (!frame) return; frame.src = 'about:blank'; frame.remove(); frame = null; $('arcade').hidden = true; $('unity-canvas').focus(); }
  function play(path, name) {
    stop(); frame = document.createElement('iframe'); frame.title = name; frame.allow = 'autoplay; fullscreen; gamepad; clipboard-write'; frame.src = HOME + path; $('ar-name').textContent = name; $('ar-wait').hidden = false; $('arcade').hidden = false;
    const f = frame; f.onload = () => { if (frame !== f) return; $('ar-wait').hidden = true; f.focus(); try { f.contentWindow.focus(); } catch {} }; $('ar-screen').appendChild(f);
  }
  addEventListener('DOMContentLoaded', () => { $('ar-other').onclick = () => { stop(); tell('other'); }; $('ar-leave').onclick = () => { stop(); tell('leave'); }; });
  return { play, stop };
})();
