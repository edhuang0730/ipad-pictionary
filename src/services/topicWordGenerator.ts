import { WordDifficulty, WordEntry } from '../types/game';

export type ConcreteDifficulty = Exclude<WordDifficulty, 'All'>;

export interface GeneratedTopicResult {
  name: string;
  topic: string;
  sourceLabel: string;
  words: WordEntry[];
}

export interface GenerateTopicOptions {
  targetCount?: number;
  fetchFn?: typeof fetch;
}

const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const DATAMUSE_API = 'https://api.datamuse.com/words';
const WIKI_HEADERS: Record<string, string> = {
  Accept: 'application/json',
  'User-Agent': 'PictionaryParty/1.0 (https://github.com/edhuang0730/ipad-pictionary)',
};

const BLOCKED_TITLE_PREFIXES = [
  'list of ',
  'lists of ',
  'history of ',
  'outline of ',
  'index of ',
  'timeline of ',
  'glossary of ',
  'comparison of ',
  'culture of ',
  'impact of ',
  'legacy of ',
  'depictions of ',
  'bibliography of ',
  'discography of ',
  'filmography of ',
  'family tree of ',
  'places in ',
  'politics of ',
  'parodies of ',
  'themes in ',
  'criticism of ',
  'fandom of ',
  'music of ',
  'religion in ',
  'economics of ',
  'geography of ',
  'category:',
  'template:',
  'portal:',
  'wikipedia:',
  'draft:',
  'help:',
  'file:',
  'user:',
  'talk:',
  'module:',
];

const NOISY_CATEGORY_PATTERNS = [
  /\buserbox/i,
  /\bredirect/i,
  /\btemplate/i,
  /\bstub/i,
  /\bwikipedia\b/i,
  /\bsockpuppet/i,
  /\blists? of\b/i,
  /\bworks (about|based on|inspired by)\b/i,
  /\bcultural depictions\b/i,
  /\bsculptures?\b/i,
  /\bpaintings?\b/i,
  /\bstatues?\b/i,
  /\bimages?\b/i,
  /\bmedia\b/i,
  /\bmerchandis/i,
  /\bfandom\b/i,
  /\bsoundtrack/i,
  /\bby (nationality|occupation|medium|year|century|country|gender|creator)\b/i,
  /\bin (fiction|popular culture|art|literature|film|television|video games|comics)\b/i,
  /\bterminology\b/i,
  /\bhistory of\b/i,
  /\bscholar/i,
  /\bwriter/i,
  /\bauthor/i,
  /\bleague(s)? and tournament/i,
  /\besports\b/i,
  /\bchampionship/i,
  /\bplayers?\b/i,
  /\bteams?\b/i,
  /\bmanufacturers?\b/i,
  /\bcompanies\b/i,
  /\bbrands?\b/i,
  /\bpeople from\b/i,
  /\bneighborhood/i,
  /\bmanhattan\b/i,
  /\bnew york\b/i,
  /\balbums?\b/i,
  /\bsongs?\b/i,
  /\bbands?\b/i,
  /\brestaurants?\b/i,
  /\bpolitics\b/i,
  /\bparod(y|ies)\b/i,
  /\bprequel/i,
  /\btheme park/i,
  /\battractions?\b/i,
  /\bsymbolism\b/i,
  /\bdays of the week\b/i,
  /\bcomics\b/i,
  /\bfilms?\b/i,
  /\btelevision\b/i,
  /\bnovels?\b/i,
  /\bbooks?\b/i,
  /\bdisambiguation\b/i,
  /\bmythological\s+texts?\b/i,
  /\btemples?\b/i,
  /\bsanctuar/i,
  /\bfestivals?\b/i,
];

const BLOCKED_EXACT_LOWER = new Set([
  'homer',
  'hesiod',
  'ovid',
  'virgil',
  'plato',
  'aristotle',
  'socrates',
  'wikipedia',
  'fandom',
  'character',
  'characters',
  'mythology',
  'deity',
  'deities',
  'god',
  'gods',
  'goddess',
  'goddesses',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
  'el',
]);

export function toTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (!word) return '';
      if (word.toUpperCase() === word && word.length <= 4 && /[A-Z]/.test(word)) {
        return word;
      }
      return word[0].toUpperCase() + word.slice(1);
    })
    .join(' ');
}

/**
 * Cleans raw titles/names from Wikipedia, game APIs, or lexical APIs into concise Pictionary terms.
 */
