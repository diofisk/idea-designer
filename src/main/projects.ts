// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Projects: the folders the person works on, which are the app's way in (2026-11-11, the author's idea). A project
// is a folder, known by its path, never by its name: two folders may share a name, and the same folder picked twice
// is the same project. Most of what a project is comes from the runs made on it; this file keeps only what the runs
// cannot say: that a project was opened before its first idea, and the note the person keeps about it.
// Free of Electron, so it is tested (test/projects.test.ts).
import { promises as fs } from 'node:fs';
import { writeFileAtomic } from './fsx';
import { sameProjectPath } from './runs';
import type { ProjectInfo, ProjectSummary, RunSummary } from './types';

type Stored = { path: string; name: string; source: string; kind: 'local' | 'github'; note?: string; addedAt: string };

/** A file that is missing or damaged is an empty list: the projects come back from the runs, only the notes are lost. */
async function load(file: string): Promise<Stored[]> {
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(file, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p): p is Stored => Boolean(p) && typeof p === 'object' && typeof (p as Stored).path === 'string' && typeof (p as Stored).name === 'string');
  } catch {
    return [];
  }
}

const save = (file: string, list: Stored[]): Promise<void> => writeFileAtomic(file, JSON.stringify(list, null, 2));

/**
 * Every project the person has: the ones opened here, and the ones earlier runs were made on. Last touched first,
 * where touching is opening it or starting an idea on it.
 */
export async function listProjects(file: string, runs: RunSummary[]): Promise<ProjectSummary[]> {
  const out: ProjectSummary[] = (await load(file)).map((s) => ({ path: s.path, name: s.name, source: s.source, kind: s.kind, note: s.note ?? '', ideas: 0, designed: 0, touchedAt: s.addedAt }));
  for (const run of runs) {
    let p = out.find((x) => sameProjectPath(x.path, run.project.path));
    if (!p) out.push((p = { path: run.project.path, name: run.project.name, source: run.project.source, kind: run.project.kind, note: '', ideas: 0, designed: 0, touchedAt: run.createdAt }));
    if (run.createdAt > p.touchedAt) p.touchedAt = run.createdAt;
    // Reading the project again touches it, but is not an idea.
    if (run.readingOnly) continue;
    p.ideas++;
    if (run.status === 'done') p.designed++;
    if (!p.last || run.createdAt > p.last.at) p.last = { title: run.title ?? run.idea, status: run.status, at: run.createdAt };
  }
  return out.sort((a, b) => (a.touchedAt < b.touchedAt ? 1 : a.touchedAt > b.touchedAt ? -1 : 0));
}

/**
 * Records that the person opened this folder, and says whether they had it already (opened before, or with ideas on
 * it): the window then takes them to that project instead of making a second one.
 */
export async function rememberProject(file: string, info: ProjectInfo, runs: RunSummary[], now = new Date().toISOString()): Promise<{ existed: boolean }> {
  const list = await load(file);
  const stored = list.find((s) => sameProjectPath(s.path, info.path));
  const existed = Boolean(stored) || runs.some((r) => sameProjectPath(r.project.path, info.path));
  if (stored) {
    // Opening it again is touching it; a renamed folder or a moved clone keeps its note.
    Object.assign(stored, { name: info.name, source: info.source, kind: info.kind, addedAt: now });
  } else list.push({ path: info.path, name: info.name, source: info.source, kind: info.kind, addedAt: now });
  await save(file, list);
  return { existed };
}

/** The note the person keeps about a project: what the files will not say. It goes with every idea started there. */
export async function setProjectNote(file: string, project: Pick<ProjectInfo, 'path' | 'name' | 'source' | 'kind'>, note: string, now = new Date().toISOString()): Promise<void> {
  const list = await load(file);
  const stored = list.find((s) => sameProjectPath(s.path, project.path));
  if (stored) stored.note = note;
  else list.push({ path: project.path, name: project.name, source: project.source, kind: project.kind, note, addedAt: now });
  await save(file, list);
}

export async function forgetProject(file: string, projectPath: string): Promise<void> {
  const list = await load(file);
  await save(file, list.filter((s) => !sameProjectPath(s.path, projectPath)));
}
