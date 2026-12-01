// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The engine, model, per-step and language controls of the Settings drawer, and the line beside Design it that says what a run will use.

import type { BackendId, Effort, Language, ModelEntry, SettingsView, TunedStep } from '../main/types';
import { BACKEND_IDS, BACKEND_LABEL, EFFORTS, LANGUAGES, LANGUAGE_LABEL, MAIN_MODEL, TUNED_STEPS, UI_LANGUAGES, UI_LANGUAGE_LABEL } from '../main/types';
import { t, listAnd, type MsgKey } from './i18n';
import { readingHere } from './readingCard';
import { setupButtons } from './setupWizard';
import { state, engine, modelsFor, modelLabel, engineStatus } from './state';
import { api, $, esc } from './ui';

/**
 * What each step cost on Claude Opus 5.5 at high effort, in dollars: the typical value over the author's runs up to
 * 2026-11-11. The focus step had not run yet; its value is a guess from its budget. Rough on purpose: the estimates
 * in Settings and beside Design it only say which setup costs about what.
 */
// Reading the PDFs costs what the project's PDFs hold, so it has no estimate and is left out of the run's.
const STEP_BASE_COST: Record<TunedStep, number> = { read: 0, explore: 2.6, focus: 0.6, diverge: 0.5, judge: 0.3, expand: 2.2, handoff: 2.1 };
/** How effort scales a step's cost compared with high. A guess, not a measurement: more effort means more thinking tokens. */
const EFFORT_COST: Record<Effort, number> = { low: 0.45, medium: 0.7, high: 1, xhigh: 1.4, max: 1.9 };

/** A step and an effort as Settings names them. */
const tunedLabel = (step: TunedStep): string => t(`tuned.${step}` satisfies MsgKey);
const effortName = (effort: Effort): string => t(`effort.${effort}` satisfies MsgKey);

/** The model and effort a step of the next run gets, and what that costs; cost is undefined when the model's price is unknown. */
function stepSetup(s: SettingsView, step: TunedStep): { model: string; effort: Effort; cost?: number } {
  const main = s.models[s.backend];
  const chosen = s.stepModels[s.backend]?.[step];
  const model = chosen === MAIN_MODEL ? main : chosen || s.stepDefaults.models[s.backend]?.[step] || main;
  const effort = s.stepEfforts[step] ?? s.stepDefaults.efforts[step];
  const factor = s.priceFactor[model.toLowerCase()];
  return { model, effort, cost: factor === undefined ? undefined : STEP_BASE_COST[step] * factor * EFFORT_COST[effort] };
}

/** A rough range for a first idea on a project (it reads the project) and for each next one (it starts from that reading). */
export function runEstimate(s: SettingsView): { first: string; next: string } | null {
  const steps = TUNED_STEPS.filter((step) => step !== 'read').map((step) => ({ step, ...stepSetup(s, step) }));
  if (steps.some((x) => x.cost === undefined)) return null;
  const sum = (list: typeof steps) => list.reduce((a, x) => a + (x.cost ?? 0), 0);
  const range = (n: number) => `$${Math.max(1, Math.floor(n * 0.8))}–${Math.ceil(n * 1.25)}`;
  return { first: range(sum(steps)), next: range(sum(steps.filter((x) => x.step !== 'explore'))) };
}

