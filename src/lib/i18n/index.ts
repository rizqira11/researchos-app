import { id } from "./id";

export type Lang = "en" | "id";
export const LANG_KEY = "researchos-lang";

let current: Lang = "en";

export const getLang = () => current;
export const setCurrentLang = (lang: Lang) => {
  current = lang;
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Entries with placeholders, longest first so the most specific one wins.
const patterns = Object.entries(id)
  .filter(([key]) => /\{[n\d]\}/.test(key))
  .sort(([a], [b]) => b.length - a.length)
  .map(([key, value]) => {
    const names = [...key.matchAll(/\{([n\d])\}/g)].map((m) => m[1]);
    const source = key
      .split(/(\{[n\d]\})/)
      .map((part) => (part === "{n}" ? "(\\d+)" : /^\{\d\}$/.test(part) ? "([\\s\\S]+?)" : escape(part)))
      .join("");
    return { re: new RegExp(`^${source}$`), names, value };
  });

const cache = new Map<string, string>();

function lookup(text: string): string {
  if (Object.hasOwn(id, text)) return id[text];
  if (text.length > 400) return text;
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  let out = text;
  for (const { re, names, value } of patterns) {
    const m = re.exec(text);
    if (!m) continue;
    out = value.replace(/\{([n\d])\}/g, (_, name) => {
      const arg = m[names.indexOf(name) + 1];
      return Object.hasOwn(id, arg) ? id[arg] : arg;
    });
    break;
  }
  if (cache.size > 5000) cache.clear();
  cache.set(text, out);
  return out;
}

/** Translates interface text. Text that is not in the dictionary is returned as is. */
export function t(text: string, tag?: string): string {
  if (current === "en") return text;
  const core = text.trim();
  if (!core) return text;
  const start = text.indexOf(core);
  const own = tag ? `${tag}|${core}` : "";
  const out = own && Object.hasOwn(id, own) ? id[own] : lookup(core);
  return text.slice(0, start) + out + text.slice(start + core.length);
}
