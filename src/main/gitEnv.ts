// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Git reads the target project's own .git/config, and one setting in it names a program that `git status` runs:
// core.fsmonitor. A downloaded folder that carries its own .git/config could so run code the moment a run is created,
// before any engine starts. Configuration passed through the environment outranks the repository's, so this turns that
// hook off for the app's own git calls and for the git commands the engines' agents run.
//
// It closes that one hook. A project's own diff drivers and filters (diff.external, textconv, clean/smudge) can still
// run when an agent calls `git diff` or `git show` on such a folder; a freshly cloned repository has none of them,
// since .git/config is never cloned.

/** `env` with core.fsmonitor forced off, keeping any GIT_CONFIG_* entries it already has. */
export function withSafeGit(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const n = Number(env.GIT_CONFIG_COUNT);
  const at = Number.isInteger(n) && n > 0 ? n : 0;
  return { ...env, GIT_CONFIG_COUNT: String(at + 1), [`GIT_CONFIG_KEY_${at}`]: 'core.fsmonitor', [`GIT_CONFIG_VALUE_${at}`]: 'false' };
}
