import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assignDifficultyTiers,
  cleanCandidateWord,
  extractBulletLinksFromWikitext,
  generateTopicWordList,
} from '../services/topicWordGenerator';

function createMockFetch(
  routes: Array<{ match: (url: string) => boolean; body: unknown; status?: number }>
): typeof fetch {
  return (async (input: any) => {
    const url = typeof input === 'string' ? input : String(input?.url || input);
    const route = routes.find((r) => r.match(url));
    if (!route) {
      return {
        ok: false,
        status: 404,
        json: async () => ({}),
      } as Response;
    }
    const status = route.status ?? 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => route.body,
    } as Response;
  }) as typeof fetch;
}

describe('Automated Zero-Key Topic Word List Generator', () => {
  it('cleans Wikipedia disambiguators, strips HTML, and rejects meta/noisy titles', () => {
    assert.equal(cleanCandidateWord('Atlas (mythology)'), 'Atlas');
    assert.equal(cleanCandidateWord('Storm (Marvel Comics)'), 'Storm');
    assert.equal(cleanCandidateWord('<b>Infinity Edge</b>'), 'Infinity Edge');

    assert.equal(cleanCandidateWord('List of Greek deities'), null);
    assert.equal(cleanCandidateWord('History of League of Legends'), null);
    assert.equal(cleanCandidateWord('Category:Greek gods'), null);
    assert.equal(cleanCandidateWord('2026 World Championship'), null);
    assert.equal(
      cleanCandidateWord('This Title Has Way Too Many Words For Pictionary'),
      null
    );
  });

  it('extracts clean bullet links from Wikipedia list wikitext and stops before References', () => {
    const sampleWikitext = `
== Major Deities ==
* '''[[Zeus]]''' – king of the gods
* [[Athena (mythology)|Athena]] – goddess of wisdom
* [[Poseidon]]
== References ==
* [[A. D. Godley]]
`;
    const extracted = extractBulletLinksFromWikitext(sampleWikitext);
    assert.deepEqual(extracted, ['Zeus', 'Athena', 'Poseidon']);
  });

  it('assigns balanced Easy, Medium, and Hard difficulty tiers and removes duplicates', () => {
    const raw = [
      'Zeus',
      'Athena',
      'zeus',
      'Poseidon',
      'Apollo',
      'Hades',
      'Hermes',
      'Artemis',
      'Greek Gods', // matches topic -> skipped
      'Hephaestus',
      'Dionysus',
      'Persephone',
    ];
    const entries = assignDifficultyTiers(raw, 'Greek Gods', 'greek gods');
    assert.equal(entries.length, 10);
    assert.ok(entries.some((e) => e.difficulty === 'Easy'));
    assert.ok(entries.some((e) => e.difficulty === 'Medium'));
    assert.ok(entries.some((e) => e.difficulty === 'Hard'));
    assert.ok(entries.every((e) => e.category === 'Greek Gods'));
  });

  it('fetches League of Legends champions, items, and spells from Riot Data Dragon', async () => {
    const mockFetch = createMockFetch([
      {
        match: (u) => u.includes('/api/versions.json'),
        body: ['16.24.1'],
      },
      {
        match: (u) => u.includes('/champion.json'),
        body: {
          data: {
            Ahri: { name: 'Ahri' },
            Yasuo: { name: 'Yasuo' },
            Teemo: { name: 'Teemo' },
            Thresh: { name: 'Thresh' },
          },
        },
      },
      {
        match: (u) => u.includes('/item.json'),
        body: {
          data: {
            '3031': {
              name: 'Infinity Edge',
              maps: { '11': true },
              gold: { purchasable: true, total: 3400 },
            },
            '3089': {
              name: "Rabadon's Deathcap",
              maps: { '11': true },
              gold: { purchasable: true, total: 3600 },
            },
            '9999': {
              name: 'Arena Only Secret Item',
              maps: { '11': false },
              gold: { purchasable: true, total: 3000 },
            },
            '9998': {
              name: 'Unpurchasable Debug Item',
              maps: { '11': true },
              gold: { purchasable: false, total: 0 },
            },
          },
        },
      },
      {
        match: (u) => u.includes('/summoner.json'),
        body: {
          data: {
            SummonerFlash: { name: 'Flash', modes: ['CLASSIC'] },
            SummonerDot: { name: 'Ignite', modes: ['CLASSIC'] },
          },
        },
      },
    ]);

    const combined = await generateTopicWordList('League Of Legends', {
      targetCount: 15,
      fetchFn: mockFetch,
    });
    const words = combined.words.map((w) => w.word);
    assert.equal(combined.name, 'League of Legends');
    assert.match(combined.sourceLabel, /Riot Data Dragon/);
    assert.ok(words.includes('Ahri'));
    assert.ok(words.includes('Infinity Edge'));
    assert.ok(words.includes("Rabadon's Deathcap"));
    assert.ok(words.includes('Flash'));
    assert.ok(!words.includes('Arena Only Secret Item'));
    assert.ok(!words.includes('Unpurchasable Debug Item'));

    // Sub-topic filtering: items only
    const itemsOnly = await generateTopicWordList('League of Legends items', {
      targetCount: 10,
      fetchFn: mockFetch,
    });
    const itemWords = itemsOnly.words.map((w) => w.word);
    assert.equal(itemsOnly.name, 'League of Legends Items');
    assert.ok(itemWords.includes('Infinity Edge'));
    assert.ok(!itemWords.includes('Ahri'));
  });

  it('fetches Greek Gods via Wikipedia categories and subcategories with disambiguators cleaned', async () => {
    const mockFetch = createMockFetch([
      {
        match: (u) => u.includes('srnamespace=14') && u.toLowerCase().includes('greek'),
        body: {
          query: {
            search: [
              { title: 'Category:Greek gods' },
              { title: 'Category:Sculptures of Greek gods' }, // should be filtered out
            ],
          },
        },
      },
      {
        match: (u) => u.includes('list=categorymembers') && u.includes('cmtype=subcat'),
        body: {
          query: {
            categorymembers: [{ title: 'Category:Twelve Olympians' }],
          },
        },
      },
      {
        match: (u) => u.includes('incategory%3A%22Greek%20gods%22'),
        body: {
          query: {
            search: [
              { title: 'Zeus' },
              { title: 'Atlas (mythology)' },
              { title: 'Homer' }, // filtered out as blocked exact term
              { title: 'Apollo' },
            ],
          },
        },
      },
      {
        match: (u) => u.includes('incategory%3A%22Twelve%20Olympians%22'),
        body: {
          query: {
            search: [
              { title: 'Poseidon' },
              { title: 'Athena' },
              { title: 'Aphrodite' },
            ],
          },
        },
      },
      {
        match: (u) => u.includes('api.datamuse.com'),
        body: [],
      },
    ]);

    const res = await generateTopicWordList('greek gods', {
      targetCount: 20,
      fetchFn: mockFetch,
    });
    const words = res.words.map((w) => w.word);
    assert.equal(res.name, 'Greek Gods');
    assert.equal(res.sourceLabel, 'Wikipedia');
    assert.ok(words.includes('Zeus'));
    assert.ok(words.includes('Atlas'));
    assert.ok(words.includes('Poseidon'));
    assert.ok(words.includes('Athena'));
    assert.ok(!words.includes('Homer'));
  });

  it('falls back to Datamuse concrete nouns for everyday topics when Wikipedia categories are empty', async () => {
    const mockFetch = createMockFetch([
      {
        match: (u) => u.includes('en.wikipedia.org'),
        body: { query: { search: [] } },
      },
      {
        match: (u) => u.includes('api.datamuse.com') && u.includes('rel_trg='),
        body: [
          { word: 'stove', tags: ['n', 'f:22.4'] },
          { word: 'refrigerator', tags: ['n', 'f:18.1'] },
          { word: 'quickly', tags: ['adv', 'f:50.0'] }, // non-noun -> filtered out
          { word: 'obscureword', tags: ['n', 'f:0.1'] }, // too rare -> filtered out
        ],
      },
      {
        match: (u) => u.includes('api.datamuse.com') && u.includes('topics='),
        body: [
          { word: 'toaster', tags: ['n', 'f:10.5'] },
          { word: 'knife', tags: ['n', 'f:45.0'] },
        ],
      },
    ]);

    const res = await generateTopicWordList('kitchen', {
      targetCount: 20,
      fetchFn: mockFetch,
    });
    const words = res.words.map((w) => w.word);
    assert.equal(res.name, 'Kitchen');
    assert.equal(res.sourceLabel, 'Datamuse');
    assert.deepEqual(words, ['Knife', 'Stove', 'Refrigerator', 'Toaster']);
  });
});
