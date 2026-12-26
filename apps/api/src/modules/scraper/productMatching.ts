import type { HardwareCategory } from '@ibuildit/shared';

/**
 * Decides whether a store listing sells one of our products, from its title.
 *
 * A wrong match shows customers a wrong price, while a missed match only hides
 * one store, so anything that contradicts the product name is rejected.
 */

export interface ProductTarget {
  id: string;
  name: string;
  slug: string;
  sku: string;
  mpn?: string | null;
  ean?: string | null;
  /** Falls back to the maker named in `name` when missing. */
  brand?: string | null;
  category: HardwareCategory;
}

export type MatchTarget = Pick<
  ProductTarget,
  'name' | 'sku' | 'mpn' | 'ean' | 'brand' | 'category'
>;

export interface CandidateIdentifiers {
  sku?: string;
  mpn?: string;
  ean?: string;
}

// ---------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------

/** Maker -> the ways stores write it. Sub-brands (ROG, AORUS) count as the maker. */
const MAKERS: Record<string, string[]> = {
  adata: ['adata', 'xpg'],
  amd: ['amd', 'ryzen'],
  antec: ['antec'],
  arctic: ['arctic'],
  asrock: ['asrock'],
  asus: ['asus', 'rog'],
  'be quiet': ['be quiet', 'bequiet'],
  coolermaster: ['cooler master', 'coolermaster'],
  corsair: ['corsair'],
  crucial: ['crucial'],
  deepcool: ['deepcool', 'deep cool'],
  evga: ['evga'],
  forgeon: ['forgeon'],
  fractal: ['fractal', 'fractal design'],
  gainward: ['gainward'],
  gigabyte: ['gigabyte', 'aorus'],
  gskill: ['g skill', 'gskill'],
  hyte: ['hyte'],
  inno3d: ['inno3d'],
  intel: ['intel'],
  kingston: ['kingston'],
  lexar: ['lexar'],
  lianli: ['lian li', 'lianli'],
  montech: ['montech'],
  msi: ['msi'],
  noctua: ['noctua'],
  nzxt: ['nzxt'],
  palit: ['palit'],
  patriot: ['patriot'],
  phanteks: ['phanteks'],
  pny: ['pny'],
  powercolor: ['powercolor', 'power color'],
  samsung: ['samsung'],
  sapphire: ['sapphire'],
  seagate: ['seagate'],
  seasonic: ['seasonic', 'sea sonic'],
  teamgroup: ['teamgroup', 'team group', 't force', 'tforce'],
  thermalright: ['thermalright'],
  thermaltake: ['thermaltake'],
  toshiba: ['toshiba'],
  wd: ['western digital', 'wd black', 'wd'],
  xfx: ['xfx'],
  zotac: ['zotac'],
};

/** Listings that are more, or less, than one new part. */
const NOT_A_SINGLE_PART = [
  'pc gamer',
  'gaming pc',
  'pc pro',
  'mini pc',
  'gaming setup',
  'boitier pc',
  'pc portable',
  'laptop',
  'notebook',
  'ordinateur',
  'pack gamer',
  'setup complet',
  'configuration',
  'config gamer',
  'unite centrale',
  'kit upgrade',
  'upgrade kit',
  'kit evo',
  'kit evolution',
  'combo',
  'bundle',
  'occasion',
  'quasi neuf',
  'comme neuf',
  'reconditionne',
  'refurbished',
  'waterblock',
  'water block',
  'riser',
  'mounting kit',
  'kit de fixation',
  'kit de montage',
  'contact frame',
];

/**
 * Words that make a different model. They must be on both sides or on neither:
 * "Liquid Freezer III Pro" is not "Liquid Freezer III".
 */
