// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import type { BackendId, Effort, EngineInfo, HandoffKind, Language, OutcomeState, ProjectInfo, ProjectReading, ProjectSummary, RunEvent, RunRecord, RunSummary, SettingsPatch, SettingsView, SetupAction, SetupStatus, SmokeResult, Starter } from '../main/types';

export type IdeaApi = {
  getSettings(): Promise<SettingsView>;
  saveSettings(patch: SettingsPatch): Promise<SettingsView>;
  getEngines(refresh?: boolean): Promise<EngineInfo[]>;
  /** OpenCode's providers, for the API key picker: id and name, popular ones first. */
  opencodeProviders(): Promise<{ id: string; name: string }[]>;
  /** What the setup wizard shows for each engine; `refresh` looks at the machine again. */
  setupStatus(refresh?: boolean): Promise<SetupStatus[]>;
  /** Opens a terminal window running the engine's own installer or sign-in; resolves with the command it runs. */
  setupRun(backend: BackendId, action: SetupAction): Promise<{ command: string }>;
  smokeEngine(p: { backend: BackendId; model: string }): Promise<SmokeResult>;
  pickFolder(): Promise<string | null>;
  /** Opens a .txt or .docx and returns its text for "What should it know?"; null when cancelled. */
  pickContextFile(): Promise<{ name: string; text: string; truncated: boolean } | null>;
  resolveProject(input: string): Promise<ProjectInfo>;
  /** Every project, last touched first. */
  listProjects(): Promise<ProjectSummary[]>;
  /** Opens a folder or a GitHub address as a project; `existed` when the person had it already. */
  openProject(input: string): Promise<{ project: ProjectInfo; existed: boolean }>;
  setProjectNote(project: Pick<ProjectInfo, 'path' | 'name' | 'source' | 'kind'>, note: string): Promise<void>;
  /** Removes the project's runs and note from the app; the folder is not touched. */
  deleteProject(projectPath: string): Promise<void>;
  /** The project's reading as its page shows it, for the note now in the box; null when it was never read. Costs nothing. */
  projectReading(project: Pick<ProjectInfo, 'path' | 'name' | 'source' | 'kind'>, note: string): Promise<ProjectReading | null>;
  /** What came of each design of a project (built, started…), from its git history. Costs nothing. */
  projectOutcomes(project: Pick<ProjectInfo, 'path' | 'name' | 'source' | 'kind'>): Promise<{ runId: string; cardId: string; state: OutcomeState; evidence: string }[]>;
  /** Read again: a run that reads the whole project and stops at the brief check. Costs one explore step. */
  readProject(p: { project: ProjectInfo; note?: string }): Promise<RunRecord>;
  /** effort null means "each step uses its own"; undefined means "use the saved setting". */
  startRun(p: { project: ProjectInfo; idea: string; context?: string; backend: BackendId; model: string; effort?: Effort | null; language?: Language }): Promise<RunRecord>;
  /** Resume a run waiting at the brief checkpoint; pass the edited brief, or nothing to keep it as written. */
  continueWithBrief(p: { runId: string; brief?: string; translated?: string }): Promise<void>;
  reconvene(runId: string): Promise<RunRecord>;
  /** Start a new run with the same seed that explores the project again instead of reusing an earlier brief. */
  reexplore(runId: string): Promise<RunRecord>;
  /** Continue a stopped, failed or interrupted run from its last finished step, in the same run. */
  resume(runId: string): Promise<void>;
  chooseCandidate(p: { runId: string; id: string }): Promise<void>;
  cancelRun(runId: string): Promise<void>;
  listRuns(): Promise<RunSummary[]>;
  /** A saved run, and whether a pipeline in this session is running or waiting on it (so Stop and Continue act on it). */
  loadRun(id: string): Promise<{ run: RunRecord; live: boolean } | null>;
  /** The running run that starting or continuing another would stop, other than `exceptId`; null when none. */
  busyRun(exceptId?: string): Promise<{ id: string; idea: string } | null>;
  /** What went wrong while starting (a prompt file not updated, a damaged settings file set aside); each told once. */
  startupNotices(): Promise<string[]>;
  /** Flashes the taskbar button until the window is in front again; nothing when it already is. */
  attention(): Promise<void>;
  /** Save the first design, or with a card id one of the run's other designs. */
  /** Writes the run's documents (with the cards as the window writes them) and opens their folder; returns it. */
  openDocuments(runId: string, cards?: string): Promise<string>;
  /** Opens a project's documents folder; false when it has none yet. */
  openProjectDocuments(project: { path: string; name: string }): Promise<boolean>;
  /** Design another of a finished run's cards in the same run. */
  designAnother(runId: string, cardId: string): Promise<void>;
  /** Rewrite a finished run's handoff as another kind: a Claude Code prompt, a playtest packet or a revision brief. */
  rehandoff(runId: string, kind: HandoffKind): Promise<void>;
  /** Export a design and its handoff as one file; `english` writes the English original of a translated design. */
  exportDesign(runId: string, cardId?: string, english?: boolean): Promise<string | null>;
  /** Delete a run's record for good. Refused while the run is working. */
  deleteRun(id: string): Promise<void>;
  copyText(text: string): Promise<void>;
  /** Shows a file in Explorer; main only accepts a path that this run saved or that its outcomes panel lists. */
  showInFolder(runId: string, p: string): Promise<void>;
  /** Resets every prompt to the bundled text; `backupDir` holds the copies that differed, when any did. */
  /** Ready-made seeds from starters.md in the editable prompts folder. */
  listStarters(): Promise<Starter[]>;
  /** Opens the licence (the GNU AGPL) or the open-source notices in the system's text viewer. */
  openDoc(which: 'licence' | 'notices'): Promise<void>;
  /** Opens the page where the app's source is published, in the browser. */
  openSource(): Promise<void>;
  onRunEvent(cb: (e: RunEvent) => void): () => void;
  onProjectProgress(cb: (line: string) => void): () => void;
  onEnginesUpdated(cb: (engines: EngineInfo[]) => void): () => void;
};
