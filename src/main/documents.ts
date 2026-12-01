// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// PDFs in the project, made readable with their pictures.
// The Read tool of the bundled Claude Code sends a PDF of up to 10 pages whole, as a document the model sees page by page
// (text and images). A longer PDF needs Read's `pages` parameter, which shells out to pdftoppm; Windows machines rarely
// have it, so the read fails. Instead, long PDFs are split here into parts of at most 10 pages, cached outside the project
// (the project is never written to), and explore is told to read the parts in order. Only the Claude engine reads PDFs.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef, decodePDFRawStream, type PDFPage } from 'pdf-lib';
import { writeFileAtomic } from './fsx';
import { IGNORE_DIRS } from './snapshot';

const MAX_PDFS = 30;
// Read sends a PDF whole only up to 10 pages and a size limit; stay well under both.
const PART_PAGES = 10;
const PART_BYTES = 10 * 1024 * 1024;
// Bump when the splitting changes, so parts cached by an older version are rebuilt.
// 5 (2026-11-10): protected PDFs are no longer split (their parts were unreadable), and entries record their source.
const SPLIT_VERSION = 5;
/** A cache entry nobody has used for this long is deleted. */
const CACHE_KEEP_MS = 30 * 24 * 60 * 60 * 1000;
// Resource kinds a content stream refers to by name; anything it does not name is dropped from the page's copy.
const NAMED_RESOURCES = ['XObject', 'Font', 'ExtGState', 'Pattern', 'Shading', 'ColorSpace', 'Properties'];
const SCAN_DEPTH = 6;

export type PdfPart = { file: string; from: number; to: number };
export type PreparedPdf = { rel: string; pages: number; parts: PdfPart[]; note?: string };

/** Project-relative paths of the PDFs in the project, skipping build and dependency folders. */
export async function findPdfs(root: string): Promise<string[]> {
  const found: string[] = [];
  async function walk(dir: string, depth: number): Promise<void> {
    if (found.length >= MAX_PDFS || depth > SCAN_DEPTH) return;
    let items: import('node:fs').Dirent[];
    try {
      items = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const it of items) {
      if (found.length >= MAX_PDFS) return;
      const full = path.join(dir, it.name);
      if (it.isDirectory()) {
        if (IGNORE_DIRS.has(it.name) || it.name.startsWith('.')) continue;
        await walk(full, depth + 1);
      } else if (it.isFile() && it.name.toLowerCase().endsWith('.pdf')) {
        found.push(path.relative(root, full));
      }
    }
  }
  await walk(root, 0);
  return found.sort((a, b) => a.localeCompare(b));
}

/** A decoded content stream, or null when its filter is not supported. */
function decodeStream(st: unknown): string | null {
  if (!(st instanceof PDFRawStream)) return null;
  try {
    return Buffer.from(decodePDFRawStream(st).decode()).toString('latin1');
  } catch {
    return null;
  }
}

/** The decoded content stream(s) of a page, or null when one cannot be decoded. */
function pageContent(page: PDFPage): string | null {
  const ctx = page.doc.context;
  const contents = page.node.Contents();
  if (!contents) return '';
  const streams = contents instanceof PDFArray ? contents.asArray().map((r) => (r instanceof PDFRef ? ctx.lookup(r) : r)) : [contents];
  let text = '';
  for (const st of streams) {
    const t = decodeStream(st);
    if (t === null) return null;
    text += `${t}\n`;
  }
  return text;
}

/**
 * Gives every page, and everything it draws that has resources of its own (master-page forms, patterns, transparency
 * groups, annotation appearances), a resource dictionary holding only what its own content names. Many exported PDFs
 * (InDesign, Affinity Publisher, Canva) share one resource dictionary listing every image of the book; copying a single
 * page then drags in every image, so a one-page part weighs as much as the whole file (an 18 MB rulebook gave 26 parts
 * of 18 MB, too big for Read to show). Anything whose content cannot be decoded keeps its full resources.
 */