const MODEL_WORDS = [
  'pro', 'max', 'ultra', 'plus', 'lite', 'mini', 'xl', 'evo', 'elite', 'se',
];
const MODEL_WORDS_BY_CATEGORY: Partial<Record<HardwareCategory, string[]>> = {
  CPU: [], // The model number says it all
  GPU: [
    ...MODEL_WORDS,
    'ti', 'super', 'xt', 'xtx', 'gre',
    'dual', 'strix', 'tuf', 'proart', 'prime', 'windforce', 'eagle', 'aero',
    'aorus', 'ventus', 'suprim', 'trio', 'inspire', 'nitro', 'pulse', 'pure',
    'hellhound', 'fighter', 'reaper',
  ],
  MOTHERBOARD: [...MODEL_WORDS, 'wifi', 'd4'],
  RAM: [...MODEL_WORDS, 'rgb', 'lpx', 'neo', 'royal', 'rs', 'sl'],
  STORAGE: [...MODEL_WORDS, 'qvo', 'heatsink', 'external'],
  PSU: [...MODEL_WORDS, 'rgb'],
  CASE: [...MODEL_WORDS, 'rgb', 'digital', 'lcd'],
  CPU_COOLER: [...MODEL_WORDS, 'rgb', 'digital', 'lcd', 'extreme', 'lbc', 'hbc'],
};

/** Extras that count wherever a title mentions them, even in the description. */
const FEATURE_WORDS = new Set([
  'wifi', 'd4', 'rgb', 'lcd', 'heatsink', 'external',
]);

const COLOURS: Record<string, string> = {
  black: 'black', noir: 'black', charcoal: 'black',
  white: 'white', blanc: 'white', snow: 'white',
};

/** Words in our own names that stores often leave out. */
const OPTIONAL_WORDS = new Set([
  ...Object.keys(COLOURS),
  'oc', 'edition', 'gaming', 'mag', 'mpg', 'meg', 'aio', 'cpu', 'cooler',
  'geforce', 'rtx', 'gtx', 'radeon', 'rx', 'walnut', 'compact', 'mid', 'full',
  'tower', 'airflow', 'atx', 'sff', 'sfx', 'l', 'nvme', 'ssd', 'hdd', 'pcie',
  'modular', 'certified', 'kit', 'memory', 'desktop',
]);

const RATINGS = ['bronze', 'silver', 'gold', 'platinum', 'titanium'];

const CHIPSET = /\b(a[56]20|b[4568][4567]0|x[3568]70|h[678][17]0|z[4-8]90)[mei]?\b/;
const CPU_MODEL = /\bryzen [3579] (pro )?\d{4}|\bi[3579] \d{4,5}/;
const GPU_MODEL = /\b(rtx|gtx|rx) \d{4}/;

// ---------------------------------------------------------------------------
// Reading a title
// ---------------------------------------------------------------------------