/** The "Each step" table in Settings: per step, its model and its effort, each "Recommended" until the person picks. */
function renderStepTable(): void {
  const s = state.settings;
  if (!s) return;
  const main = s.models[s.backend];
  const models = modelsFor(s.backend);
  // Short names in a narrow drawer: "Claude Opus 5.5" reads as "Opus 5.5".
  const name = (id: string) => modelLabel(s.backend, id).replace(/^Claude /, '');
  const table = $('#step-table');
  // Only the Claude engine reads PDFs, so only there is the reading a step of its own.
  table.innerHTML = TUNED_STEPS.filter((step) => step !== 'read' || s.backend === 'claude').map((step) => {
    const rec = s.stepDefaults.models[s.backend]?.[step];
    const chosen = s.stepModels[s.backend]?.[step] ?? '';
    const options = [
      `<option value="">${esc(t('steps.recommended', { name: name(rec || main) }))}</option>`,
      rec && rec !== main ? `<option value="${MAIN_MODEL}">${esc(t('steps.mainModel', { name: name(main) }))}</option>` : '',
      ...models.filter((m) => m.group !== 'other').map((m) => `<option value="${esc(m.id)}">${esc(name(m.id))}</option>`),
      chosen && chosen !== MAIN_MODEL && !models.some((m) => m.id === chosen) ? `<option value="${esc(chosen)}">${esc(chosen)}</option>` : '',
    ].join('');
    const efforts =
      `<option value="">${esc(t('steps.recommended', { name: effortName(s.stepDefaults.efforts[step]) }))}</option>` +
      EFFORTS.map((e) => `<option value="${e}">${esc(effortName(e))}</option>`).join('');
    const cost = step === 'read' ? undefined : stepSetup(s, step).cost;
    return `<div class="step-row">
        <span class="step-name">${esc(tunedLabel(step))}</span>
        <span class="step-cost">${cost === undefined ? '' : esc(t('steps.about', { cost: `$${cost < 0.1 ? cost.toFixed(2) : cost.toFixed(1)}` }))}</span>
        <select data-step-model="${step}" aria-label="${esc(t('steps.modelAria', { step: tunedLabel(step) }))}">${options}</select>
        <select data-step-effort="${step}" aria-label="${esc(t('steps.effortAria', { step: tunedLabel(step) }))}">${efforts}</select>
      </div>`;
  }).join('');
  table.querySelectorAll<HTMLSelectElement>('select[data-step-model]').forEach((sel) => (sel.value = s.stepModels[s.backend]?.[sel.dataset.stepModel as TunedStep] ?? ''));
  table.querySelectorAll<HTMLSelectElement>('select[data-step-effort]').forEach((sel) => (sel.value = s.stepEfforts[sel.dataset.stepEffort as TunedStep] ?? ''));
  const est = runEstimate(s);
  $('#step-cost').textContent = est
    ? t('steps.estimate', est)
    : t(s.backend === 'codex' ? 'steps.noEstimateCodex' : 'steps.noEstimate');
}

/** A change in the "Each step" table: one step's model or effort; '' goes back to the recommended one. */
export async function setStep(sel: HTMLSelectElement): Promise<void> {
  const s = state.settings;
  if (!s) return;
  if (sel.dataset.stepModel) {
    state.settings = await api.saveSettings({ stepModels: { [s.backend]: { [sel.dataset.stepModel]: sel.value } } });
  } else if (sel.dataset.stepEffort) {
    state.settings = await api.saveSettings({ stepEfforts: { [sel.dataset.stepEffort]: EFFORTS.includes(sel.value as Effort) ? (sel.value as Effort) : null } });
  }
  syncEngineControls();
}

/** Back to the recommended model and effort for every step of the engine in use. */
export async function resetSteps(): Promise<void> {
  const s = state.settings;
  if (!s) return;
  state.settings = await api.saveSettings({ resetSteps: s.backend });
  syncEngineControls();
}

export function effortLabel(effort: Effort | undefined): string {
  return effort ? t('run.effortOf', { effort: effortName(effort) }) : t('run.effortPerStep');
}

function fillModelSelect(sel: HTMLSelectElement, id: BackendId, selected: string): void {
  const models = modelsFor(id);
  const groups: Array<[string, ModelEntry['group']]> = [
    [t('models.current'), 'current'],
    [t('models.older'), 'older'],
    [t(id === 'opencode' ? 'models.otherProviders' : 'models.aliases'), 'other'],
  ];
  let html = '';
  for (const [label, group] of groups) {
    const items = models.filter((m) => m.group === group);
    if (!items.length) continue;
    html += `<optgroup label="${esc(label)}">${items
      .map((m) => `<option value="${esc(m.id)}">${esc(m.label)}${m.note ? ` · ${esc(m.note)}` : ''}</option>`)
      .join('')}</optgroup>`;
  }
  if (selected && !models.some((m) => m.id.toLowerCase() === selected.toLowerCase())) {
    html += `<optgroup label="${esc(t('models.custom'))}"><option value="${esc(selected)}">${esc(selected)}</option></optgroup>`;
  }
  if (!html) html = `<option value="${esc(selected)}">${esc(selected || t('models.default'))}</option>`;
  sel.innerHTML = html;
  sel.value = selected;
}

/**
 * The translation model picker: the engine's models, the suggested one (cheapest reliable) marked, and "Same as the
 * main model" (stored as '').
 */