export function cleanCandidateWord(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;

  let text = raw
    .replace(/<[^>]*>/g, ' ') // strip HTML tags if any
    .replace(/\s*\([^)]*\)\s*$/g, '') // strip trailing Wikipedia disambiguator e.g. " (mythology)"
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return null;

  const lower = text.toLowerCase();
  for (const prefix of BLOCKED_TITLE_PREFIXES) {
    if (lower.startsWith(prefix)) return null;
  }

  // Reject titles with colons, question marks, pipes, or numeric-only strings
  if (/[:?|={}\[\]]/.test(text)) return null;
  if (/^\d+$/.test(text)) return null;
  if (/^(19|20)\d{2}\b/.test(text)) return null; // years like "2026 ..."

  // Keep terms concise and drawable for Pictionary
  if (text.length < 2 || text.length > 32) return null;
  const wordCount = text.split(/\s+/).length;
  if (wordCount > 4) return null;

  return text;
}

/**
 * Assigns Easy / Medium / Hard difficulty tiers based on popularity ordering and term complexity.
 */
export function assignDifficultyTiers(
  orderedWords: string[],
  categoryName: string,
  topicRaw: string
): WordEntry[] {
  const topicLower = topicRaw.trim().toLowerCase();
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const raw of orderedWords) {
    const cleaned = cleanCandidateWord(raw);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (key === topicLower) continue;
    if (BLOCKED_EXACT_LOWER.has(key)) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(cleaned);
  }

  const total = unique.length;
  if (total === 0) return [];

  const easyCutoff = Math.max(1, Math.round(total * 0.35));
  const mediumCutoff = Math.max(easyCutoff + 1, Math.round(total * 0.75));

  return unique.map((word, index) => {
    let difficulty: ConcreteDifficulty;
    if (index < easyCutoff && word.length <= 18) {
      difficulty = 'Easy';
    } else if (index < mediumCutoff && word.length <= 24) {
      difficulty = 'Medium';
    } else {
      difficulty = 'Hard';
    }

    return {
      word,
      category: categoryName,
      difficulty,
    };
  });
}

async function fetchJson<T>(
  fetchFn: typeof fetch,
  url: string,
  headers?: Record<string, string>
): Promise<T> {
  const res = await fetchFn(url, headers ? { headers } : undefined);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return (await res.json()) as T;
}

