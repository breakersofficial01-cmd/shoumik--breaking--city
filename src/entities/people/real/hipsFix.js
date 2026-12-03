// Gives the painted Kenney crowd body (assets/people/people.glb) the HIPS motion of Shoumik's own
// Mixamo clips (2026-12-03).
//
// Why: when people.glb was packed (tools/people-kit), its clips kept the arm and leg motion but lost
// the hips track: the hips stay upright at standing height in every frame. For walking that does not
// show, but the 'fall' clip (made from Shoumik's 'fallOver') never reached the ground. Dead or
// knocked-down people with this body (blue-uniform police, saree / lungi / panjabi crowds) stood
// flailing instead of lying on the road.
//
// Fix: once Shoumik's model (model.player.glb, always loaded) is ready, replace the Hips tracks of
// the listed crowd clips with the source clip's Hips tracks. Both bodies share the same hips rotation
// frame (the first frames are identical), so the rotation copies 1:1; the position is scaled by the
// two bodies' standing hip heights. Which clips: data/people.json → hipsFrom { crowdClip: shoumikClip }.
// Called by ./realPeople.js.

import * as THREE from 'three';

const hipsTrack = (clip, kind) => clip.tracks.find((t) => t.name.endsWith(`Hips.${kind}`));

/**
 * @param {Map<string, THREE.AnimationClip>} clips  the crowd clips (a fixed copy replaces each one)
 * @param {Map<string, THREE.AnimationClip>} source Shoumik's clips by name
 * @param {Record<string, string>} hipsFrom          crowd clip name → Shoumik clip name
 * @returns {string[]} names of the clips that were fixed
 */
export function fixHips(clips, source, hipsFrom) {
  const fixed = [];
  for (const [name, from] of Object.entries(hipsFrom || {})) {
    if (name.startsWith('_')) continue;
    const old = clips.get(name), src = source.get(from);
    if (!old || !src) continue;
    const clip = old.clone();
    const tq = hipsTrack(clip, 'quaternion'), tp = hipsTrack(clip, 'position');
    const sq = hipsTrack(src, 'quaternion'), sp = hipsTrack(src, 'position');
    if (!tq || !tp || !sq || !sp) continue;
    // Standing hip heights (first frame of each clip) → how much smaller the crowd body is.
    const scale = tp.values[1] / (sp.values[1] || 1);
    // Keep the crowd's own hips X/Z at frame 0 so the body does not jump sideways.
    const ox = tp.values[0] - sp.values[0] * scale, oz = tp.values[2] - sp.values[2] * scale;
    const pos = new Float32Array(sp.values.length);
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = sp.values[i] * scale + ox;
      pos[i + 1] = sp.values[i + 1] * scale;
      pos[i + 2] = sp.values[i + 2] * scale + oz;
    }
    clip.tracks[clip.tracks.indexOf(tq)] = new THREE.QuaternionKeyframeTrack(tq.name, Float32Array.from(sq.times), Float32Array.from(sq.values));
    clip.tracks[clip.tracks.indexOf(tp)] = new THREE.VectorKeyframeTrack(tp.name, Float32Array.from(sp.times), pos);
    clip.resetDuration();
    clips.set(name, clip);
    fixed.push(name);
  }
  return fixed;
}
