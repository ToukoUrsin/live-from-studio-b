// OpenGame: pause, mute and a listeners leaderboard. Nothing here may block or break the game.
import { og } from '@opengamehq/sdk';
let started: Promise<unknown> = Promise.resolve();
try { started = Promise.resolve(og.init()).catch(() => null); } catch { /* no host */ }
type Hooks = { pause(p: boolean): void; mute(m: boolean): void };
let hooks: Hooks | null = null;
export function bind(h: Hooks) { hooks = h; }
try { og.onPause((p: boolean) => hooks?.pause(p)); } catch { /* no host */ }
try { og.audio.onHostMute((m: boolean) => hooks?.mute(m)); } catch { /* no host */ }
export function ready() { try { og.ready(); } catch { /* no host */ } }
export function track(name: string, props: Record<string, string | number>) { try { og.track(name, props); } catch { /* never matters */ } }
export async function submitListeners(listeners: number, meta: { ending: string; clean: number; level?: string }) {
  try {
    await started;
    if (!og.capabilities?.includes?.('leaderboards')) return null;
    const a = await og.leaderboard('listeners').submit(listeners, { level: meta.level || 'ep2', ending: meta.ending || 'clean', clean: meta.clean } as any);
    if (!a.ok) return null;
    const top = await og.leaderboard('listeners').top({ limit: 5 });
    return top.ok ? top.value.entries.map((e: { name: string | null; score: number; isMe?: boolean }) => ({ name: e.name ?? 'Guest', score: e.score, me: !!e.isMe })) : null;
  } catch { return null; }
}