function interleaveLists<T>(lists: T[][], limit: number): T[] {
  const result: T[] = [];
  const cursors = lists.map(() => 0);
  let progressed = true;

  while (result.length < limit && progressed) {
    progressed = false;
    for (let i = 0; i < lists.length && result.length < limit; i++) {
      if (cursors[i] < lists[i].length) {
        result.push(lists[i][cursors[i]]);
        cursors[i] += 1;
        progressed = true;
      }
    }
  }
  return result;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

// ============================================================================
// TIER 1: Specialty Public API Adapters (Zero API Key)
// ============================================================================

const ICONIC_LOL_CHAMPIONS = [
  'Ahri', 'Yasuo', 'Teemo', 'Jinx', 'Lux', 'Ezreal', 'Lee Sin', 'Thresh',
  'Zed', 'Garen', 'Darius', 'Ashe', 'Blitzcrank', 'Amumu', 'Morgana',
  'Katarina', 'Miss Fortune', 'Vi', 'Caitlyn', 'Ekko', 'Akali', 'Vayne',
  'Pyke', 'Yuumi', 'Soraka', 'Nautilus', 'Jhin', 'Sylas', 'Sett', 'Braum',
];

const ICONIC_LOL_ITEMS = [
  'Infinity Edge', "Rabadon's Deathcap", "Zhonya's Hourglass", 'B. F. Sword',
  'Guardian Angel', 'Trinity Force', 'Thornmail', 'Sunfire Aegis',
  'Warmog\'s Armor', 'Blade of The Ruined King', 'Bloodthirster',
  'Needlessly Large Rod', 'Boots', 'Doran\'s Blade', 'Doran\'s Ring',
  'Health Potion', 'Control Ward', 'Tear of the Goddess', 'Sheen',
  'Black Cleaver', 'Lich Bane', 'Rapid Firecannon', 'Heartsteel',
];

function isLeagueOfLegendsTopic(topic: string): boolean {
  const lower = topic.trim().toLowerCase();
  if (lower.includes('league of legends')) return true;
  return /^lol(\s+(champions?|items?|spells?|abilities|characters?))?$/i.test(lower);
}

async function fetchLeagueOfLegendsWords(
  topic: string,
  targetCount: number,
  fetchFn: typeof fetch
): Promise<GeneratedTopicResult> {
  const lower = topic.trim().toLowerCase();
  const mentionsChampions = /\b(champ|champions|character|characters)\b/.test(lower);
  const mentionsItems = /\b(item|items|equipment|weapons?)\b/.test(lower);
  const mentionsSpells = /\b(spell|spells|summoner)\b/.test(lower);

  const onlyChampions = mentionsChampions && !mentionsItems && !mentionsSpells;
  const onlyItems = mentionsItems && !mentionsChampions && !mentionsSpells;
  const onlySpells = mentionsSpells && !mentionsChampions && !mentionsItems;

  const versions = await fetchJson<string[]>(
    fetchFn,
    'https://ddragon.leagueoflegends.com/api/versions.json'
  );
  const latestVersion = versions[0];
  if (!latestVersion) {
    throw new Error('Could not resolve League of Legends Data Dragon version');
  }

  const base = `https://ddragon.leagueoflegends.com/cdn/${latestVersion}/data/en_US`;

  const [champRes, itemRes, spellRes] = await Promise.all([
    onlyItems || onlySpells
      ? Promise.resolve(null)
      : fetchJson<{ data: Record<string, { name: string }> }>(
          fetchFn,
          `${base}/champion.json`
        ).catch(() => null),
    onlyChampions || onlySpells
      ? Promise.resolve(null)
      : fetchJson<{
          data: Record<
            string,
            {
              name: string;
              maps?: Record<string, boolean>;
              gold?: { purchasable?: boolean; total?: number };
              inStore?: boolean;
              requiredChampion?: string;
              into?: string[];
            }
          >;
        }>(fetchFn, `${base}/item.json`).catch(() => null),
    onlyChampions || onlyItems
      ? Promise.resolve(null)
      : fetchJson<{
          data: Record<string, { name: string; modes?: string[] }>;
        }>(fetchFn, `${base}/summoner.json`).catch(() => null),
  ]);

  // Champions: prioritize iconic ones first, then add remaining shuffled champions
  const allChamps = champRes?.data
    ? Object.values(champRes.data)
        .map((c) => cleanCandidateWord(c.name))
        .filter((n): n is string => !!n)
    : [];
  const iconicChampSet = new Set(ICONIC_LOL_CHAMPIONS.map((c) => c.toLowerCase()));
  const prioritizedChamps = [
    ...allChamps.filter((c) => iconicChampSet.has(c.toLowerCase())),
    ...deterministicShuffle(
      allChamps.filter((c) => !iconicChampSet.has(c.toLowerCase())),
      `lol-champs-${latestVersion}`
    ),
  ];

  // Items: filter to Summoner's Rift purchasable items, prioritizing iconic completed items
  const rawItems = itemRes?.data ? Object.values(itemRes.data) : [];
  const filteredItemNames: string[] = [];
  const seenItemNames = new Set<string>();
  for (const item of rawItems) {
    if (item.maps && item.maps['11'] === false) continue;
    if (item.gold && item.gold.purchasable === false) continue;
    if (item.inStore === false) continue;
    if (item.requiredChampion) continue;

    const cleaned = cleanCandidateWord(item.name);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seenItemNames.has(key)) continue;

    const totalGold = item.gold?.total ?? 0;
    const isCompletedOrIconic =
      !item.into ||
      item.into.length === 0 ||
      totalGold >= 1100 ||
      ICONIC_LOL_ITEMS.some((ic) => ic.toLowerCase() === key);

    if (!isCompletedOrIconic) continue;
    seenItemNames.add(key);
    filteredItemNames.push(cleaned);
  }
  const iconicItemSet = new Set(ICONIC_LOL_ITEMS.map((i) => i.toLowerCase()));
  const prioritizedItems = [
    ...filteredItemNames.filter((i) => iconicItemSet.has(i.toLowerCase())),
    ...deterministicShuffle(
      filteredItemNames.filter((i) => !iconicItemSet.has(i.toLowerCase())),
      `lol-items-${latestVersion}`
    ),
  ];

  // Classic Summoner Spells (prioritize iconic spells like Flash, Ignite, Smite, Teleport)
  const iconicSpellOrder = ['Flash', 'Ignite', 'Smite', 'Teleport', 'Heal', 'Ghost', 'Exhaust', 'Barrier', 'Cleanse'];
  const rawSpells = spellRes?.data
    ? Object.values(spellRes.data)
        .filter((s) => !s.modes || s.modes.includes('CLASSIC'))
        .map((s) => cleanCandidateWord(s.name))
        .filter((n): n is string => !!n)
    : [];
  const classicSpells = [
    ...iconicSpellOrder.filter((s) =>
      rawSpells.some((r) => r.toLowerCase() === s.toLowerCase())
    ),
    ...rawSpells.filter(
      (r) => !iconicSpellOrder.some((s) => s.toLowerCase() === r.toLowerCase())
    ),
  ];

  let selectedRaw: string[] = [];
  if (onlyChampions) {
    selectedRaw = prioritizedChamps.slice(0, targetCount);
  } else if (onlyItems) {
    selectedRaw = prioritizedItems.slice(0, targetCount);
  } else if (onlySpells) {
    selectedRaw = classicSpells.slice(0, targetCount);
  } else {
    const spellQuota = Math.min(classicSpells.length, Math.max(4, Math.round(targetCount * 0.1)));
    const champQuota = Math.round((targetCount - spellQuota) * 0.58);
    const itemQuota = targetCount - spellQuota - champQuota;
    selectedRaw = interleaveLists(
      [
        prioritizedChamps.slice(0, champQuota),
        prioritizedItems.slice(0, itemQuota),
        classicSpells.slice(0, spellQuota),
      ],
      targetCount
    );
  }

  const deckName = onlyChampions
    ? 'League of Legends Champions'
    : onlyItems
    ? 'League of Legends Items'
    : onlySpells
    ? 'League of Legends Spells'
    : 'League of Legends';

  return {
    name: deckName,
    topic: topic.trim(),
    sourceLabel: `Riot Data Dragon (v${latestVersion})`,
    words: assignDifficultyTiers(selectedRaw, deckName, topic),
  };
}