function fillTranslationSelect(sel: HTMLSelectElement, id: BackendId, selected: string, suggested: string): void {
  fillModelSelect(sel, id, selected);
  for (const o of Array.from(sel.options)) {
    if (o.value && o.value === suggested) o.textContent = t('models.suggestedTranslation', { name: o.textContent ?? '' });
  }
  const same = document.createElement('option');
  same.value = '';
  same.textContent = t(suggested ? 'models.sameAsMain' : 'models.sameAsMainFree');
  sel.insertBefore(same, sel.firstChild);
  sel.value = selected;
}

/** Keep the composer and the settings drawer showing the same engine and model. */
export function syncEngineControls(): void {
  const s = state.settings;
  if (!s) return;
  fillModelSelect($('#settings-model'), s.backend, s.models[s.backend]);
  fillTranslationSelect($('#settings-translation-model'), s.backend, s.translationModels[s.backend] ?? '', s.translationDefaults[s.backend] ?? '');
  renderStepTable();
  const lang = $<HTMLSelectElement>('#settings-language');
  lang.innerHTML = LANGUAGES.map((l) => `<option value="${l}">${esc(LANGUAGE_LABEL[l])}</option>`).join('');
  lang.value = s.language;
  // The language of the app, in Settings' head and in the wizard, and the wizard's own "Results in".
  for (const id of ['#settings-ui-language', '#setup-ui-language']) {
    const pick = $<HTMLSelectElement>(id);
    pick.innerHTML = UI_LANGUAGES.map((l) => `<option value="${l}">${esc(UI_LANGUAGE_LABEL[l])}</option>`).join('');
    pick.value = s.uiLanguage;
  }
  const results = $<HTMLSelectElement>('#setup-language');
  results.innerHTML = lang.innerHTML;
  results.value = s.language;
  $('#each-step-hint').innerHTML = t('settings.eachStepHintHtml', {
    link: `<button type="button" class="tab-link" data-go-tab="engine" data-go-field="settings-model" title="${esc(t('settings.mainModelLinkTitle'))}">`,
    '/link': '</button>',
  });
  $<HTMLInputElement>('#settings-review-brief').checked = s.reviewBrief;
  $<HTMLInputElement>('#settings-hold').checked = s.holdToSeed;
  $<HTMLInputElement>('#settings-pdf-images').checked = s.pdfImages;
  renderEngines();
  renderAuth();
  renderRunWith();
  const e = engine(s.backend);
  $('#model-hint').textContent = e ? t('models.listSource', { source: e.modelsSource }) : '';
  $<HTMLInputElement>('#cmd-codex').value = s.commands.codex;
  $<HTMLInputElement>('#cmd-opencode').value = s.commands.opencode;
}

/**
 * Home has no pickers (2026-11-11, at the author's request): the seed says in one friendly line what the next run
 * will use, and points to Settings, where the engine, the model, the effort and the language are chosen.
 */
export function renderRunWith(): void {
  const s = state.settings;
  if (!s) return;
  const su = state.setup?.find((x) => x.backend === s.backend);
  const box = $('#run-with');
  const settingsLink = { link: '<button type="button" class="link" data-settings-tab="engine">', '/link': '</button>' };
  // While this project is being read out of sight, the line says why Design it waits.
  if (readingHere()) {
    box.className = 'say';
    box.innerHTML = t('runWith.readingHtml');
    return;
  }
  if (su && !su.ready) {
    box.className = 'say warn';
    box.innerHTML = t('runWith.notSetUpHtml', { engine: esc(BACKEND_LABEL[s.backend]), ...settingsLink });
    return;
  }
  const main = s.models[s.backend];
  const others = [...new Set(TUNED_STEPS.filter((step) => step !== 'read').map((step) => stepSetup(s, step).model).filter((m) => m !== main))].map((m) => esc(modelLabel(s.backend, m)));
  const custom = Object.keys(s.stepModels[s.backend] ?? {}).length > 0 || Object.keys(s.stepEfforts).length > 0;
  const mix = others.length ? t('runWith.mix', { models: listAnd(others) }) : '';
  const est = runEstimate(s);
  box.className = 'say';
  box.innerHTML = [
    t(custom ? 'runWith.customHtml' : 'runWith.recommendedHtml', { engine: `${esc(BACKEND_LABEL[s.backend])} · ${esc(modelLabel(s.backend, main))}`, mix, language: esc(LANGUAGE_LABEL[s.language]) }),
    est ? esc(t('runWith.cost', est)) : '',
    t('runWith.moreHtml', settingsLink),
  ]
    .filter(Boolean)
    .join(' ');
}

