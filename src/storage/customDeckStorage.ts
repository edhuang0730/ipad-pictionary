import { Platform } from 'react-native';
import { CustomWordDeck } from '../types/game';

const WEB_STORAGE_KEY = 'pictionary_custom_decks_v1';
const NATIVE_FILENAME = 'pictionary_custom_decks.json';

function sanitizeDecks(raw: unknown): CustomWordDeck[] {
  if (!Array.isArray(raw)) return [];
  const valid: CustomWordDeck[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const deck = item as Partial<CustomWordDeck>;
    if (
      typeof deck.id !== 'string' ||
      typeof deck.name !== 'string' ||
      !Array.isArray(deck.words)
    ) {
      continue;
    }

    const cleanWords = deck.words
      .filter(
        (w) =>
          w &&
          typeof w.word === 'string' &&
          w.word.trim().length > 0 &&
          (w.difficulty === 'Easy' ||
            w.difficulty === 'Medium' ||
            w.difficulty === 'Hard')
      )
      .map((w) => ({
        word: w.word.trim(),
        category:
          typeof w.category === 'string' && w.category.trim()
            ? w.category.trim()
            : deck.name!.trim(),
        difficulty: w.difficulty,
      }));

    if (cleanWords.length === 0) continue;

    valid.push({
      id: deck.id,
      name: deck.name.trim(),
      topic: typeof deck.topic === 'string' ? deck.topic : deck.name.trim(),
      sourceLabel:
        typeof deck.sourceLabel === 'string' ? deck.sourceLabel : 'Custom',
      words: cleanWords,
      createdAt:
        typeof deck.createdAt === 'number' ? deck.createdAt : Date.now(),
      updatedAt:
        typeof deck.updatedAt === 'number' ? deck.updatedAt : Date.now(),
    });
  }

  return valid;
}

export async function loadCustomDecks(): Promise<CustomWordDeck[]> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !window.localStorage) return [];
      const stored = window.localStorage.getItem(WEB_STORAGE_KEY);
      if (!stored) return [];
      return sanitizeDecks(JSON.parse(stored));
    }

    const FileSystem = require('expo-file-system') as typeof import('expo-file-system');
    if (!FileSystem.documentDirectory) return [];
    const fileUri = `${FileSystem.documentDirectory}${NATIVE_FILENAME}`;
    const info = await FileSystem.getInfoAsync(fileUri);
    if (!info.exists) return [];
    const content = await FileSystem.readAsStringAsync(fileUri);
    return sanitizeDecks(JSON.parse(content));
  } catch {
    return [];
  }
}

export async function saveCustomDecks(decks: CustomWordDeck[]): Promise<void> {
  const payload = JSON.stringify(decks);
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(WEB_STORAGE_KEY, payload);
      }
      return;
    }

    const FileSystem = require('expo-file-system') as typeof import('expo-file-system');
    if (!FileSystem.documentDirectory) return;
    const fileUri = `${FileSystem.documentDirectory}${NATIVE_FILENAME}`;
    await FileSystem.writeAsStringAsync(fileUri, payload);
  } catch {
    // Non-fatal: keep decks in memory even if disk write fails
  }
}