function isPokemonTopic(topic: string): boolean {
  return /\bpok[eé]mon\b/i.test(topic.trim());
}

async function fetchPokemonWords(
  topic: string,
  targetCount: number,
  fetchFn: typeof fetch
): Promise<GeneratedTopicResult> {
  const lower = topic.trim().toLowerCase();
  const wantsItems = /\b(item|items|balls?|berries?)\b/.test(lower);
  const gen2 = /\bgen\s*2\b/.test(lower);
  const gen3 = /\bgen\s*3\b/.test(lower);

  const offset = gen2 ? 151 : gen3 ? 251 : 0;
  const limit = gen2 ? 100 : gen3 ? 135 : 151;

  const url = wantsItems
    ? `https://pokeapi.co/api/v2/item?limit=${Math.max(targetCount * 2, 120)}`
    : `https://pokeapi.co/api/v2/pokemon?limit=${limit}&offset=${offset}`;

  const data = await fetchJson<{ results: Array<{ name: string }> }>(fetchFn, url);
  const formatted = (data.results ?? []).map((r) =>
    toTitleCase(r.name.replace(/-/g, ' '))
  );

  // Keep iconic early entries at front (e.g. starters, Pikachu, Eevee, Mewtwo)
  const iconicPokemon = new Set([
    'pikachu', 'charizard', 'bulbasaur', 'squirtle', 'charmander', 'eevee',
    'snorlax', 'jigglypuff', 'meowth', 'psyduck', 'gengar', 'mewtwo', 'mew',
    'gyarados', 'magikarp', 'dragonite', 'onix', 'lapras', 'ditto', 'diglett',
  ]);
  const ordered = wantsItems
    ? formatted.slice(0, targetCount)
    : [
        ...formatted.filter((p) => iconicPokemon.has(p.toLowerCase())),
        ...deterministicShuffle(
          formatted.filter((p) => !iconicPokemon.has(p.toLowerCase())),
          `pokemon-${offset}`
        ),
      ].slice(0, targetCount);

  const deckName = wantsItems
    ? 'Pokémon Items'
    : gen2
    ? 'Pokémon (Gen 2)'
    : gen3
    ? 'Pokémon (Gen 3)'
    : 'Pokémon';

  return {
    name: deckName,
    topic: topic.trim(),
    sourceLabel: 'PokéAPI',
    words: assignDifficultyTiers(ordered, deckName, topic),
  };
}

function isValorantTopic(topic: string): boolean {
  return /\bvalorant\b/i.test(topic.trim());
}

