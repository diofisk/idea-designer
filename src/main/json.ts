// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Structured output without a schema-enforcing CLI: ask for JSON, pull it out, check its shape.

type Schema = {
  type?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  minItems?: number;
};

export function extractJson(text: string): unknown {
  const t = text.trim();
  const candidates: string[] = [];
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  if (fence) candidates.push(fence[1].trim());
  candidates.push(t);
  const first = t.indexOf('{');
  const last = t.lastIndexOf('}');
  if (first >= 0 && last > first) candidates.push(t.slice(first, last + 1));
  for (const c of candidates) {
    try {
      const v = JSON.parse(c) as unknown;
      if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    } catch {
      /* try the next candidate */
    }
  }
  return undefined;
}

/** A small structural check: types and required keys. Returns a reason or null. */
export function validateShape(value: unknown, schema: Schema, pathName = '$'): string | null {
  const type = schema.type;
  if (type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return `${pathName} must be an object`;
    const obj = value as Record<string, unknown>;
    for (const key of schema.required ?? []) if (!(key in obj)) return `${pathName}.${key} is missing`;
    for (const [key, sub] of Object.entries(schema.properties ?? {})) {
      if (key in obj) {
        const err = validateShape(obj[key], sub, `${pathName}.${key}`);
        if (err) return err;
      }
    }
    return null;
  }
  if (type === 'array') {
    if (!Array.isArray(value)) return `${pathName} must be an array`;
    // Empty arrays are schema-valid; the pipeline checks the arrays it actually depends on.
    if (schema.items) {
      for (let i = 0; i < value.length; i++) {
        const err = validateShape(value[i], schema.items, `${pathName}[${i}]`);
        if (err) return err;
      }
    }
    return null;
  }
  if (type === 'string') return typeof value === 'string' ? null : `${pathName} must be a string`;
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value) ? null : `${pathName} must be a number`;
  if (type === 'boolean') return typeof value === 'boolean' ? null : `${pathName} must be a boolean`;
  return null;
}

export function jsonInstruction(schema: object): string {
  return (
    '\n\n## Output format\n' +
    'Reply with one JSON object and nothing else: no prose before or after it and no code fences. ' +
    'It must match this JSON Schema exactly, including every required field:\n' +
    JSON.stringify(schema, null, 2)
  );
}

export function repairPrompt(schema: object, previous: string, reason: string): string {
  return (
    'Your previous reply had to be a single JSON object matching this JSON Schema:\n' +
    JSON.stringify(schema, null, 2) +
    `\n\nIt was rejected because: ${reason}.\n\nHere is the previous reply:\n<previous>\n${previous.slice(0, 20000)}\n</previous>\n\n` +
    'Return only the corrected JSON object. Keep the content, fix the structure.'
  );
}
