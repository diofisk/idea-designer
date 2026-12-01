// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// "What should it know?" can come from a file: a .txt, or a .docx whose text is extracted with mammoth.
// The text lands in the composer box, where the person can still read and edit it; nothing here touches the project.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import mammoth from 'mammoth';

/** The note goes into the explore prompt whole; past this it is cut, and the person is told. */
const MAX_CHARS = 40_000;

export const CONTEXT_FILE_EXTENSIONS = ['txt', 'docx'];

export type ContextFile = { name: string; text: string; truncated: boolean };

export async function readContextFile(file: string): Promise<ContextFile> {
  const ext = path.extname(file).toLowerCase().slice(1);
  let text: string;
  if (ext === 'txt') {
    text = (await fs.readFile(file, 'utf8')).replace(/^﻿/, '');
  } else if (ext === 'docx') {
    text = (await mammoth.extractRawText({ path: file })).value;
  } else {
    throw new Error('Only .txt and .docx files can be loaded.');
  }
  text = text.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!text) throw new Error(`${path.basename(file)} has no text in it.`);
  const truncated = text.length > MAX_CHARS;
  return { name: path.basename(file), text: truncated ? text.slice(0, MAX_CHARS) : text, truncated };
}