async function fetchValorantWords(
  topic: string,
  targetCount: number,
  fetchFn: typeof fetch
): Promise<GeneratedTopicResult> {
  const lower = topic.trim().toLowerCase();
  const onlyAgents = /\bagents?\b/.test(lower) && !/\b(weapons?|guns?|maps?)\b/.test(lower);
  const onlyWeapons = /\b(weapons?|guns?)\b/.test(lower) && !/\b(agents?|maps?)\b/.test(lower);
  const onlyMaps = /\bmaps?\b/.test(lower) && !/\b(agents?|weapons?|guns?)\b/.test(lower);

  const [agentsRes, weaponsRes, mapsRes] = await Promise.all([
    onlyWeapons || onlyMaps
      ? Promise.resolve(null)
      : fetchJson<{ data: Array<{ displayName: string }> }>(
          fetchFn,
          'https://valorant-api.com/v1/agents?isPlayableCharacter=true'
        ).catch(() => null),
    onlyAgents || onlyMaps
      ? Promise.resolve(null)
      : fetchJson<{ data: Array<{ displayName: string }> }>(
          fetchFn,
          'https://valorant-api.com/v1/weapons'
        ).catch(() => null),
    onlyAgents || onlyWeapons
      ? Promise.resolve(null)
      : fetchJson<{ data: Array<{ displayName: string }> }>(
          fetchFn,
          'https://valorant-api.com/v1/maps'
        ).catch(() => null),
  ]);

  const agents = (agentsRes?.data ?? []).map((a) => a.displayName);
  const weapons = (weaponsRes?.data ?? []).map((w) => w.displayName);
  const maps = (mapsRes?.data ?? []).map((m) => m.displayName);

  const selected = onlyAgents
    ? agents.slice(0, targetCount)
    : onlyWeapons
    ? weapons.slice(0, targetCount)
    : onlyMaps
    ? maps.slice(0, targetCount)
    : interleaveLists([agents, weapons, maps], targetCount);

  const deckName = onlyAgents
    ? 'Valorant Agents'
    : onlyWeapons
    ? 'Valorant Weapons'
    : onlyMaps
    ? 'Valorant Maps'
    : 'Valorant';

  return {
    name: deckName,
    topic: topic.trim(),
    sourceLabel: 'Valorant API',
    words: assignDifficultyTiers(selected, deckName, topic),
  };
}

// ============================================================================
// TIER 2: Wikipedia Smart Category & List Engine (Zero API Key)
// ============================================================================

function isCleanCategoryTitle(categoryTitle: string, topicLower?: string): boolean {
  const bare = categoryTitle.replace(/^Category:/i, '');
  const bareLower = bare.toLowerCase();
  // Allow user-explicitly-requested terms (e.g. if user literally typed "Marvel comics" or "Disney films")
  for (const pattern of NOISY_CATEGORY_PATTERNS) {
    if (pattern.test(bare)) {
      if (topicLower && pattern.test(topicLower)) {
        continue;
      }
      return false;
    }
  }
  // Reject possessive place/title names like "Hell's Kitchen, Manhattan" unless user typed "'s"
  if (topicLower && !topicLower.includes("'s") && /'s\s+/i.test(bareLower)) {
    return false;
  }
  // Reject city/state disambiguated place categories like "..., Manhattan" unless user typed a comma
  if (topicLower && !topicLower.includes(',') && bare.includes(',')) {
    return false;
  }
  return true;
}

function buildCategorySearchQueries(topic: string): string[] {
  const trimmed = topic.trim();
  const lower = trimmed.toLowerCase();
  const queries: string[] = [];

  // Companion gender/mythology synonyms (e.g. "greek gods" -> also find "twelve olympians" & "greek goddesses")
  if (/\bgreek\s+gods?\b/i.test(lower)) {
    queries.push('Twelve Olympians');
    queries.push('Greek gods');
    queries.push('Greek goddesses');
  } else if (/\bgods?\b/i.test(lower)) {
    queries.push(trimmed);
    queries.push(trimmed.replace(/\bgods?\b/i, 'goddesses'));
    queries.push(trimmed.replace(/\bgods?\b/i, 'deities'));
  } else if (/\bgoddess(es)?\b/i.test(lower)) {
    queries.push(trimmed);
    queries.push(trimmed.replace(/\bgoddess(es)?\b/i, 'gods'));
  } else if (
    !/\b(characters?|movies?|films?|songs?|monsters?|creatures?|animals?|foods?|dishes?|planets?|countries|cities|sports?|items?|weapons?|spells?)\b/i.test(
      lower
    )
  ) {
    // Prefer specific entity categories (e.g. "Harry Potter characters") before broad root categories
    if (trimmed.split(/\s+/).length >= 2) {
      queries.push(`${trimmed} characters`);
      queries.push(trimmed);
    } else {
      queries.push(`${trimmed}ware`);
      queries.push(`${trimmed} appliances`);
      queries.push(trimmed);
    }
  } else {
    queries.push(trimmed);
  }

  return Array.from(new Set(queries));
}

