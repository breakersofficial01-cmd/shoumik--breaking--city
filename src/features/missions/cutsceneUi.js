// Cutscene screen layer (Roadmap 4 M3): letterbox bars that slide in / out, the subtitle box
// (speaker name + line, in the game language — Bangla by default — in the Bangla font through
// the --font-ui variable the font loader sets, never a font name here), the Skip button and the
// "tap to go on" hint. Styles: src/ui/missions.css (.cutscene-*). Used only by cutscene.js.
//
//   const ui = createCutsceneUi(game, { onSkip, onTap })
//   ui.bars(true|false)       slide the bars in / out (cinematic scenes only)
//   ui.say(line | null)       show / hide a subtitle { speaker: {en,bn}, text: {en,bn}, tap? }
//   ui.skippable(on)          show the Skip button (cinematic scenes)
//   ui.hud(hidden)            hide the HUD, joystick and buttons (body.cutscene-on)
//   ui.dispose()

import { t, pickName } from '../../ui/i18n.js';
import { esc } from '../../ui/overlay.js';

export function createCutsceneUi(game, { onSkip, onTap }) {
  const root = document.createElement('div');
  root.className = 'cutscene-layer';
  root.innerHTML = `<div class="cutscene-bar cutscene-top"></div><div class="cutscene-bar cutscene-bottom"></div>
    <div class="cutscene-sub" hidden><b class="cutscene-speaker"></b><span class="cutscene-line"></span><small class="cutscene-tap" hidden></small></div>
    <button type="button" class="cutscene-skip" hidden></button>`;
  game.ui.appendChild(root);
  const sub = root.querySelector('.cutscene-sub');
  const skip = root.querySelector('.cutscene-skip');
  const tapHint = root.querySelector('.cutscene-tap');
  let line = null;

  const label = () => {
    skip.textContent = t('cutscene.skip');
    tapHint.textContent = t('cutscene.tap');
    if (line) {
      sub.querySelector('.cutscene-speaker').textContent = line.speaker ? pickName(line.speaker) : '';
      sub.querySelector('.cutscene-line').innerHTML = esc(pickName(line.text));
    }
  };
  // pointerdown: a tap works on phones without waiting for click; stopPropagation keeps it off the canvas.
  skip.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onSkip(); });
  sub.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onTap(); });
  const offLang = game.events.on('language:changed', label);

  return {
    root,
    bars(on) { root.classList.toggle('cutscene-bars-on', !!on); },
    say(l) {
      line = l || null;
      sub.hidden = !line;
      sub.classList.toggle('cutscene-nospeaker', !!line && !line.speaker);
      tapHint.hidden = !line?.tap;
      if (line) label();
    },
    skippable(on) { skip.hidden = !on; if (on) label(); },
    hud(hidden) { document.body?.classList.toggle('cutscene-on', !!hidden); },
    dispose() {
      offLang();
      document.body?.classList.remove('cutscene-on');
      root.remove?.();
    },
  };
}
