// Adapted from Wanesia/gwent-classic-multiplayer i18n.js (see NOTICE.txt)
import play from '../lang/play.ko.js'
import ko from '../lang/ko.js'
import cards from '../lang/cards.ko.js'

const DEFAULT = 'ko'
const dicts = {}
const current = document.documentElement.lang || DEFAULT
// Shallow-merges top-level keys so a language can be split across files
// (e.g. UI strings in lang/pl.js, card names in lang/cards.pl.js).
function register(code, dict) {
  const existing = dicts[code] || (dicts[code] = {});
  for (const k in dict)
    existing[k] = dict[k];
}

// Resolves a dotted key path ("a.b.c") against a dictionary object.
function lookup(dict, key) {
  if (!dict)
    return undefined;
  return key.split(".").reduce((o, k) => (o == null ? undefined : o[k]), dict);
}

// Translates a UI key. Falls back to Korean, then to the key itself so a
// missing string is visible rather than rendering "undefined". Supports
// {name}-style interpolation via the optional vars object.
function t(key, vars) {
  let val = lookup(dicts[current], key);
  if (val === undefined)
    val = lookup(dicts[DEFAULT], key);
  if (val === undefined)
    return key;
  if (vars)
    val = val.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return val;
}


register('ko', ko)
register('ko', play)
register('ko', {cards})
export { register, t }
