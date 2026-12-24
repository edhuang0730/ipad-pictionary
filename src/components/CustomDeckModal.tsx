import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CustomWordDeck, WordEntry } from '../types/game';
import {
  ConcreteDifficulty,
  generateTopicWordList,
} from '../services/topicWordGenerator';

interface CustomDeckModalProps {
  visible: boolean;
  editingDeck: CustomWordDeck | null;
  onClose: () => void;
  onSaveDeck: (deck: CustomWordDeck) => void;
  onDeleteDeck?: (deckId: string) => void;
}

const EXAMPLE_TOPICS = [
  'League of Legends',
  'Greek Gods',
  'Pokémon',
  'Valorant',
  'Harry Potter',
  'Marvel Superheroes',
  'Star Wars',
  'Kitchen',
];

const WORD_COUNT_OPTIONS = [30, 50, 80];
const DIFFICULTY_CYCLE: ConcreteDifficulty[] = ['Easy', 'Medium', 'Hard'];

function nextDifficulty(cur: ConcreteDifficulty): ConcreteDifficulty {
  const idx = DIFFICULTY_CYCLE.indexOf(cur);
  return DIFFICULTY_CYCLE[(idx + 1) % DIFFICULTY_CYCLE.length];
}

function difficultyColors(diff: ConcreteDifficulty): {
  bg: string;
  text: string;
  label: string;
} {
  if (diff === 'Easy') {
    return { bg: 'rgba(16, 185, 129, 0.22)', text: '#34D399', label: 'E' };
  }
  if (diff === 'Medium') {
    return { bg: 'rgba(245, 158, 11, 0.22)', text: '#FBBF24', label: 'M' };
  }
  return { bg: 'rgba(239, 68, 68, 0.22)', text: '#F87171', label: 'H' };
}