async function searchWikipediaCategories(
  query: string,
  topicLower: string,
  fetchFn: typeof fetch
): Promise<string[]> {
  const url =
    `${WIKI_API}?action=query&list=search&srnamespace=14` +
    `&srsearch=${encodeURIComponent(query)}&srlimit=8&format=json&origin=*`;
  const data = await fetchJson<{
    query?: { search?: Array<{ title: string }> };
  }>(fetchFn, url, WIKI_HEADERS);

  return (data.query?.search ?? [])
    .map((item) => item.title)
    .filter((title) => isCleanCategoryTitle(title, topicLower));
}

async function fetchWikipediaSubcategories(
  categoryTitle: string,
  topicLower: string,
  fetchFn: typeof fetch
): Promise<string[]> {
  const fullTitle = categoryTitle.startsWith('Category:')
    ? categoryTitle
    : `Category:${categoryTitle}`;
  const url =
    `${WIKI_API}?action=query&list=categorymembers&cmtitle=${encodeURIComponent(fullTitle)}` +
    `&cmtype=subcat&cmlimit=10&format=json&origin=*`;
  const data = await fetchJson<{
    query?: { categorymembers?: Array<{ title: string }> };
  }>(fetchFn, url, WIKI_HEADERS);

  return (data.query?.categorymembers ?? [])
    .map((m) => m.title)
    .filter((title) => isCleanCategoryTitle(title, topicLower));
}

async function fetchPopularPagesInCategory(
  categoryTitle: string,
  limit: number,
  fetchFn: typeof fetch
): Promise<string[]> {
  const bareName = categoryTitle.replace(/^Category:/i, '');
  const srsearch = `incategory:"${bareName}"`;
  const url =
    `${WIKI_API}?action=query&list=search&srsearch=${encodeURIComponent(srsearch)}` +
    `&srlimit=${limit}&format=json&origin=*`;
  const data = await fetchJson<{
    query?: { search?: Array<{ title: string }> };
  }>(fetchFn, url, WIKI_HEADERS);

  return (data.query?.search ?? []).map((item) => item.title);
}

/**
 * Extracts clean lead bullet-list entity links from a Wikipedia "List of ..." page wikitext.
 */
