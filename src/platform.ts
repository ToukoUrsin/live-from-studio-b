// OpenGame: identity is not needed; pause, mute, leaderboards and a few events. Nothing here may block the game.
import { og } from '@opengamehq/sdk';
import type { AudioEngine } from './audio';
export const started = og.init();
let eng: AudioEngine | null = null; let paused = false; let muted = false;
export function bindAudio(a: AudioEngine) { eng = a; apply(); }
function apply() {
  if (!eng) return;
  eng.master.gain.setTargetAtTime(muted ? 0 : 1, eng.ctx.currentTime, 0.02);
  // the whole show runs on the audio clock, so suspending the context pauses lines, cues and timing together
  if (paused && eng.ctx.state === 'running') void eng.ctx.suspend();
  else if (!paused && eng.ctx.state === 'suspended') void eng.ctx.resume();
}
og.onPause(p => { paused = p; apply(); });
og.audio.onHostMute(m => { muted = m; apply(); });
export const isPaused = () => paused;
export function ready() { og.ready(); }
export function track(name: string, props: Record<string, string | number>) { try { og.track(name, props); } catch { /* never matters */ } }
export async function submitScore(score: number, adlibs: number, meta: { accuracy: number }) {
  await started;
  if (!og.capabilities?.includes?.('leaderboards')) return null;
  const [a] = await Promise.all([og.leaderboard('show').submit(score, { accuracy: meta.accuracy }), og.leaderboard('adlibs').submit(adlibs)]);
  if (!a.ok) return null;
  const top = await og.leaderboard('show').top({ limit: 5 });
  return top.ok ? top.value.entries.map((e: { name: string | null; score: number; isMe?: boolean }) => ({ name: e.name ?? 'Guest', score: e.score, me: !!e.isMe })) : null;
}
