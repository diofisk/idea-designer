// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// What the buttons on the run screen do.

import type { HandoffKind, RunRecord } from '../main/types';
import { needsTranslation } from '../main/types';
import { agentVars, type DesignView, firstView } from './doneHtml';
import { t } from './i18n';
import { backFromRun } from './projectsView';
import { cardsMarkdown } from './cardsHtml';
import { composeBrief, continueLabel } from './runHtml';
import { renderRun, renderStage } from './runView';
import { state } from './state';
import { api, errMsg, toast, okToInterrupt } from './ui';

export async function reconvene(run: RunRecord): Promise<void> {
  if (!(await okToInterrupt(run.id))) return;
  try {
    await api.reconvene(run.id);
    toast(t('toast.reconvened'));
  } catch (err) {
    toast(errMsg(err), 'err');
  }
}

export function bindStage(): void {
  const run = state.run;
  if (!run) return;
  document.querySelectorAll<HTMLButtonElement>('.choose').forEach((b) =>
    b.addEventListener('click', async () => {
      // A run waiting at the cards continues in place, even reopened from history or after a restart (main revives it).
      if (run.status !== 'awaiting_choice') {
        await reconvene(run);
        return;
      }
      if (!(await okToInterrupt(run.id))) return;
      document.querySelectorAll<HTMLButtonElement>('.choose').forEach((x) => (x.disabled = true));
      const wasActive = state.active;
      state.active = true;
      try {
        await api.chooseCandidate({ runId: run.id, id: b.dataset.id ?? '' });
      } catch (err) {
        state.active = wasActive;
        toast(errMsg(err), 'err');
        document.querySelectorAll<HTMLButtonElement>('.choose').forEach((x) => (x.disabled = false));
      }
    }),
  );
  // A set-aside idea chosen while picking: like .choose, but never reconvenes (it only appears while the run waits).
  document.querySelectorAll<HTMLButtonElement>('.choose-anyway').forEach((b) =>
    b.addEventListener('click', async () => {
      const all = () => document.querySelectorAll<HTMLButtonElement>('.choose, .choose-anyway');
      if (!(await okToInterrupt(run.id))) return;
      all().forEach((x) => (x.disabled = true));
      const wasActive = state.active;
      state.active = true;
      try {
        await api.chooseCandidate({ runId: run.id, id: b.dataset.id ?? '' });
      } catch (err) {
        state.active = wasActive;
        toast(errMsg(err), 'err');
        all().forEach((x) => (x.disabled = false));
      }
    }),
  );
  document.getElementById('btn-resume')?.addEventListener('click', async (ev) => {
    if (!(await okToInterrupt(run.id))) return;
    (ev.target as HTMLButtonElement).disabled = true;
    // Set before the call: the first status event can arrive before it returns, and Stop must be live by then.
    const wasActive = state.active;
    state.active = true;
    try {
      await api.resume(run.id);
      run.error = undefined;
      renderRun();
    } catch (err) {
      state.active = wasActive;
      toast(errMsg(err), 'err');
      (ev.target as HTMLButtonElement).disabled = false;
    }
  });
  document.getElementById('btn-reexplore')?.addEventListener('click', async (ev) => {
    if (!(await okToInterrupt(run.id))) return;
    (ev.target as HTMLButtonElement).disabled = true;
    try {
      await api.reexplore(run.id);
      toast(t('toast.rereading'));
    } catch (err) {
      toast(errMsg(err), 'err');
      (ev.target as HTMLButtonElement).disabled = false;
    }
  });
  /** Remembers the note and the draft for this run, so leaving the view and coming back loses nothing. */
  const keepBrief = (noteBefore?: string) => {
    const before = noteBefore ?? state.briefEdits.get(run.id)?.noteBefore ?? '';
    if (!state.briefNote && state.briefDraft === null && !before) state.briefEdits.delete(run.id);
    else state.briefEdits.set(run.id, { note: state.briefNote, draft: state.briefDraft, noteBefore: before });
  };
  document.getElementById('brief-note')?.addEventListener('input', (ev) => {
    state.briefNote = (ev.target as HTMLTextAreaElement).value;
    keepBrief();
  });
  document.getElementById('brief-full')?.addEventListener('input', (ev) => {
    state.briefDraft = (ev.target as HTMLTextAreaElement).value;
    keepBrief();
  });
  // A way to begin a note: the words go into the box, and the person carries on from there.
  document.querySelectorAll<HTMLButtonElement>('.note-chip').forEach((b) =>
    b.addEventListener('click', () => {
      const box = document.getElementById('brief-note') as HTMLTextAreaElement | null;
      if (!box) return;
      box.value = `${box.value}${box.value && !box.value.endsWith('\n') ? '\n' : ''}${b.dataset.text ?? ''} `;
      box.dispatchEvent(new Event('input'));
      box.focus();
    }),
  );
  // The button says what Continue will carry: nothing, or the note.
  const noteBox = document.getElementById('brief-note') as HTMLTextAreaElement | null;
  noteBox?.addEventListener('input', () => {
    const go = document.getElementById('btn-brief-continue') as HTMLButtonElement | null;
    if (go && !go.disabled) go.textContent = continueLabel(run, noteBox.value, false);
  });
  document.getElementById('btn-back-project')?.addEventListener('click', () => void backFromRun());
  // The side of the brief check stays in view while the brief scrolls. Taller than the window, it rides up until
  // its last card shows and stops there, so nothing is cut off and nothing slides under anything.
  const side = document.querySelector<HTMLElement>('.brief-side');
  const stage = document.getElementById('stage');
  if (side && stage) {
    const place = (): void => {
      side.style.top = `${Math.min(0, stage.clientHeight - side.offsetHeight - 40)}px`;
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(side);
    watch.observe(stage);
  }
  // "Open all" on the brief's sections, and back.
  document.querySelectorAll<HTMLButtonElement>('.brief-all').forEach((b) =>
    b.addEventListener('click', () => {
      const secs = [...(b.closest('.brief-secs')?.querySelectorAll<HTMLDetailsElement>('.brief-sec') ?? [])];
      const open = secs.some((d) => !d.open);
      for (const d of secs) d.open = open;
      b.textContent = t(open ? 'brief.closeAll' : 'brief.openAll');
    }),
  );
  document.getElementById('btn-brief-edit')?.addEventListener('click', () => {
    // Carry a half-written note into the editor so nothing typed is lost; Discard edits gives it back as a note.
    const note = state.briefNote;
    state.briefDraft = composeBrief(run.brief ?? '', note);
    state.briefNote = '';
    keepBrief(note);
    renderStage();
    document.getElementById('brief-full')?.focus();
  });
  document.getElementById('btn-brief-discard')?.addEventListener('click', () => {
    state.briefDraft = null;
    state.briefNote = state.briefEdits.get(run.id)?.noteBefore ?? '';
    state.briefEdits.delete(run.id);
    keepBrief('');
    renderStage();
  });
  document.getElementById('btn-brief-continue')?.addEventListener('click', async (ev) => {
    // A run waiting at the checkpoint is still held by main even when it was reopened from history, so it continues
    // in place with the person's note or edits. Reconvening here once dropped them and left the run parked.
    if (run.status !== 'awaiting_brief') {
      await reconvene(run);
      return;
    }
    if (!(await okToInterrupt(run.id))) return;
    (ev.target as HTMLButtonElement).disabled = true;
    const brief = state.briefDraft ?? composeBrief(run.brief ?? '', state.briefNote);
    // A note alone keeps the translation (the note is already in the reader's language); a full edit drops it.
    const translated = state.briefDraft === null && run.briefTranslated ? composeBrief(run.briefTranslated, state.briefNote) : undefined;
    const wasActive = state.active;
    state.active = true;
    try {
      await api.continueWithBrief({ runId: run.id, brief: brief.trim() === (run.brief ?? '').trim() ? undefined : brief, translated });
      state.briefDraft = null;
      state.briefNote = '';
      state.briefEdits.delete(run.id);
    } catch (err) {
      state.active = wasActive;
      toast(errMsg(err), 'err');
      (ev.target as HTMLButtonElement).disabled = false;
    }
  });
  document.querySelectorAll<HTMLButtonElement>('.lang-toggle button').forEach((b) =>
    b.addEventListener('click', () => {
      state.showEnglish = b.dataset.show === 'english';
      renderStage();
    }),
  );
  // A button's data-card names an extra design; empty means the run's first design.
  const viewFor = (b: HTMLElement): DesignView | undefined => {
    const card = b.dataset.card;
    return card ? run.moreDesigns?.find((d) => d.cardId === card) : firstView(run);
  };
  const designingNow = run.status === 'running' && Boolean(run.designingCardId);
  document.querySelectorAll<HTMLButtonElement>('.btn-copy').forEach((b) =>
    b.addEventListener('click', async () => {
      const v = viewFor(b);
      await api.copyText(v?.handoff ?? '');
      toast(t(`handoff.${v?.handoffKind ?? 'code'}.copied`, agentVars(run.backend)));
    }),
  );
  document.querySelectorAll<HTMLButtonElement>('.design-too').forEach((b) => {
    b.disabled = run.status !== 'done';
    b.addEventListener('click', async () => {
      if (!(await okToInterrupt(run.id))) return;
      document.querySelectorAll<HTMLButtonElement>('.design-too').forEach((x) => (x.disabled = true));
      const wasActive = state.active;
      state.active = true;
      try {
        await api.designAnother(run.id, b.dataset.id ?? '');
      } catch (err) {
        state.active = wasActive;
        toast(errMsg(err), 'err');
        renderStage();
      }
    });
  });
  document.querySelectorAll<HTMLDetailsElement>('details.more-design').forEach((d) =>
    d.addEventListener('toggle', () => {
      const card = d.dataset.card ?? '';
      if (d.open) state.openCards.add(card);
      else state.openCards.delete(card);
    }),
  );
  document.querySelectorAll<HTMLButtonElement>('.handoff-switch').forEach((b) => (b.disabled = designingNow));
  document.querySelectorAll<HTMLButtonElement>('.handoff-switch').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!(await okToInterrupt(run.id))) return;
      document.querySelectorAll<HTMLButtonElement>('.handoff-switch').forEach((x) => (x.disabled = true));
      const wasActive = state.active;
      state.active = true;
      try {
        await api.rehandoff(run.id, b.dataset.kind as HandoffKind);
      } catch (err) {
        state.active = wasActive;
        toast(errMsg(err), 'err');
        renderStage();
      }
    }),
  );
  // Open documents: the folder is written again each time, so it always holds the run as it is now.
  document.querySelectorAll<HTMLButtonElement>('.btn-docs').forEach((b) =>
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        run.documentsDir = await api.openDocuments(run.id, cardsMarkdown(run));
      } catch (err) {
        toast(errMsg(err), 'err');
      } finally {
        b.disabled = false;
      }
    }),
  );
  document.querySelectorAll<HTMLButtonElement>('.btn-export').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        // The switch decides: with "English original" showing, the English design is what gets exported.
        const p = await api.exportDesign(run.id, b.dataset.card || undefined, needsTranslation(run.language) && state.showEnglish);
        if (p) toast(t('toast.exported', { path: p }));
      } catch (err) {
        toast(errMsg(err), 'err');
      }
    }),
  );
  document.querySelectorAll<HTMLButtonElement>('.show-file').forEach((b) =>
    b.addEventListener('click', () => {
      if (run) api.showInFolder(run.id, b.dataset.path ?? '').catch((err) => toast(errMsg(err), 'err'));
    }),
  );
}