function pruneResources(doc: PDFDocument): void {
  const ctx = doc.context;
  const visited = new Set<string>();
  const RESOURCES = PDFName.of('Resources');

  const prunedDict = (resources: PDFDict, content: string): PDFDict => {
    const used = new Set<string>();
    for (const m of content.matchAll(/\/([^\s/[\]()<>{}%]+)/g)) used.add(m[1]);
    const pruned = ctx.obj({}) as PDFDict;
    for (const [key, value] of resources.entries()) {
      const sub = NAMED_RESOURCES.includes(key.asString().slice(1)) ? resources.lookup(key) : undefined;
      if (!(sub instanceof PDFDict)) {
        pruned.set(key, value);
        visit(value);
        continue;
      }
      const kept = ctx.obj({}) as PDFDict;
      for (const [name, ref] of sub.entries()) {
        if (!used.has(name.asString().slice(1)) && !used.has(name.decodeText())) continue;
        kept.set(name, ref);
        visit(ref);
      }
      pruned.set(key, kept);
    }
    return pruned;
  };

  // Walks everything reachable from a kept resource; any stream with its own /Resources gets pruned by its own content.
  const visit = (obj: unknown): void => {
    if (obj instanceof PDFRef) {
      const id = obj.toString();
      if (visited.has(id)) return;
      visited.add(id);
      obj = ctx.lookup(obj);
    }
    if (obj instanceof PDFRawStream) {
      const resources = obj.dict.lookup(RESOURCES);
      const content = resources instanceof PDFDict ? decodeStream(obj) : null;
      if (resources instanceof PDFDict && content !== null) obj.dict.set(RESOURCES, prunedDict(resources, content));
      visitDict(obj.dict, content !== null);
    } else if (obj instanceof PDFDict) {
      visitDict(obj, false);
    } else if (obj instanceof PDFArray) {
      for (const item of obj.asArray()) visit(item);
    }
  };
  const visitDict = (dict: PDFDict, resourcesDone: boolean): void => {
    for (const [key, value] of dict.entries()) {
      const k = key.asString();
      if (k === '/Parent' || (k === '/Resources' && resourcesDone)) continue;
      visit(value);
    }
  };

  for (const page of doc.getPages()) {
    const resources = page.node.Resources();
    const content = resources ? pageContent(page) : null;
    if (resources && content !== null) page.node.set(RESOURCES, prunedDict(resources, content));
    const annots = page.node.get(PDFName.of('Annots'));
    if (annots) visit(annots);
  }
}

async function savePart(src: PDFDocument, from: number, to: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const indices = Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i);
  for (const page of await doc.copyPages(src, indices)) doc.addPage(page);
  return doc.save();
}

/** Splits pages from..to (1-based, inclusive) into parts that fit Read's whole-PDF limits. */
async function splitRange(src: PDFDocument, from: number, to: number, out: { from: number; to: number; bytes: Uint8Array }[]): Promise<void> {
  const bytes = await savePart(src, from, to);
  if (bytes.length > PART_BYTES && to > from) {
    const mid = Math.floor((from + to) / 2);
    await splitRange(src, from, mid, out);
    await splitRange(src, mid + 1, to, out);
    return;
  }
  out.push({ from, to, bytes });
}

/** The manifest of a cache entry: the prepared parts, and the PDF they were split from. */
type CacheManifest = PreparedPdf & { source?: string };

const sourceKey = (abs: string) => (process.platform === 'win32' ? path.resolve(abs).toLowerCase() : path.resolve(abs));

/**
 * Deletes cache entries that can never be used again or have not been used for a month: an earlier split of a PDF
 * that has since changed (`current` maps each PDF just prepared to the entry now in use), an entry from before
 * sources were recorded (an older split version, whose key no longer matches anything), and anything stale. The cache
 * once held 519 MB for two PDFs, 467 MB of it an orphaned earlier split. Best effort: a failure here never matters.
 */