function renderEngines(): void {
  const s = state.settings;
  if (!s) return;
  $('#engines').innerHTML = BACKEND_IDS.map((id) => {
    const e = engine(id);
    // Not installed or not signed in is said in those words, with the button that fixes it.
    const su = state.setup?.find((x) => x.backend === id);
    // A ready engine says so in one word; its version and sign-in are a hover away.
    const found = engineStatus(e);
    const st = !su ? found : su.ready ? { text: t('badge.ready'), cls: 'ok' } : { text: t(su.installed ? 'badge.signIn' : 'badge.notInstalled'), cls: 'warn' };
    const fix = su ? setupButtons(su) : '';
    return `
      <label class="engine ${s.backend === id ? 'selected' : ''}">
        <input type="radio" name="engine" value="${id}" ${s.backend === id ? 'checked' : ''}>
        <div class="engine-body">
          <div class="engine-head"><b>${esc(BACKEND_LABEL[id])}</b><span class="badge ${st.cls}" title="${esc(found.text)}">${esc(st.text)}</span></div>
          <div class="hint">${esc(t(`engine.note.${id}` satisfies MsgKey))}</div>
          ${fix || (e?.error ? `<div class="hint err">${esc(t(`engine.loginHint.${id}` satisfies MsgKey))}</div>` : '')}
        </div>
      </label>`;
  }).join('');
  $('#engines')
    .querySelectorAll<HTMLInputElement>('input[name="engine"]')
    .forEach((r) => r.addEventListener('change', () => void setBackend(r.value as BackendId)));
}

export function renderAuth(): void {
  const s = state.settings;
  const pill = $('#auth-pill');
  if (!s) return;
  const e = engine(s.backend);
  const label = `${BACKEND_LABEL[s.backend]} · ${modelLabel(s.backend, s.models[s.backend])}`;
  pill.textContent = label;
  pill.className = `pill ${e?.error ? 'warn' : e ? 'ok' : ''}`;
  // The API key field is the chosen engine's: Anthropic for Claude, OpenAI for Codex, one key per provider for OpenCode.
  const b = s.backend;
  $('#apikey-label').textContent = t(b === 'codex' ? 'settings.apiKeyCodex' : b === 'opencode' ? 'settings.apiKeyOpencode' : 'settings.apiKey');
  $<HTMLInputElement>('#apikey').placeholder = b === 'claude' ? 'sk-ant-…' : b === 'codex' ? 'sk-…' : t('apikey.placeholder');
  $('#apikey-provider').classList.toggle('hidden', b !== 'opencode');
  $('#apikey-saved').classList.toggle('hidden', b !== 'opencode' || !s.opencodeKeys.length);
  if (b === 'opencode') void renderProviderKeys();
  $('#apikey-hint').textContent =
    b === 'codex'
      ? t(s.hasCodexKey ? 'apikey.codexSaved' : 'apikey.codexNone')
      : b === 'opencode'
        ? t('apikey.opencodeHint')
        : t(s.hasApiKey ? 'apikey.saved' : s.hasEnvKey ? 'apikey.env' : s.hasLocalLogin ? 'apikey.login' : 'apikey.none');
}

let providers: { id: string; name: string }[] | null = null;
const providerName = (id: string): string => providers?.find((p) => p.id === id)?.name ?? id;

/** OpenCode's provider picker, filled once, and the providers that have a key, each with a way to remove it. */
async function renderProviderKeys(): Promise<void> {
  providers ??= await api.opencodeProviders().catch(() => []);
  const pick = $<HTMLSelectElement>('#apikey-provider');
  if (!pick.options.length) pick.innerHTML = providers.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  $('#apikey-saved').innerHTML = (state.settings?.opencodeKeys ?? [])
    .map((id) => {
      const name = providerName(id);
      const label = esc(t('apikey.remove', { provider: name }));
      return `<span class="key-chip">${esc(name)}<button type="button" class="key-remove" data-remove-key="${esc(id)}" title="${label}" aria-label="${label}">×</button></span>`;
    })
    .join('');
}

export async function setBackend(id: BackendId): Promise<void> {
  state.settings = await api.saveSettings({ backend: id });
  syncEngineControls();
}

export async function setModel(model: string): Promise<void> {
  const s = state.settings;
  if (!s || !model.trim()) return;
  state.settings = await api.saveSettings({ models: { [s.backend]: model.trim() } });
  syncEngineControls();
}

export async function setLanguage(value: string): Promise<void> {
  if (!LANGUAGES.includes(value as Language)) return;
  state.settings = await api.saveSettings({ language: value as Language });
}
