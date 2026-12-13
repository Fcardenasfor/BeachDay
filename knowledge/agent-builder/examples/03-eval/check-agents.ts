// Run from the repo root or anywhere: node --experimental-strip-types knowledge/agent-builder/examples/03-eval/check-agents.ts
// Checks the Beach Day conventions that `claude plugin validate` does not enforce (it only warns, see ../../docs).
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { parse } from 'yaml';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '../../../..');

export function checkAgentFile(path: string, opts: { skillsDir?: string; knowledgeDir?: string } = {}): string[] {
  const errs: string[] = [];
  const text = readFileSync(path, 'utf8');
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return [`${basename(path)}: frontmatter must start on line 1 between --- lines`];
  let fm: Record<string, unknown>;
  try { fm = parse(m[1]!) ?? {}; } catch (e) { return [`${basename(path)}: YAML does not parse (${(e as Error).message.split('\n')[0]})`]; }
  const body = m[2]!;
  const name = fm.name;
  if (typeof name !== 'string' || !name) errs.push('name missing');
  else {
    if (name.includes(':') || name.startsWith('-') || name.length > 256) errs.push(`name "${name}" is invalid (no ":", no leading "-", ≤ 256)`);
    if (basename(path, '.md') !== name) errs.push(`file name should match name "${name}"`);
  }
  if (typeof fm.description !== 'string' || !fm.description.trim()) errs.push('description missing (the file would be skipped)');
  else if (fm.description.length > 400) errs.push('description over 400 chars: move detail into the body');
  const tools = String(fm.tools ?? ''); const disallowed = String(fm.disallowedTools ?? '');
  if (name !== 'orchestrator') {
    const canSpawn = fm.tools === undefined ? !/\bAgent\b/.test(disallowed) : /\bAgent\b/.test(tools);
    if (canSpawn) errs.push('experts must not be able to spawn agents (add disallowedTools: Agent)');
  }
  if (!Array.isArray(fm.skills) || fm.skills.length === 0) errs.push('skills list missing');
  else if (opts.skillsDir) for (const s of fm.skills) if (!existsSync(join(opts.skillsDir, String(s), 'SKILL.md'))) errs.push(`skill "${s}" not found`);
  if (!/^## Before you answer$/m.test(body)) errs.push('missing "## Before you answer" section');
  else if (typeof name === 'string' && !body.includes(`knowledge/${name}/`)) errs.push(`"Before you answer" must point at knowledge/${name}/`);
  if (opts.knowledgeDir && typeof name === 'string') {
    const k = join(opts.knowledgeDir, name);
    for (const sub of ['docs', 'examples']) if (!existsSync(join(k, sub)) || readdirSync(join(k, sub)).length === 0) errs.push(`knowledge/${name}/${sub}/ is missing or empty`);
    if (existsSync(join(k, 'docs'))) for (const f of readdirSync(join(k, 'docs')).filter(f => f.endsWith('.md'))) {
      if (!/https?:\/\//.test(readFileSync(join(k, 'docs', f), 'utf8'))) errs.push(`knowledge/${name}/docs/${f} has no source link`);
    }
    if (existsSync(join(k, 'examples'))) {
      const n = readdirSync(join(k, 'examples')).filter(f => !f.startsWith('.') && f !== 'fixtures').length;
      if (n < 2) errs.push(`knowledge/${name}/examples/ needs at least 2 examples`);
    }
  }
  return errs.map(e => `${basename(path)}: ${e}`);
}

// 1) The real team.
const agentsDir = join(REPO, '.claude/agents');
const files = readdirSync(agentsDir).filter(f => f.endsWith('.md'));
const EXPECTED_AGENTS = 14; // docs/expert-roster.md §1 (supabase-auth-engineer added for D6, 2026-12-13)
assert.equal(files.length, EXPECTED_AGENTS, `expected ${EXPECTED_AGENTS} agents`);
const all = files.flatMap(f => checkAgentFile(join(agentsDir, f), { skillsDir: join(REPO, '.claude/skills'), knowledgeDir: join(REPO, 'knowledge') }));
if (all.length) { console.error(all.join('\n')); process.exit(1); }
console.log(`PASS ${files.length} agents: frontmatter, no spawning by experts, skills exist, Before-you-answer, sourced knowledge folders`);
assert.equal(readdirSync(join(REPO, 'knowledge')).filter(d => statSync(join(REPO, 'knowledge', d)).isDirectory() && files.includes(d + '.md')).length, EXPECTED_AGENTS);
console.log('PASS one knowledge folder per agent');

// 1b) Skills wiring matches docs/expert-roster.md §3 (the skill matrix), exactly, and no agent lists a skill twice.
const roster = readFileSync(join(REPO, 'docs/expert-roster.md'), 'utf8');
const idToSkill = new Map([...roster.matchAll(/^\| (S\d\d) \| [^|]*\(`([a-z0-9-]+)`\)/gm)].map(m => [m[1]!, m[2]!]));
const COLS: Record<string, string> = { orch: 'orchestrator', meta: 'agent-builder', arch: 'software-architect', 'o-m': 'open-meteo-integration',
  score: 'beach-scoring-analyst', pwa: 'pwa-mobile-engineer', fe: 'frontend-engineer', Sable: 'ui-designer-apple-liquid-glass',
  Wren: 'ux-designer-apple-hig', sec: 'security-engineer', console: 'agent-console-engineer', netlify: 'netlify-engineer',
  qa: 'qa-engineer', auth: 'supabase-auth-engineer' };
const afterHeader = roster.slice(roster.indexOf('| Skill | orch |')).split('\n');
const mLines = afterHeader.slice(0, afterHeader.findIndex(l => !l.startsWith('|')));   // the contiguous matrix table only
const cols = mLines[0]!.split('|').slice(2, -1).map(c => c.trim());
assert.equal(cols.length, files.length, 'skill matrix needs one column per agent');
const fromMatrix = new Map<string, Set<string>>(cols.map(c => [COLS[c] ?? `unknown column ${c}`, new Set()]));
for (const line of mLines.slice(2)) {
  const cells = line.split('|').slice(1, -1).map(c => c.trim());
  const skill = idToSkill.get(cells[0]!.split(' ')[0]!);
  assert.ok(skill, `matrix row "${cells[0]}" has no skill in the §3 table`);
  cells.slice(1).forEach((c, i) => { if (c) fromMatrix.get(COLS[cols[i]!]!)!.add(skill!); });
}
const wiring: string[] = [];
for (const f of files) {
  const fm = parse(readFileSync(join(agentsDir, f), 'utf8').split('\n---\n')[0]!.replace(/^---\n/, '')) as { name: string; skills: string[] };
  if (new Set(fm.skills).size !== fm.skills.length) wiring.push(`${f}: duplicate skills`);
  const want = fromMatrix.get(fm.name);
  if (!want) { wiring.push(`${f}: no column in the skill matrix`); continue; }
  const have = new Set(fm.skills);
  for (const s of want) if (!have.has(s)) wiring.push(`${f}: roster matrix lists ${s}, frontmatter does not`);
  for (const s of have) if (!want.has(s)) wiring.push(`${f}: frontmatter lists ${s}, roster matrix does not`);
}
if (wiring.length) { console.error(wiring.join('\n')); process.exit(1); }
console.log(`PASS skills wiring matches the roster skill matrix (${idToSkill.size} skills × ${cols.length} agents), no duplicates`);

// 2) Bad samples that `claude plugin validate` passes with only warnings must fail here.
const bad = join(HERE, 'bad-agents');
const expect: Record<string, RegExp> = {
  'colon-name.md': /invalid/,
  'broken-yaml.md': /YAML does not parse/,
  'no-description.md': /description missing/,
  'can-spawn.md': /must not be able to spawn/,
  'no-knowledge-section.md': /Before you answer/,
};
for (const [f, re] of Object.entries(expect)) {
  const errs = checkAgentFile(join(bad, f));
  assert.ok(errs.some(e => re.test(e)), `${f} should fail with ${re}; got ${JSON.stringify(errs)}`);
  console.log(`PASS rejected ${f}`);
}

// 3) The good example agent passes (skills checked against the real repo).
const good = checkAgentFile(join(HERE, '../01-good-agent/agents/surf-zone-copy-reviewer.md'), { skillsDir: join(REPO, '.claude/skills') });
assert.ok(good.every(e => /file name|knowledge\/surf-zone-copy-reviewer/.test(e)), JSON.stringify(good));
console.log('PASS good example agent');