export function extractBulletLinksFromWikitext(wikitext: string): string[] {
  const results: string[] = [];
  const lines = wikitext.split(/\r?\n/);

  for (const line of lines) {
    // Stop once we hit References / See also / External links
    if (/^==\s*(See also|References|Notes|External links|Bibliography|Further reading)\s*==/i.test(line)) {
      break;
    }
    // Match list items starting with * or # or table first-column cells starting with |
    const bulletMatch = line.match(
      /^(?:\*+|#+|\|\s*)\s*(?:'''|'')?\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/
    );
    if (!bulletMatch) continue;
    const display = (bulletMatch[2] || bulletMatch[1] || '').trim();
    if (display) {
      results.push(display);
    }
  }
  return results;
}

async function fetchWikipediaListPageWords(
  topic: string,
  fetchFn: typeof fetch
): Promise<string[]> {
  const searchUrl =
    `${WIKI_API}?action=query&list=search&srsearch=${encodeURIComponent(`List of ${topic}`)}` +
    `&srlimit=3&format=json&origin=*`;
  const searchData = await fetchJson<{
    query?: { search?: Array<{ title: string }> };
  }>(fetchFn, searchUrl, WIKI_HEADERS);

  const listTitle = (searchData.query?.search ?? [])
    .map((s) => s.title)
    .find((t) => /^List of /i.test(t));

  if (!listTitle) return [];

  const parseUrl =
    `${WIKI_API}?action=parse&page=${encodeURIComponent(listTitle)}` +
    `&prop=wikitext&format=json&origin=*`;
  const parseData = await fetchJson<{
    parse?: { wikitext?: { '*'?: string } };
  }>(fetchFn, parseUrl, WIKI_HEADERS);

  const wikitext = parseData.parse?.wikitext?.['*'] || '';
  if (!wikitext) return [];
  return extractBulletLinksFromWikitext(wikitext);
}

async function fetchWikipediaTopicWords(
  topic: string,
  targetCount: number,
  fetchFn: typeof fetch
): Promise<string[]> {
  const topicLower = topic.trim().toLowerCase();
  const topicWords = topicLower
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const catQueries = buildCategorySearchQueries(topic);
  const catLists = await Promise.all(
    catQueries.map((q) =>
      searchWikipediaCategories(q, topicLower, fetchFn).catch(() => [])
    )
  );

  // Pick top focused categories from each query, requiring relevance to either the query or topic
  const allCats: string[] = [];
  const seenCats = new Set<string>();
  catLists.forEach((list, qIdx) => {
    const queryWords = catQueries[qIdx]
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    for (const cat of list.slice(0, 3)) {
      const bare = cat.replace(/^Category:/i, '').toLowerCase();
      if (seenCats.has(bare)) continue;
      const matchesQuery =
        queryWords.length === 0 ||
        queryWords.every((w) => bare.includes(w)) ||
        topicWords.every((w) => bare.includes(w));
      if (!matchesQuery) continue;
      seenCats.add(bare);
      allCats.push(cat);
    }
  });

  // If a focused "... characters" category was found, prefer it and skip the overly broad root category
  const hasCharacterCat = allCats.some((c) => /\bcharacters\b/i.test(c));
  const filteredPrimary = hasCharacterCat
    ? allCats.filter(
        (c) =>
          c.replace(/^Category:/i, '').toLowerCase() !== topicLower
      )
    : allCats;

  const primaryCats = (filteredPrimary.length > 0 ? filteredPrimary : allCats).slice(0, 4);

  // Expand clean 1-level subcategories only if primary categories are few
  const categoriesToQuery: string[] = [...primaryCats];
  if (primaryCats.length <= 3) {
    const subcatLists = await Promise.all(
      primaryCats
        .slice(0, 2)
        .map((cat) =>
          fetchWikipediaSubcategories(cat, topicLower, fetchFn).catch(() => [])
        )
    );
    for (const subcats of subcatLists) {
      for (const sub of subcats.slice(0, 3)) {
        const bare = sub.replace(/^Category:/i, '').toLowerCase();
        // Keep subcategories tightly scoped to the topic
        const tightMatch =
          topicWords.some((w) => bare.includes(w)) ||
          bare.includes('olympian') ||
          bare.includes('titan');
        if (!tightMatch || seenCats.has(bare)) continue;
        seenCats.add(bare);
        categoriesToQuery.push(sub);
      }
    }
  }

  const finalCats = categoriesToQuery.slice(0, 6);
  const pageLists = await Promise.all(
    finalCats.map((cat) =>
      fetchPopularPagesInCategory(cat, 30, fetchFn).catch(() => [])
    )
  );

  let combined = interleaveLists(pageLists, targetCount * 2);

  // If category search yielded few clean terms, also inspect Wikipedia "List of <topic>"
  const cleanCount = combined.filter((w) => !!cleanCandidateWord(w)).length;
  if (cleanCount < Math.min(targetCount, 20)) {
    const listWords = await fetchWikipediaListPageWords(topic, fetchFn).catch(
      () => []
    );
    combined = [...combined, ...listWords];
  }

  return combined;
}

// ============================================================================
// TIER 3: Datamuse Lexical Enrichment / Everyday Topic Fallback (Zero API Key)
// ============================================================================

interface DatamuseWord {
  word: string;
  score?: number;
  tags?: string[];
}

function extractDatamuseFrequency(tags?: string[]): number {
  if (!tags) return 0;
  for (const tag of tags) {
    if (tag.startsWith('f:')) {
      const val = parseFloat(tag.slice(2));
      if (Number.isFinite(val)) return val;
    }
  }
  return 0;
}

async function fetchDatamuseTopicWords(
  topic: string,
  targetCount: number,
  fetchFn: typeof fetch
): Promise<string[]> {
  const cleanTopic = topic.trim();
  const [trgRes, topicRes] = await Promise.all([
    fetchJson<DatamuseWord[]>(
      fetchFn,
      `${DATAMUSE_API}?rel_trg=${encodeURIComponent(cleanTopic)}&md=pf&max=80`
    ).catch(() => []),
    fetchJson<DatamuseWord[]>(
      fetchFn,
      `${DATAMUSE_API}?topics=${encodeURIComponent(cleanTopic)}&md=pf&max=80`
    ).catch(() => []),
  ]);

  const merged = [...trgRes, ...topicRes];
  const scored: Array<{ word: string; freq: number }> = [];
  const seen = new Set<string>();

  for (const item of merged) {
    if (!item.word || item.word.length < 3) continue;
    const tags = item.tags ?? [];
    // Keep concrete nouns only (skip adverbs, prepositions, obscure jargon)
    if (!tags.includes('n')) continue;
    const freq = extractDatamuseFrequency(tags);
    if (freq < 0.8) continue;

    const formatted = toTitleCase(item.word);
    const key = formatted.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    scored.push({ word: formatted, freq });
  }

  // Sort by word frequency (most recognizable, everyday drawable words first)
  scored.sort((a, b) => b.freq - a.freq);
  return scored.slice(0, targetCount).map((s) => s.word);
}

// ============================================================================
// MAIN ORCHESTRATOR
// ============================================================================

/**
 * Generates a Pictionary-ready custom word deck for any user-entered topic
 * using free, zero-API-key public APIs.
 */
export async function generateTopicWordList(
  topic: string,
  options?: GenerateTopicOptions
): Promise<GeneratedTopicResult> {
  const trimmedTopic = topic.trim();
  if (!trimmedTopic) {
    throw new Error('Please enter a topic to generate a word list.');
  }

  const targetCount = Math.max(10, Math.min(120, options?.targetCount ?? 50));
  const fetchFn = options?.fetchFn ?? fetch;

  // Tier 1: Specialty Public APIs (rich game/franchise catalogs)
  if (isLeagueOfLegendsTopic(trimmedTopic)) {
    const lolResult = await fetchLeagueOfLegendsWords(
      trimmedTopic,
      targetCount,
      fetchFn
    );
    if (lolResult.words.length > 0) return lolResult;
  }

  if (isPokemonTopic(trimmedTopic)) {
    const pokeResult = await fetchPokemonWords(
      trimmedTopic,
      targetCount,
      fetchFn
    );
    if (pokeResult.words.length > 0) return pokeResult;
  }

  if (isValorantTopic(trimmedTopic)) {
    const valResult = await fetchValorantWords(
      trimmedTopic,
      targetCount,
      fetchFn
    );
    if (valResult.words.length > 0) return valResult;
  }

  // Tier 2: Wikipedia Smart Category & List Engine
  const deckName = toTitleCase(trimmedTopic);
  const wikiCandidates = await fetchWikipediaTopicWords(
    trimmedTopic,
    targetCount,
    fetchFn
  ).catch(() => []);

  const wikiWords = assignDifficultyTiers(wikiCandidates, deckName, trimmedTopic);

  if (wikiWords.length >= targetCount) {
    return {
      name: deckName,
      topic: trimmedTopic,
      sourceLabel: 'Wikipedia',
      words: assignDifficultyTiers(
        wikiWords.slice(0, targetCount).map((w) => w.word),
        deckName,
        trimmedTopic
      ),
    };
  }

  // Tier 3: Datamuse Lexical Enrichment / Fallback (for everyday topics like "Kitchen", "Camping")
  const datamuseCandidates = await fetchDatamuseTopicWords(
    trimmedTopic,
    targetCount,
    fetchFn
  ).catch(() => []);

  const combinedRaw = [
    ...wikiWords.map((w) => w.word),
    ...datamuseCandidates,
  ].slice(0, targetCount * 2);

  const finalWords = assignDifficultyTiers(
    combinedRaw,
    deckName,
    trimmedTopic
  ).slice(0, targetCount);

  if (finalWords.length === 0) {
    throw new Error(
      `No Pictionary words found for "${trimmedTopic}". Try a broader topic (e.g. "Greek Gods", "Star Wars", "Kitchen") or add words manually.`
    );
  }

  const sourceLabel =
    wikiWords.length > 0 && datamuseCandidates.length > 0
      ? 'Wikipedia + Datamuse'
      : wikiWords.length > 0
      ? 'Wikipedia'
      : 'Datamuse';

  return {
    name: deckName,
    topic: trimmedTopic,
    sourceLabel,
    words: finalWords,
  };
}
