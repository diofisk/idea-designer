// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { findPdfs } from './documents';
import { withSafeGit } from './gitEnv';
import type { ProjectInfo } from './types';

function parseGithub(input: string): { owner: string; repo: string; url: string } | null {
  const s = input.trim();
  let m = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/#?].*)?$/i.exec(s);
  if (!m) m = /^git@github\.com:([\w.-]+)\/([\w.-]+?)(?:\.git)?$/i.exec(s);
  if (!m) m = /^([\w.-]+)\/([\w.-]+)$/.exec(s);
  if (!m) return null;
  const owner = m[1];
  const repo = m[2].replace(/\.git$/i, '');
  return { owner, repo, url: `https://github.com/${owner}/${repo}.git` };
}

async function isFile(p: string): Promise<boolean> {
  try {
    return (await fs.stat(p)).isFile();
  } catch {
    return false;
  }
}

async function withPdfCount(info: ProjectInfo): Promise<ProjectInfo> {
  const pdfs = await findPdfs(info.path);
  return pdfs.length ? { ...info, pdfCount: pdfs.length } : info;
}

async function isDir(p: string): Promise<boolean> {
  try {
    return (await fs.stat(p)).isDirectory();
  } catch {
    return false;
  }
}

function git(args: string[], onProgress: (line: string) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('git', args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: withSafeGit() });
    let errText = '';
    const onData = (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      errText += text;
      for (const line of text.split(/\r|\n/)) {
        const t = line.trim();
        if (t) onProgress(t);
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', (err) => reject(new Error(`Could not run git: ${err.message}`)));
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`git ${args[0]} failed${errText.trim() ? `: ${errText.trim().split('\n').slice(-3).join(' ')}` : ''}`));
    });
  });
}

/**
 * Resolves what the user typed into a project folder.
 * A folder on disk wins; otherwise a GitHub repo is shallow-cloned into clonesDir.
 */
export async function resolveProject(
  input: string,
  clonesDir: string,
  onProgress: (line: string) => void = () => {},
): Promise<ProjectInfo> {
  const s = input.trim().replace(/^["']|["']$/g, '');
  if (!s) throw new Error('Choose a project folder or paste a GitHub URL.');

  if (await isDir(s)) {
    const abs = path.resolve(s);
    return withPdfCount({ path: abs, name: path.basename(abs), kind: 'local', source: abs });
  }
  if (await isFile(s)) {
    throw new Error(`"${path.basename(s)}" is a file. A project is always a folder: put the file in a folder of its own and choose that folder.`);
  }

  const gh = parseGithub(s);
  if (!gh) throw new Error(`"${s}" is not a folder on this machine or a GitHub repository.`);

  const hash = createHash('sha1').update(gh.url).digest('hex').slice(0, 8);
  const dir = path.join(clonesDir, `${gh.owner}-${gh.repo}-${hash}`);
  if (await isDir(path.join(dir, '.git'))) {
    onProgress(`Updating ${gh.owner}/${gh.repo}…`);
    await git(['-C', dir, 'fetch', '--depth', '1', 'origin'], onProgress);
    await git(['-C', dir, 'reset', '--hard', 'FETCH_HEAD'], onProgress);
  } else {
    await fs.mkdir(clonesDir, { recursive: true });
    onProgress(`Cloning ${gh.owner}/${gh.repo}…`);
    await git(['clone', '--depth', '1', '--single-branch', '--progress', gh.url, dir], onProgress);
  }
  return withPdfCount({ path: dir, name: gh.repo, kind: 'github', source: `https://github.com/${gh.owner}/${gh.repo}` });
}