function toWords(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/80\s*\+/g, '80plus ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Rewrites the many spellings stores use into one form. */
function canonical(value: string, category: HardwareCategory): string {
  let text = toWords(value)
    .replace(/\b80 plus\b/g, '80plus')
    .replace(/\bwi ?fi( ?\d)?e?\b/g, 'wifi')
    .replace(/\b(a ?rgb|addressable rgb)\b/g, 'rgb')
    .replace(/\biii\b/g, '3')
    .replace(/\bii\b/g, '2')
    .replace(/\b(\d+) ?(go|gb|g)\b/g, '$1gb')
    .replace(/\b(\d+) ?(to|tb|t)\b/g, '$1tb')
    .replace(/\bddr ?([345])\b/g, 'ddr$1')
    .replace(/\b(\d{3,4}) ?(w|watts?)\b/g, '$1w')
    .replace(/\b(dissipateur|heat sink)\b/g, 'heatsink')
    .replace(/\b(sans|without|no) heatsink\b/g, ' ')
    .replace(/\b(externe|portable)\b/g, 'external');

  switch (category) {
    case 'CPU':
      text = text
        .replace(/\b\d+( \d+)? ?ghz\b/g, ' ')
        .replace(/\b(\d{4,5}) (x3d|xt|x|kf|ks|k|f|g)\b/g, '$1$2');
      break;
    case 'GPU':
      text = text
        .replace(/\b(rtx|gtx|rx)(\d{4})/g, '$1 $2')
        .replace(/\b(\d{4}) ?(ti|xtx|xt|gre|super)(?=super\b|\b)/g, '$1 $2 ')
        .replace(/\bdual fan\b/g, ' ');
      break;
    case 'MOTHERBOARD':
      // Gigabyte writes "AX" for its Wi-Fi boards
      text = text.replace(/\bax\b/g, 'wifi');
      break;
    case 'RAM':
      text = text
        .replace(/\b(\d+) ?x ?(\d+)/g, '$1 x $2')
        .replace(/\b(\d+) ?(go|gb|g)\b/g, '$1gb')
        .replace(/\bddr([345]) (\d{4})\b/g, 'ddr$1 $2mhz')
        .replace(/\b(\d{4}) ?(mhz|mt s|mts)\b/g, '$1mhz')
        .replace(/\b(cl|c|cas) ?(\d{2})\b/g, 'cl$2');
      break;
    case 'STORAGE':
      text = text
        .replace(/\b(\d{3})(pro|evo)\b/g, '$1 $2')
        .replace(/\bpcie( gen)? ?\d( 0)?( x4)?\b/g, 'pcie')
        .replace(/\bgen ?\d( 0)?( x4)?\b/g, ' ')
        .replace(/\bm 2( 2280)?\b/g, ' ')
        .replace(/\bsata( ?3)?\b/g, ' ')
        .replace(/\b[23] 5( (inch|pouces|p))?\b/g, ' ')
        .replace(/\b(disque dur|hard drive)\b/g, 'hdd');
      break;
    case 'PSU':
      text = text.replace(/\b(atx|pcie) ?\d( [01])?\b/g, 'atx');
      break;
    case 'CASE':
      text = text.replace(/\b(micro|mini|e) ?(atx|itx|tower)\b/g, ' ');
      break;
    case 'CPU_COOLER':
      text = text.replace(/\b(\d{3}) ?mm\b/g, '$1');
      break;
  }
  return text.replace(/\s+/g, ' ').trim();
}

interface Attributes {
  /** Memory, drive or graphics memory sizes in GB. */
  sizes: number[];
  sticks: number | null;
  speed: number | null;
  latency: number | null;
  ddr: string | null;
  watts: number | null;
  rating: string | null;
  driveType: 'ssd' | 'hdd' | null;
}

function firstNumber(text: string, pattern: RegExp): number | null {
  const found = pattern.exec(text);
  return found?.[1] ? Number(found[1]) : null;
}

function readAttributes(text: string, category: HardwareCategory): Attributes {
  let sizes = [...text.matchAll(/\b(\d+)(gb|tb)\b/g)].map((m) =>
    m[2] === 'tb' ? Number(m[1]) * 1000 : Number(m[1])
  );
  let sticks: number | null = null;

  if (category === 'RAM') {
    // "2x16GB", "2 x 16", or "16GB x2"
    const kit =
      /\b(\d) x (\d{1,3})(?:gb)?\b/.exec(text) ??
      /\b(\d{1,3})gb ?x ?(\d)\b/.exec(text);
    if (kit) {
      const [a, b] = [Number(kit[1]), Number(kit[2])];
      sticks = Math.min(a, b);
      sizes = [a * b];
    } else if (sizes.length > 0) {
      sizes = [Math.max(...sizes)];
    }
  } else if (category === 'STORAGE') {
    // 1024 GB is sold as 1 TB; small values are cache sizes
    sizes = sizes.filter((s) => s >= 100).map((s) => (s === 1024 ? 1000 : s));
  }

  return {
    sizes: [...new Set(sizes)],
    sticks,
    speed: firstNumber(text, /\b(\d{4})mhz\b/),
    latency: firstNumber(text, /\bcl(\d{2})\b/),
    ddr: /\bddr[345]\b/.exec(text)?.[0] ?? null,
    watts: firstNumber(text, /\b(\d{3,4})w\b/),
    rating: RATINGS.find((r) => text.split(' ').includes(r)) ?? null,
    driveType: /\bhdd\b/.test(text) ? 'hdd' : /\b(ssd|nvme)\b/.test(text) ? 'ssd' : null,
  };
}

const ATTRIBUTE_WORD =
  /^(\d+(gb|tb|w|mhz)|cl\d{2}|ddr[345]|80plus|bronze|silver|gold|platinum|titanium)$/;

function makersIn(text: string): Set<string> {
  // "Arctic White" is a colour, not the cooler maker
  const padded = ` ${text.replace(/\barctic (white|blanc)\b/g, 'white')} `;
  const found = new Set<string>();
  for (const [maker, aliases] of Object.entries(MAKERS)) {
    if (aliases.some((a) => padded.includes(` ${a} `))) found.add(maker);
  }
  return found;
}

function coloursIn(words: string[]): Set<string> {
  return new Set(words.flatMap((w) => COLOURS[w] ?? []));
}

/** True when `word` appears, also when the store splits or joins it ("RM 750e"). */
function hasWord(words: string[], word: string): boolean {
  return words.some(
    (w, i) => w === word || w === `${word}w` || w + (words[i + 1] ?? '') === word
  );
}

// ---------------------------------------------------------------------------
// Our side: what a listing must say
// ---------------------------------------------------------------------------

interface ParsedTarget {
  source: MatchTarget;
  maker: string | null;
  required: string[];
  optional: string[];
  modelWords: string[];
  colours: Set<string>;
  attributes: Attributes;
  /** Longest required word: a cheap first check before reading a whole title. */
  probe: string;
}

function parseTarget(target: MatchTarget): ParsedTarget {
  const { category } = target;
  const full = canonical(target.name, category);
  const maker =
    [...makersIn(toWords(target.brand ?? ''))][0] ?? [...makersIn(full)][0] ?? null;

  // Details in parentheses (colour, kit layout, ATX version) are not the model
  let model = ` ${canonical(target.name.replace(/\([^)]*\)/g, ' '), category)} `;
  const brandNames = [toWords(target.brand ?? ''), ...(maker ? MAKERS[maker]! : [])]
    // Sub-brands stay: "AORUS" and "ROG" also name the model line
    .filter((name) => name && name !== 'aorus' && name !== 'rog')
    .sort((a, b) => b.length - a.length);
  if (category === 'RAM') model = model.replace(/ \d+ x \d+(gb)? /g, ' ');
  for (const name of brandNames) model = model.replace(` ${name} `, ' ');

  const words = [...new Set(model.trim().split(/\s+/))].filter(
    (w) => w && !ATTRIBUTE_WORD.test(w)
  );

  let required: string[];
  if (category === 'CPU') {
    const number = words.find((w) => /^\d{3,5}[a-z0-9]*$/.test(w));
    required = number ? [number] : words;
  } else {
    required = words.filter(
      (w) =>
        !OPTIONAL_WORDS.has(w) ||
        // For graphics cards "Gaming" is a product line (vs. Windforce, Eagle)
        (w === 'gaming' && category === 'GPU')
    );
    if (required.length === 0) required = words;
  }

  return {
    source: target,
    maker,
    required,
    optional: words.filter((w) => !required.includes(w) && !COLOURS[w]),
    modelWords: MODEL_WORDS_BY_CATEGORY[category] ?? MODEL_WORDS,
    colours: coloursIn(full.split(' ')),
    attributes: readAttributes(full, category),
    probe: required.reduce((a, b) => (b.length > a.length ? b : a), ''),
  };
}

/** Search words for a store's own search box. */
export function buildSearchQuery(
  target: Pick<MatchTarget, 'name' | 'brand' | 'category'>
): string {
  const { required } = parseTarget({ ...target, sku: '' });
  if (target.category === 'CPU') return required.join(' ');
  return [target.brand ?? '', ...required].join(' ').trim();
}

// ---------------------------------------------------------------------------
// Store side: does this listing fit?
// ---------------------------------------------------------------------------

function isSinglePart(target: MatchTarget, title: string): boolean {
  const ours = ` ${toWords(target.name)} `;
  const theirs = ` ${toWords(title)} `;
  // Whole words, except plurals such as "configurations"
  if (
    NOT_A_SINGLE_PART.some(
      (phrase) => !ours.includes(` ${phrase} `) && theirs.includes(` ${phrase} `)
    )
  ) {
    return false;
  }
  if (!target.name.includes(' + ') && title.includes(' + ')) return false;

  // Naming a part from another category means it is a kit or a full PC
  const text = canonical(title, target.category).replace(/\b(rtx|gtx|rx)(\d{4})/g, '$1 $2');
  const { category } = target;
  // Processors have no gigabytes; a title that lists some is a kit or a PC
  if (category === 'CPU' && /\b\d+(gb|tb)\b/.test(text)) return false;
  if (category !== 'GPU' && GPU_MODEL.test(text)) return false;
  if (category !== 'CPU' && CPU_MODEL.test(text)) return false;
  // Case and cooler names reuse chipset-like numbers (NZXT H710)
  if (
    !['MOTHERBOARD', 'CASE', 'CPU_COOLER'].includes(category) &&
    CHIPSET.test(text)
  ) {
    return false;
  }
  return true;
}

/**
 * The words that name the model. Long marketing text after the name is dropped,
 * so "... | Performances Ultra pour configurations Pro" says nothing about it.
 */
function modelPart(title: string, target: ParsedTarget): string[] {
  const { category } = target.source;
  const parts = title
    .split(/\s[-–—|:]\s|[,;|()]|:\s/)
    .map((p) => canonical(p, category).split(' ').filter(Boolean));
  const lastNamed = parts
    .map((p) => target.required.some((w) => hasWord(p, w)))
    .lastIndexOf(true);
  return parts.filter((p, i) => i <= lastNamed || p.length <= 3).flat();
}

/** Larger than all other differences together, so our colour always wins. */
const OTHER_COLOUR = 100;

/** null when the listing is another product, else how far it is from ours (0 = same). */
function titleDistance(target: ParsedTarget, title: string): number | null {
  const { category } = target.source;
  const squashed = toWords(title).replace(/ /g, '');
  if (!target.probe || !squashed.includes(target.probe)) return null;

  const text = canonical(title, category);
  const words = text.split(' ');
  if (!target.required.every((w) => hasWord(words, w))) return null;
  if (!isSinglePart(target.source, title)) return null;

  let distance = 0;

  // Maker: another one is a different product. None at all is fine only when a
  // model number identifies the product by itself.
  const makers = makersIn(text);
  if (target.maker && !makers.has(target.maker)) {
    if (makersOf(makers, category).length > 0) return null;
    if (!target.required.some((w) => /\d/.test(w) && w.length >= 3)) return null;
    distance += 3;
  } else if (makersOf(makers, category).some((m) => m !== target.maker)) {
    return null;
  }

  if (category === 'GPU') {
    const isRadeon = /\b(radeon|rx)\b/.test(canonical(target.source.name, category));
    if (!(isRadeon ? /\b(radeon|rx)\b/ : /\b(geforce|rtx|gtx)\b/).test(text)) return null;
  }

  const named = modelPart(title, target);
  for (const word of target.modelWords) {
    if (target.required.includes(word)) continue;
    if ((FEATURE_WORDS.has(word) ? words : named).includes(word)) return null;
  }

  // Specifications: a different value is a different product
  const ours = target.attributes;
  const theirs = readAttributes(text, category);
  const checks: Array<[unknown, unknown]> = [
    [ours.ddr, theirs.ddr],
    [ours.sticks, theirs.sticks],
    [ours.speed, theirs.speed],
    [ours.latency, theirs.latency],
    [ours.driveType, theirs.driveType],
  ];
  if (category === 'PSU') {
    checks.push([ours.watts, theirs.watts], [ours.rating, theirs.rating]);
  }
  for (const [a, b] of checks) {
    if (a === null) continue;
    if (b === null) distance += 1;
    else if (a !== b) return null;
  }

  const ourSize = ours.sizes[0];
  if (ourSize !== undefined && ['RAM', 'STORAGE', 'GPU'].includes(category)) {
    if (theirs.sizes.length === 0) {
      // Size drives the price of memory and drives, so it has to be stated
      if (category !== 'GPU') return null;
      distance += 1;
    } else if (!theirs.sizes.includes(ourSize)) {
      return null;
    } else if (category === 'STORAGE' && theirs.sizes.length > 1) {
      return null;
    }
  }
  // Same model name in several wattages ("Pure Power 12 M")
  if (
    category === 'PSU' &&
    ours.watts !== null &&
    theirs.watts === null &&
    !target.required.some((w) => w.includes(String(ours.watts)))
  ) {
    return null;
  }
  // A DDR4 board has a DDR5 twin with the same name
  if (category === 'MOTHERBOARD' && ours.ddr !== null && theirs.ddr === null) return null;

  distance += target.optional.filter((w) => !hasWord(words, w)).length;

  // Another colour is the same model, but ours comes first
  const colours = coloursIn(words);
  if (
    target.colours.size > 0 &&
    colours.size > 0 &&
    ![...target.colours].some((c) => colours.has(c))
  ) {
    distance += OTHER_COLOUR;
  }

  return distance;
}

/** Drops chip makers, which board and card titles name next to the real maker. */
function makersOf(makers: Set<string>, category: HardwareCategory): string[] {
  return [...makers].filter(
    (m) => category === 'CPU' || (m !== 'amd' && m !== 'intel')
  );
}

export function normalizeIdentifier(value?: string | null): string | null {
  if (!value) return null;
  const cleaned = value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return cleaned.length >= 5 ? cleaned : null;
}

export function normalizeEan(value?: string | null): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, '').replace(/^0+/, '');
  return digits.length >= 8 ? digits : null;
}