async function pruneCache(cacheDir: string, current: Map<string, string>): Promise<void> {
  let names: string[];
  try {
    names = await fs.readdir(cacheDir);
  } catch {
    return;
  }
  const cutoff = Date.now() - CACHE_KEEP_MS;
  const inUse = new Set(current.values());
  for (const name of names) {
    if (!/^[0-9a-f]{16}$/.test(name) || inUse.has(name)) continue;
    const dir = path.join(cacheDir, name);
    const manifest = path.join(dir, 'manifest.json');
    let drop: boolean;
    try {
      const m = JSON.parse(await fs.readFile(manifest, 'utf8')) as CacheManifest;
      drop = !m.source || current.has(sourceKey(m.source)) || (await fs.stat(manifest)).mtimeMs < cutoff;
    } catch {
      // No manifest: a split that is still running, or one that never finished. Only an old one is litter.
      const st = await fs.stat(dir).catch(() => null);
      drop = Boolean(st?.isDirectory() && st.mtimeMs < cutoff);
    }
    if (drop) await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function prepareOne(root: string, rel: string, cacheDir: string, current: Map<string, string>): Promise<PreparedPdf> {
  const abs = path.join(root, rel);
  const stat = await fs.stat(abs);
  const key = createHash('sha1').update(`v${SPLIT_VERSION}|${path.resolve(abs)}|${stat.size}|${stat.mtimeMs}`).digest('hex').slice(0, 16);
  current.set(sourceKey(abs), key);
  const dir = path.join(cacheDir, key);
  const manifest = path.join(dir, 'manifest.json');
  try {
    const cached = JSON.parse(await fs.readFile(manifest, 'utf8')) as CacheManifest;
    await Promise.all(cached.parts.map((p) => fs.access(p.file)));
    // The manifest's date is the entry's "last used": written once, then only touched, so a hit never rewrites it.
    const now = new Date();
    await fs.utimes(manifest, now, now).catch(() => {});
    return { rel, pages: cached.pages, parts: cached.parts, note: cached.note };
  } catch {
    // not cached yet, or a part went missing
  }

  let src: PDFDocument;
  try {
    src = await PDFDocument.load(await fs.readFile(abs), { ignoreEncryption: true, updateMetadata: false });
  } catch (err) {
    return { rel, pages: 0, parts: [], note: `could not be opened (${(err as Error).message.split('\n')[0]}), so its pages were not read` };
  }
  // A protected PDF loads, but its pages stay encrypted: split parts are unreadable, and the Read tool refuses the
  // original too. Say so instead of spending a reading session per part on blank pages.
  if (src.isEncrypted) {
    return { rel, pages: 0, parts: [], note: 'is password-protected, so its pages cannot be read; save a copy without protection into the project and run again' };
  }
  const pages = src.getPageCount();
  if (pages <= PART_PAGES && stat.size <= PART_BYTES) return { rel, pages, parts: [{ file: abs, from: 1, to: pages }] };
  pruneResources(src);

  const chunks: { from: number; to: number; bytes: Uint8Array }[] = [];
  for (let from = 1; from <= pages; from += PART_PAGES) await splitRange(src, from, Math.min(pages, from + PART_PAGES - 1), chunks);

  await fs.mkdir(dir, { recursive: true });
  const base = path.basename(rel, path.extname(rel)).replace(/[^\w.-]+/g, '_').slice(0, 60) || 'document';
  const pad = (n: number) => String(n).padStart(3, '0');
  const parts: PdfPart[] = [];
  for (const c of chunks) {
    const file = path.join(dir, `${base}.p${pad(c.from)}-${pad(c.to)}.pdf`);
    await fs.writeFile(file, c.bytes);
    parts.push({ file, from: c.from, to: c.to });
  }
  const heavy = chunks.filter((c) => c.bytes.length > PART_BYTES);
  const result: PreparedPdf = {
    rel,
    pages,
    parts,
    note: heavy.length ? `page(s) ${heavy.map((c) => c.from).join(', ')} are too large to show as pictures; read what you can and say which pages you could not see` : undefined,
  };
  // Written last and whole, so an entry with a manifest is a complete one.
  const record: CacheManifest = { ...result, source: path.resolve(abs) };
  await writeFileAtomic(manifest, JSON.stringify(record, null, 2));
  return result;
}

/** Splits every long PDF in the project into readable parts (cached). Never throws for a single bad file. */
export async function preparePdfs(root: string, cacheDir: string, onSplit: (doc: PreparedPdf) => void = () => {}): Promise<PreparedPdf[]> {
  const out: PreparedPdf[] = [];
  const current = new Map<string, string>();
  for (const rel of await findPdfs(root)) {
    try {
      const doc = await prepareOne(root, rel, cacheDir, current);
      onSplit(doc);
      out.push(doc);
    } catch (err) {
      out.push({ rel, pages: 0, parts: [], note: `could not be read (${(err as Error).message.split('\n')[0]})` });
    }
  }
  await pruneCache(cacheDir, current).catch(() => {});
  return out;
}

/**
 * The {{documents_block}} text. With `notes` (explore), the app has already read every page and the notes are the
 * reading; the parts stay listed for a closer look at a picture. Without notes (expand), the parts are there to open
 * the pages the design touches.
 */
export function documentsBlock(docs: PreparedPdf[], whole = true, notes = ''): string {
  if (!docs.length) return '';
  const where = docs.map((d) => {
    const head = `- ${d.rel}${d.pages ? ` (${d.pages} pages)` : ''}${d.note ? `: ${d.note}` : ''}`;
    if (!d.parts.length) return head;
    if (d.parts.length === 1) return `${head}: ${d.parts[0].file}`;
    return [`${head}, in parts:`, ...d.parts.map((p) => `  - pages ${p.from}-${p.to}: ${p.file}`)].join('\n');
  });
  const opening = 'The Read tool shows a PDF of up to 10 pages whole: its text, and each page as a picture. Longer PDFs have been split into parts of at most 10 pages, outside the project; open those parts, never the original, and never use the `pages` parameter (it is not available here).';
  if (whole && notes.trim()) {
    return [
      '',
      'The project has PDF files, and the app has already read them, page by page. The notes below are that reading: treat everything in them as part of the project, as closely as if you had read the pages yourself, and base the brief on all of it, not on a sample. Pages marked as not read (very long documents are capped) are yours to open from the parts listed. For a rulebook, gamebook, manual or manuscript, the PDF is the project.',
      '',
      `${opening} Open a part only when you want to look closer at a page: a picture, a card, a board, a layout. The pictures on the pages do not count toward the eight-image limit for separate image files.`,
      '',
      ...where,
      '',
      '<pdf_notes>',
      notes.trim(),
      '</pdf_notes>',
      '',
    ].join('\n');
  }
  return [
    '',
    `The project has PDF files. ${opening} ` +
      (whole
        ? 'Read every part of every PDF, every page, in order. Do not skim or sample: for a rulebook, gamebook, manual or manuscript the PDF is the project.'
        : 'Open the parts that hold the pages this design touches, so you name real pages, sections and components.') +
      ' Look closely at the pictures on the pages (board, cards, components, diagrams, maps, layout): they show what the reader or player actually sees. They do not count toward the eight-image limit for separate image files.',
    '',
    ...where,
    '',
  ].join('\n');
}

/** The block for engines that cannot read PDFs. */
export function documentsUnreadableBlock(rels: string[]): string {
  if (!rels.length) return '';
  return `\nThe project has PDF files this engine cannot read: ${rels.join(', ')}. Say so in the brief under ## Kind, and work from everything else.\n`;
}

// ---------- the light read: the PDFs' text, pulled out on this computer (2026-11-19) ----------
// A run on a folder of trading books (10,116 pages) cost $31: every page went to Opus as text and as a picture. Now
// the text is pulled out here, for nothing, and only the text is read, by the cheapest model, unless the person asks
// for the pictures too (Settings, "Read PDF images as well"). A page whose text is this short is a picture or blank.
const TEXT_VERSION = 1;
export const MIN_PAGE_CHARS = 25;

/** The text of every page of a PDF, cached by path, size and date like the parts; null when it cannot be read. */
export async function pdfPageTexts(file: string, cacheDir: string): Promise<string[] | null> {
  const abs = path.resolve(file);
  const stat = await fs.stat(abs);
  const key = createHash('sha1').update(`t${TEXT_VERSION}|${abs}|${stat.size}|${stat.mtimeMs}`).digest('hex').slice(0, 20);
  const cached = path.join(cacheDir, 'text', `${key}.json`);
  try {
    const pages = JSON.parse(await fs.readFile(cached, 'utf8')) as unknown;
    if (Array.isArray(pages) && pages.every((p) => typeof p === 'string')) return pages as string[];
  } catch {
    // not extracted yet
  }
  try {
    const { extractText, getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(new Uint8Array(await fs.readFile(abs)));
    const { text } = await extractText(pdf, { mergePages: false });
    const pages = (text as string[]).map((t) => t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim());
    await fs.mkdir(path.dirname(cached), { recursive: true });
    await writeFileAtomic(cached, JSON.stringify(pages));
    return pages;
  } catch {
    return null;
  }
}

export type TextChunk = { from: number; to: number; text: string; pages: number };

/**
 * A PDF's pages with text, grouped into reading sessions of about `maxChars` (and at most `maxPages` pages), each page
 * under its own heading; pages without text are listed apart. Page numbers count from 1, as in the file.
 */
export function textChunks(pages: string[], maxChars = 40_000, maxPages = 40): { chunks: TextChunk[]; empty: number[] } {
  const chunks: TextChunk[] = [];
  const empty: number[] = [];
  let cur: TextChunk | null = null;
  pages.forEach((raw, i) => {
    const n = i + 1;
    if (raw.replace(/\s+/g, '').length < MIN_PAGE_CHARS) {
      empty.push(n);
      return;
    }
    // A single page longer than a session holds is cut: notes on most of it beat no notes.
    const body = `#### Page ${n}\n\n${raw.length > maxChars ? `${raw.slice(0, maxChars)}\n(The rest of this page's text was cut.)` : raw}\n\n`;
    if (cur && (cur.text.length + body.length > maxChars || cur.pages >= maxPages)) {
      chunks.push(cur);
      cur = null;
    }
    cur = cur ? { ...cur, to: n, text: cur.text + body, pages: cur.pages + 1 } : { from: n, to: n, text: body, pages: 1 };
  });
  if (cur) chunks.push(cur);
  return { chunks, empty };
}

/** Page numbers as ranges, "3, 7-9, 12". */
export function pageRanges(pages: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    let j = i;
    while (j + 1 < pages.length && pages[j + 1] === pages[j] + 1) j++;
    out.push(i === j ? String(pages[i]) : `${pages[i]}-${pages[j]}`);
    i = j;
  }
  return out.join(', ');
}

// ---------- notes already paid for ----------
// The notes on a stretch of pages depend only on what was read, how (text or pictures), and by which model at which
// effort: the same key never pays twice, on a Read again, on another seed's reading, or after one PDF of many changed.
const NOTES_VERSION = 1;

export function notesKey(parts: { mode: 'text' | 'images'; model: string; effort: string; content: string }): string {
  return createHash('sha256').update(JSON.stringify({ v: NOTES_VERSION, ...parts })).digest('hex').slice(0, 40);
}

export async function cachedNotes(cacheDir: string, key: string): Promise<string | null> {
  const file = path.join(cacheDir, 'notes', `${key}.md`);
  try {
    const text = await fs.readFile(file, 'utf8');
    // Touched on use, so a later clean-up can tell notes in use from notes nobody needs.
    const now = new Date();
    await fs.utimes(file, now, now).catch(() => {});
    return text;
  } catch {
    return null;
  }
}

export async function saveNotes(cacheDir: string, key: string, text: string): Promise<void> {
  await fs.mkdir(path.join(cacheDir, 'notes'), { recursive: true });
  await writeFileAtomic(path.join(cacheDir, 'notes', `${key}.md`), text);
}

/** What a part file holds, for the notes key of a reading with pictures. */
export async function fileHash(file: string): Promise<string> {
  return createHash('sha256').update(await fs.readFile(file)).digest('hex');
}
