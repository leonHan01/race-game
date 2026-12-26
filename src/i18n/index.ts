import labels from './interface.en.json';
import catalog from './catalog.en.json';
import descriptions from './descriptions.en.json';
import { settings } from '../settings';

// The original Chinese names also identify models in search and project files.
// Translate only at display time, including labels composed with live telemetry.
const messages: Record<string, string> = { ...labels, ...catalog, ...descriptions };
const phrases = new Map<string, string[]>();
for (const key of Object.keys(messages)) {
  const candidates = phrases.get(key[0]) ?? [];
  candidates.push(key);
  phrases.set(key[0], candidates);
}
for (const candidates of phrases.values()) candidates.sort((a, b) => b.length - a.length);

const sourceCharacter = /[\p{Script=Han}，。：！、]/u;

export function english(source: string): string {
  if (!sourceCharacter.test(source)) return source;
  if (Object.hasOwn(messages, source)) return messages[source];

  // Match full sentences before short labels. Keep numbers, key names and
  // unknown text intact. Never cache a growing set of times and distances.
  const starts = /[\p{Script=Han}，。：！、]/gu;
  let result = '', cursor = 0;
  for (let match; (match = starts.exec(source));) {
    const key = phrases.get(match[0])?.find(candidate => source.startsWith(candidate, match.index));
    if (!key) continue;
    result += source.slice(cursor, match.index);
    const translation = messages[key];
    if (/[a-z0-9]$/i.test(result) && /^[a-z0-9]/i.test(translation)) result += ' ';
    result += translation;
    cursor = starts.lastIndex = match.index + key.length;
  }
  return result + source.slice(cursor);
}

export function t(source: string) {
  return settings.language === 'en' ? english(source) : source;
}

function updateDocumentLanguage() {
  document.documentElement.lang = settings.language;
  document.title = settings.language === 'en' ? 'DUSTLINE — Rally' : 'DUSTLINE — 尘途拉力';
  const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (description) description.content = settings.language === 'en'
    ? 'DUSTLINE Rally. Race through forests, gravel roads and mountain passes in 3D.'
    : 'DUSTLINE 尘途：松林、砂石与山间弯道，一场追逐极限的 3D 拉力计时赛。';
}

// Keep the canvas, input bindings, and dialog alive across language changes.
// Only text and human-readable attributes participate. Never touch data-* or values.
function visitText(root: Element, visit: (node: Text | Attr) => void) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    if (sourceCharacter.test(node.nodeValue!) && !node.parentElement?.hasAttribute('lang')) visit(node as Text);
  }
  const attributes = ['aria-label', 'aria-description', 'title', 'placeholder', 'alt', 'label'];
  for (const element of root.querySelectorAll('[aria-label],[aria-description],[title],[placeholder],[alt],[label]')) {
    for (const name of attributes) {
      const attribute = element.getAttributeNode(name);
      if (attribute && sourceCharacter.test(attribute.value)) visit(attribute);
    }
  }
}

export function localizePanel(root: Element) {
  if (settings.language === 'en') visitText(root, node => { node.nodeValue = english(node.nodeValue!); });
}

export function bindShell(root: Element) {
  const originals = new Map<Text | Attr, string>();
  visitText(root, node => originals.set(node, node.nodeValue!));
  return () => {
    updateDocumentLanguage();
    for (const [node, source] of originals) {
      node.nodeValue = t(source);
    }
  };
}
