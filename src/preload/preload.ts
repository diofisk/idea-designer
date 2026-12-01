// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import { contextBridge, ipcRenderer } from 'electron';
import type { IdeaApi } from './api';
import type { EngineInfo, RunEvent } from '../main/types';

const api: IdeaApi = {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  getEngines: (refresh = false) => ipcRenderer.invoke('engine:list', refresh),
  opencodeProviders: () => ipcRenderer.invoke('opencode:providers'),
  setupStatus: (refresh = false) => ipcRenderer.invoke('setup:status', refresh),
  setupRun: (backend, action) => ipcRenderer.invoke('setup:run', { backend, action }),
  smokeEngine: (p) => ipcRenderer.invoke('engine:smoke', p),
  pickFolder: () => ipcRenderer.invoke('project:pick'),
  pickContextFile: () => ipcRenderer.invoke('context:pick'),
  resolveProject: (input) => ipcRenderer.invoke('project:resolve', input),
  listProjects: () => ipcRenderer.invoke('project:list'),
  openProject: (input) => ipcRenderer.invoke('project:open', input),
  setProjectNote: (project, note) => ipcRenderer.invoke('project:note', { project, note }),
  deleteProject: (projectPath) => ipcRenderer.invoke('project:delete', projectPath),
  projectReading: (project, note) => ipcRenderer.invoke('project:reading', { project, note }),
  projectOutcomes: (project) => ipcRenderer.invoke('project:outcomes', project),
  readProject: (p) => ipcRenderer.invoke('project:read', p),
  startRun: (p) => ipcRenderer.invoke('run:start', p),
  continueWithBrief: (p) => ipcRenderer.invoke('run:continue', p),
  reconvene: (runId) => ipcRenderer.invoke('run:reconvene', runId),
  reexplore: (runId) => ipcRenderer.invoke('run:reexplore', runId),
  resume: (runId) => ipcRenderer.invoke('run:resume', runId),
  chooseCandidate: (p) => ipcRenderer.invoke('run:choose', p),
  cancelRun: (runId) => ipcRenderer.invoke('run:cancel', runId),
  listRuns: () => ipcRenderer.invoke('run:list'),
  loadRun: (id) => ipcRenderer.invoke('run:load', id),
  busyRun: (exceptId) => ipcRenderer.invoke('run:busy', exceptId),
  startupNotices: () => ipcRenderer.invoke('app:notices'),
  attention: () => ipcRenderer.invoke('app:attention'),
  openDocuments: (runId, cards) => ipcRenderer.invoke('run:documents', runId, cards),
  openProjectDocuments: (project) => ipcRenderer.invoke('project:documents', project),
  designAnother: (runId, cardId) => ipcRenderer.invoke('run:design-too', { runId, cardId }),
  rehandoff: (runId, kind) => ipcRenderer.invoke('run:handoff', { runId, kind }),
  exportDesign: (runId, cardId, english) => ipcRenderer.invoke('run:export', runId, cardId, english),
  deleteRun: (id) => ipcRenderer.invoke('run:delete', id),
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  showInFolder: (runId, p) => ipcRenderer.invoke('shell:showInFolder', runId, p),
  listStarters: () => ipcRenderer.invoke('starters:list'),
  openDoc: (which) => ipcRenderer.invoke('app:open-doc', which),
  openSource: () => ipcRenderer.invoke('app:open-source'),
  onRunEvent: (cb) => {
    const handler = (_e: unknown, ev: RunEvent) => cb(ev);
    ipcRenderer.on('run:event', handler);
    return () => ipcRenderer.removeListener('run:event', handler);
  },
  onProjectProgress: (cb) => {
    const handler = (_e: unknown, line: string) => cb(line);
    ipcRenderer.on('project:progress', handler);
    return () => ipcRenderer.removeListener('project:progress', handler);
  },
  onEnginesUpdated: (cb) => {
    const handler = (_e: unknown, engines: EngineInfo[]) => cb(engines);
    ipcRenderer.on('engine:updated', handler);
    return () => ipcRenderer.removeListener('engine:updated', handler);
  },
};

contextBridge.exposeInMainWorld('idea', api);