export function isExactIdentifierMatch(
  target: Pick<ProductTarget, 'sku' | 'mpn' | 'ean'>,
  candidate: CandidateIdentifiers
): boolean {
  const targetEan = normalizeEan(target.ean);
  const candidateEan = normalizeEan(candidate.ean);
  if (targetEan && candidateEan && targetEan === candidateEan) {
    return true;
  }

  const targetCodes = [
    normalizeIdentifier(target.mpn),
    normalizeIdentifier(target.sku),
  ].filter((v): v is string => v !== null);

  const candidateCodes = [
    normalizeIdentifier(candidate.mpn),
    normalizeIdentifier(candidate.sku),
  ].filter((v): v is string => v !== null);

  return targetCodes.some((tc) => candidateCodes.includes(tc));
}

type Candidate = CandidateIdentifiers & { title: string };

function distanceTo(target: ParsedTarget, candidate: Candidate): number | null {
  if (isExactIdentifierMatch(target.source, candidate)) {
    return isSinglePart(target.source, candidate.title) ? -1 : null;
  }
  return titleDistance(target, candidate.title);
}

export function isProductMatch(target: MatchTarget, candidate: Candidate): boolean {
  return distanceTo(parseTarget(target), candidate) !== null;
}

/**
 * Every listing that sells `target`, best first: closest title, then in stock
 * with a price, then cheapest. Other colours count only when ours is not listed.
 */
export function rankMatches<
  T extends Candidate & { priceMad?: number | null; stockStatus?: string },
>(target: MatchTarget, candidates: T[]): T[] {
  const parsed = parseTarget(target);
  const buyable = (c: T) => c.priceMad != null && c.stockStatus !== 'OUT_OF_STOCK';
  const matches = candidates.flatMap((candidate) => {
    const distance = distanceTo(parsed, candidate);
    return distance === null ? [] : [{ candidate, distance }];
  });
  const ourColour = matches.filter((m) => m.distance < OTHER_COLOUR);

  return (ourColour.length > 0 ? ourColour : matches)
    .sort(
      (a, b) =>
        a.distance - b.distance ||
        Number(buyable(b.candidate)) - Number(buyable(a.candidate)) ||
        (a.candidate.priceMad ?? Number.MAX_VALUE) -
          (b.candidate.priceMad ?? Number.MAX_VALUE)
    )
    .map((m) => m.candidate);
}