export const CustomDeckModal: React.FC<CustomDeckModalProps> = ({
  visible,
  editingDeck,
  onClose,
  onSaveDeck,
  onDeleteDeck,
}) => {
  const [topicInput, setTopicInput] = useState('');
  const [deckName, setDeckName] = useState('');
  const [sourceLabel, setSourceLabel] = useState('Custom');
  const [targetCount, setTargetCount] = useState<number>(50);
  const [words, setWords] = useState<WordEntry[]>([]);
  const [manualWord, setManualWord] = useState('');
  const [manualDifficulty, setManualDifficulty] =
    useState<ConcreteDifficulty>('Medium');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (editingDeck) {
      setTopicInput(editingDeck.topic);
      setDeckName(editingDeck.name);
      setSourceLabel(editingDeck.sourceLabel);
      setWords(editingDeck.words.map((w) => ({ ...w })));
    } else {
      setTopicInput('');
      setDeckName('');
      setSourceLabel('Custom');
      setWords([]);
    }
    setManualWord('');
    setManualDifficulty('Medium');
    setErrorMsg(null);
    setIsGenerating(false);
  }, [visible, editingDeck]);

  const handleGenerate = async (overrideTopic?: string) => {
    const query = (overrideTopic ?? topicInput).trim();
    if (!query) {
      setErrorMsg('Type a topic first (e.g. "League of Legends" or "Greek Gods").');
      return;
    }

    if (overrideTopic !== undefined) {
      setTopicInput(overrideTopic);
    }

    setErrorMsg(null);
    setIsGenerating(true);
    try {
      const result = await generateTopicWordList(query, { targetCount });
      setDeckName(result.name);
      setSourceLabel(result.sourceLabel);
      setWords(result.words);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'Unable to fetch words. Check Wi-Fi connection or add words manually below.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAddManualWord = () => {
    const trimmed = manualWord.trim();
    if (!trimmed) return;

    const lower = trimmed.toLowerCase();
    if (words.some((w) => w.word.toLowerCase() === lower)) {
      setErrorMsg(`"${trimmed}" is already in this word list.`);
      return;
    }

    const effectiveName = deckName.trim() || topicInput.trim() || 'Custom Deck';
    if (!deckName.trim()) {
      setDeckName(effectiveName);
    }

    setErrorMsg(null);
    setWords((prev) => [
      { word: trimmed, category: effectiveName, difficulty: manualDifficulty },
      ...prev,
    ]);
    setManualWord('');
  };

  const handleRemoveWord = (index: number) => {
    setWords((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleCycleDifficulty = (index: number) => {
    setWords((prev) =>
      prev.map((entry, idx) =>
        idx === index
          ? { ...entry, difficulty: nextDifficulty(entry.difficulty) }
          : entry
      )
    );
  };

  const handleSave = () => {
    const finalName = deckName.trim() || topicInput.trim();
    if (!finalName || words.length === 0) return;

    const now = Date.now();
    const deck: CustomWordDeck = {
      id:
        editingDeck?.id ||
        `deck_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: finalName,
      topic: topicInput.trim() || finalName,
      sourceLabel: sourceLabel || 'Custom',
      words: words.map((w) => ({
        word: w.word.trim(),
        category: finalName,
        difficulty: w.difficulty,
      })),
      createdAt: editingDeck?.createdAt ?? now,
      updatedAt: now,
    };

    onSaveDeck(deck);
  };

  const easyCount = words.filter((w) => w.difficulty === 'Easy').length;
  const medCount = words.filter((w) => w.difficulty === 'Medium').length;
  const hardCount = words.filter((w) => w.difficulty === 'Hard').length;
  const canSave = (deckName.trim().length > 0 || topicInput.trim().length > 0) && words.length > 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>
                {editingDeck
                  ? `✏️ Edit Deck: ${editingDeck.name}`
                  : '✨ Automated Topic Word List Generator'}
              </Text>
              <Text style={styles.subtitle}>
                Type any topic to auto-fetch words from public APIs (zero API key
                needed), edit freely, and save offline on your iPad.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeIconBtn}>
              <Text style={styles.closeIconText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Generator Bar */}
          <View style={styles.generatorBox}>
            <View style={styles.generatorInputRow}>
              <TextInput
                style={styles.topicInput}
                value={topicInput}
                onChangeText={setTopicInput}
                placeholder='Enter a topic (e.g. "League of Legends", "Greek Gods", "Kitchen")...'
                placeholderTextColor="#64748B"
                maxLength={60}
                returnKeyType="search"
                onSubmitEditing={() => handleGenerate()}
              />

              <View style={styles.countGroup}>
                {WORD_COUNT_OPTIONS.map((cnt) => {
                  const active = targetCount === cnt;
                  return (
                    <TouchableOpacity
                      key={cnt}
                      onPress={() => setTargetCount(cnt)}
                      style={[
                        styles.countChip,
                        active && styles.countChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.countChipText,
                          active && styles.countChipTextActive,
                        ]}
                      >
                        {cnt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                onPress={() => handleGenerate()}
                disabled={isGenerating}
                style={[
                  styles.generateBtn,
                  isGenerating && styles.generateBtnBusy,
                ]}
              >
                {isGenerating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.generateBtnText}>
                    {words.length > 0 ? '🔄 Regenerate' : '✨ Generate'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            {/* Quick Example Chips */}
            <View style={styles.examplesRow}>
              <Text style={styles.examplesLabel}>Try:</Text>
              {EXAMPLE_TOPICS.map((sample) => (
                <TouchableOpacity
                  key={sample}
                  disabled={isGenerating}
                  onPress={() => handleGenerate(sample)}
                  style={styles.exampleChip}
                >
                  <Text style={styles.exampleChipText}>{sample}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {errorMsg ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
              </View>
            ) : null}
          </View>

          {/* Deck Name + Manual Add Bar */}
          <View style={styles.editorToolbar}>
            <View style={styles.deckNameWrap}>
              <Text style={styles.fieldMiniLabel}>DECK NAME</Text>
              <TextInput
                style={styles.deckNameInput}
                value={deckName}
                onChangeText={setDeckName}
                placeholder="Deck name..."
                placeholderTextColor="#64748B"
                maxLength={32}
              />
            </View>

            <View style={styles.manualAddWrap}>
              <Text style={styles.fieldMiniLabel}>ADD CUSTOM WORD</Text>
              <View style={styles.manualAddRow}>
                <TextInput
                  style={styles.manualWordInput}
                  value={manualWord}
                  onChangeText={setManualWord}
                  placeholder="Type a custom word..."
                  placeholderTextColor="#64748B"
                  maxLength={32}
                  returnKeyType="done"
                  onSubmitEditing={handleAddManualWord}
                />
                <TouchableOpacity
                  onPress={() =>
                    setManualDifficulty((prev) => nextDifficulty(prev))
                  }
                  style={styles.diffCycleBtn}
                >
                  <Text
                    style={[
                      styles.diffCycleText,
                      { color: difficultyColors(manualDifficulty).text },
                    ]}
                  >
                    {manualDifficulty}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleAddManualWord}
                  disabled={!manualWord.trim()}
                  style={[
                    styles.addWordBtn,
                    !manualWord.trim() && styles.addWordBtnDisabled,
                  ]}
                >
                  <Text style={styles.addWordBtnText}>+ Add</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Stats Bar */}
          <View style={styles.statsBar}>
            <Text style={styles.statsText}>
              📚 {words.length} words • Source: {sourceLabel}
            </Text>
            <Text style={styles.statsBreakdown}>
              <Text style={{ color: '#34D399' }}>Easy: {easyCount}</Text> •{' '}
              <Text style={{ color: '#FBBF24' }}>Med: {medCount}</Text> •{' '}
              <Text style={{ color: '#F87171' }}>Hard: {hardCount}</Text>
              {'   '}(Tap E/M/H to change difficulty)
            </Text>
          </View>

          {/* Word Chips Grid */}
          <ScrollView
            style={styles.wordsScroll}
            contentContainerStyle={styles.wordsGrid}
          >
            {words.length === 0 ? (
              <View style={styles.emptyWordsBox}>
                <Text style={styles.emptyWordsIcon}>🪄</Text>
                <Text style={styles.emptyWordsTitle}>No Words Yet</Text>
                <Text style={styles.emptyWordsSub}>
                  Enter a topic above and tap "✨ Generate", tap one of the
                  example chips, or add your own custom words!
                </Text>
              </View>
            ) : (
              words.map((entry, idx) => {
                const badge = difficultyColors(entry.difficulty);
                return (
                  <View key={`${entry.word}-${idx}`} style={styles.wordPill}>
                    <TouchableOpacity
                      onPress={() => handleCycleDifficulty(idx)}
                      style={[
                        styles.wordDiffBadge,
                        { backgroundColor: badge.bg },
                      ]}
                    >
                      <Text
                        style={[styles.wordDiffText, { color: badge.text }]}
                      >
                        {badge.label}
                      </Text>
                    </TouchableOpacity>
                    <Text style={styles.wordPillText} numberOfLines={1}>
                      {entry.word}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleRemoveWord(idx)}
                      style={styles.wordRemoveBtn}
                    >
                      <Text style={styles.wordRemoveText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </ScrollView>

          {/* Footer Actions */}
          <View style={styles.footerRow}>
            {editingDeck && onDeleteDeck ? (
              <TouchableOpacity
                onPress={() => onDeleteDeck(editingDeck.id)}
                style={styles.deleteBtn}
              >
                <Text style={styles.deleteBtnText}>🗑 Delete Deck</Text>
              </TouchableOpacity>
            ) : (
              <View />
            )}

            <View style={styles.footerRight}>
              <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSave}
                disabled={!canSave}
                style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
              >
                <Text style={styles.saveBtnText}>
                  💾 Save & Select Deck ({words.length})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '94%',
    maxWidth: 960,
    height: '90%',
    maxHeight: 680,
    backgroundColor: '#1E293B',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#475569',
    padding: 18,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '900',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  closeIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIconText: {
    color: '#CBD5E1',
    fontSize: 15,
    fontWeight: '800',
  },
  generatorBox: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 8,
  },
  generatorInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topicInput: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  countGroup: {
    flexDirection: 'row',
    gap: 4,
  },
  countChip: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  countChipActive: {
    backgroundColor: '#312E81',
    borderColor: '#818CF8',
  },
  countChipText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '800',
  },
  countChipTextActive: {
    color: '#FDE047',
  },
  generateBtn: {
    backgroundColor: '#4F46E5',
    borderWidth: 1,
    borderColor: '#818CF8',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minWidth: 126,
    alignItems: 'center',
    justifyContent: 'center',
  },
  generateBtnBusy: {
    opacity: 0.75,
  },
  generateBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  examplesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  examplesLabel: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  exampleChip: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  exampleChipText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  errorBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
    fontWeight: '700',
  },
  editorToolbar: {
    flexDirection: 'row',
    gap: 12,
  },
  deckNameWrap: {
    flex: 0.9,
    gap: 4,
  },
  manualAddWrap: {
    flex: 1.3,
    gap: 4,
  },
  fieldMiniLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  deckNameInput: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#FDE047',
    fontSize: 14,
    fontWeight: '800',
  },
  manualAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  manualWordInput: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  diffCycleBtn: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 74,
    alignItems: 'center',
  },
  diffCycleText: {
    fontSize: 12,
    fontWeight: '900',
  },
  addWordBtn: {
    backgroundColor: '#0EA5E9',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addWordBtnDisabled: {
    backgroundColor: '#334155',
    opacity: 0.6,
  },
  addWordBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  statsText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '800',
  },
  statsBreakdown: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  wordsScroll: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  wordsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    gap: 8,
  },
  emptyWordsBox: {
    width: '100%',
    paddingVertical: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWordsIcon: {
    fontSize: 36,
    marginBottom: 8,
  },
  emptyWordsTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptyWordsSub: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 420,
  },
  wordPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 999,
    paddingLeft: 5,
    paddingRight: 8,
    paddingVertical: 5,
    gap: 6,
  },
  wordDiffBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordDiffText: {
    fontSize: 11,
    fontWeight: '900',
  },
  wordPillText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
    maxWidth: 180,
  },
  wordRemoveBtn: {
    paddingHorizontal: 3,
    paddingVertical: 1,
  },
  wordRemoveText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '900',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  deleteBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderWidth: 1,
    borderColor: '#EF4444',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  deleteBtnText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '800',
  },
  cancelBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  cancelBtnText: {
    color: '#E2E8F0',
    fontSize: 14,
    fontWeight: '800',
  },
  saveBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  saveBtnDisabled: {
    backgroundColor: '#334155',
    opacity: 0.6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
});
