// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// What the window knows right now, and lookups over it.

import type { BackendId, EngineInfo, ModelEntry, ProjectSummary, RunRecord, SettingsView, SetupStatus, StepId } from '../main/types';
import { t } from './i18n';

export const state = {
  settings: null as SettingsView | null,
  engines: null as EngineInfo[] | null,
  /** What is installed and signed in, per engine: the setup wizard and the engine list in Settings read it. */
  setup: null as SetupStatus[] | null,
  /** Every project, as Home lists them. */
  projects: [] as ProjectSummary[],
  /** The project whose page is open: the composer starts ideas on it, and the list beside it shows its ideas. */
  project: null as ProjectSummary | null,
  run: null as RunRecord | null,
  active: false, // true while this window owns a live pipeline for state.run
  live: '',
  liveStep: null as StepId | null,
  busy: false,
  /** On a translated run, show the English original instead of the translation. */
  showEnglish: false,
  /** Brief checkpoint: a note to append, or the full brief being edited (null when not editing). */
  briefNote: '',
  briefDraft: null as string | null,
  /**
   * What the person typed at each run's brief check, kept while the app is open: leaving the run for Home and coming
   * back once reset both fields without a word. `noteBefore` is the note as it was when "Edit the full brief" folded
   * it into the draft, so Discard edits can give it back.
   */
  briefEdits: new Map<string, { note: string; draft: string | null; noteBefore: string }>(),
  /** The page of Recent on screen, counted from 0. Page 0 holds the newest runs. */
  historyPage: 0,
  /** The page of Home's projects on screen, counted from 0. Page 0 holds the ones touched last. */
  projectsPage: 0,
  /** The other designs whose section is open on the Done view, kept across re-renders. */
  openCards: new Set<string>(),
  /** Skip the next jump to the top of the stage (an extra design just landed where the person is looking). */
  keepScroll: false,
  /** The Activity log beside the stage: true or false once the person toggled it, null to follow the run (open while it works). */
  activityOpen: null as boolean | null,
  /** The last thing the engine did, as the narrator says it; shown under the step being worked on. */
  nowDoing: '',
  /**
   * A reading started from a project's page (Read again): it works out of sight while the person stays on that page
   * (readingCard.ts). `runId` is empty until the run has started; `line` is the last thing it did, as the narrator
   * says it; `error` is why it failed, once it has.
   */
  reading: null as { runId: string; path: string; line: string; error?: string } | null,
  /** A reading that failed out of sight, so its project's page can say so and open it. */
  readingFailed: null as { runId: string; path: string; message: string } | null,
};

export function engine(id: BackendId): EngineInfo | undefined {
  return state.engines?.find((e) => e.backend === id);
}

export function modelsFor(id: BackendId): ModelEntry[] {
  return engine(id)?.models ?? [];
}

export function modelLabel(id: BackendId, model: string): string {
  return modelsFor(id).find((m) => m.id.toLowerCase() === model.toLowerCase())?.label ?? model;
}

export function engineStatus(e: EngineInfo | undefined): { text: string; cls: string } {
  if (!e) return { text: t('engine.checking'), cls: '' };
  if (e.error) return { text: e.installed ? e.error : t('engine.notFound'), cls: 'warn' };
  return { text: [e.version, e.login].filter(Boolean).join(' · '), cls: 'ok' };
}
