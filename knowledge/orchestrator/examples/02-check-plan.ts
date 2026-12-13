// Run: node --experimental-strip-types 02-check-plan.ts [plan.md]
// Validates a plan's task table: known owners, no unknown deps, no cycles, and no shared paths inside a wave.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

type Task = { id: string; owner: string; paths: string[]; deps: string[]; done: string };
const TEAM = new Set(['agent-builder','software-architect','open-meteo-integration','beach-scoring-analyst','pwa-mobile-engineer','frontend-engineer','ui-designer-apple-liquid-glass','ux-designer-apple-hig','security-engineer','agent-console-engineer','netlify-engineer','qa-engineer','supabase-auth-engineer']);

export function tasksFrom(md: string): Task[] {
  const m = md.match(/```json\n([\s\S]*?)```/);
  if (!m?.[1]) throw new Error('no ```json task table');
  return JSON.parse(m[1]) as Task[];
}

const overlaps = (a: string, b: string) => a === b || a.startsWith(b.endsWith('/') ? b : b + '/') || b.startsWith(a.endsWith('/') ? a : a + '/');

export function waves(tasks: Task[]): string[][] {
  const byId = new Map(tasks.map(t => [t.id, t]));
  for (const t of tasks) {
    if (!TEAM.has(t.owner)) throw new Error(`${t.id}: unknown owner ${t.owner}`);
    if (!t.done.trim()) throw new Error(`${t.id}: missing done-when check`);
    for (const d of t.deps) if (!byId.has(d)) throw new Error(`${t.id}: unknown dep ${d}`);
  }
  const doneIds = new Set<string>(); const out: string[][] = [];
  while (doneIds.size < tasks.length) {
    const wave = tasks.filter(t => !doneIds.has(t.id) && t.deps.every(d => doneIds.has(d)));
    if (wave.length === 0) throw new Error('dependency cycle');
    for (let i = 0; i < wave.length; i++) for (let j = i + 1; j < wave.length; j++)
      for (const p of wave[i]!.paths) for (const q of wave[j]!.paths)
        if (overlaps(p, q)) throw new Error(`${wave[i]!.id} and ${wave[j]!.id} run in parallel but share ${p} / ${q}`);
    wave.forEach(t => doneIds.add(t.id)); out.push(wave.map(t => t.id));
  }
  return out;
}

// With a file argument, check that plan; without one, check the worked example and its known waves.
const given = process.argv[2];
const file = given ?? new URL('./01-plan-forecast-card.md', import.meta.url).pathname;
const w = waves(tasksFrom(readFileSync(file, 'utf8')));
if (!given) assert.deepEqual(w, [['T1','T4'],['T2','T3'],['T5','T6'],['T7']]);
console.log(`PASS waves${given ? ` (${given})` : ''}:`, w.map(x => x.join('+')).join(' → '));

// Bad plans must be rejected (always run, whichever plan was checked above).
const base = tasksFrom(readFileSync(new URL('./01-plan-forecast-card.md', import.meta.url), 'utf8'));
const clash = base.map(t => t.id === 'T3' ? { ...t, paths: ['src/data/'] } : t);   // T2 and T3 both touch src/data/
assert.throws(() => waves(clash), /share/); console.log('PASS shared path in one wave rejected');
const cycle = base.map(t => t.id === 'T1' ? { ...t, deps: ['T7'] } : t);
assert.throws(() => waves(cycle), /cycle/); console.log('PASS dependency cycle rejected');
const stranger = base.map(t => t.id === 'T4' ? { ...t, owner: 'random-helper' } : t);
assert.throws(() => waves(stranger), /unknown owner/); console.log('PASS unknown owner rejected');
