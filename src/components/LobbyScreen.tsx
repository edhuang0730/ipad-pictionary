import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {
  CustomWordDeck,
  GameSettings,
  Player,
  WordCategory,
  WordDifficulty,
} from '../types/game';
import { WORD_CATEGORIES, WORD_DIFFICULTIES } from '../data/words';
import { ServerStatus } from '../server/EmbeddedServer';
import {
  formatEmojiAvatarUri,
  LOCAL_AVATAR_PRESETS,
  PlayerAvatar,
} from './PlayerAvatar';
import { CustomDeckModal } from './CustomDeckModal';

interface LobbyScreenProps {
  players: Player[];
  settings: GameSettings;
  customDecks: CustomWordDeck[];
  serverStatus: ServerStatus;
  isMuted: boolean;
  onToggleMute: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onSaveCustomDeck: (deck: CustomWordDeck) => void;
  onDeleteCustomDeck: (deckId: string) => void;
  onRemovePlayer: (playerId: string) => void;
  onAddLocalPlayer: (name: string, avatarDataUrl: string) => void;
  onAddDemoPlayer: () => void;
  onStartGame: () => void;
}

const TURN_DURATION_OPTIONS = [30, 45, 60, 90, 120];
const ROUND_OPTIONS = [1, 2, 3, 4, 5];

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  players,
  settings,
  customDecks,
  serverStatus,
  isMuted,
  onToggleMute,
  onUpdateSettings,
  onSaveCustomDeck,
  onDeleteCustomDeck,
  onRemovePlayer,
  onAddLocalPlayer,
  onAddDemoPlayer,
  onStartGame,
}) => {
  const [newPlayerName, setNewPlayerName] = useState('');
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [deckModalVisible, setDeckModalVisible] = useState(false);
  const [editingDeck, setEditingDeck] = useState<CustomWordDeck | null>(null);

  const canStart = players.length >= 2;
  const isLocalPartyMode = settings.localPartyMode !== false;
  const activeCustomIds = settings.activeCustomDeckIds ?? [];
  const hasActiveCustomDecks = activeCustomIds.length > 0;
  const mixCustomWithBuiltIn = !!settings.mixCustomWithBuiltIn;
  const currentPreset =
    LOCAL_AVATAR_PRESETS[selectedPresetIdx % LOCAL_AVATAR_PRESETS.length];

  const handleToggleCustomDeck = (deckId: string) => {
    const isSelected = activeCustomIds.includes(deckId);
    const nextIds = isSelected
      ? activeCustomIds.filter((id) => id !== deckId)
      : [...activeCustomIds, deckId];
    onUpdateSettings({
      activeCustomDeckIds: nextIds,
      mixCustomWithBuiltIn: nextIds.length > 0 ? mixCustomWithBuiltIn : false,
    });
  };

  const handleSelectBuiltInCategory = (cat: WordCategory) => {
    if (hasActiveCustomDecks && !mixCustomWithBuiltIn) {
      onUpdateSettings({ category: cat, activeCustomDeckIds: [] });
    } else {
      onUpdateSettings({ category: cat });
    }
  };

  const handleOpenNewDeckModal = () => {
    setEditingDeck(null);
    setDeckModalVisible(true);
  };

  const handleOpenEditDeckModal = (deck: CustomWordDeck) => {
    setEditingDeck(deck);
    setDeckModalVisible(true);
  };

  const handleSubmitNewPlayer = () => {
    const trimmed = newPlayerName.trim();
    if (!trimmed) return;
    const avatarUri = formatEmojiAvatarUri(
      currentPreset.emoji,
      currentPreset.bg
    );
    onAddLocalPlayer(trimmed, avatarUri);
    setNewPlayerName('');
    setSelectedPresetIdx((prev) => (prev + 1) % LOCAL_AVATAR_PRESETS.length);
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Text style={styles.logoEmoji}>🎨</Text>
          <View>
            <Text style={styles.title}>PICTIONARY PARTY</Text>
            <Text style={styles.subtitle}>
              Draw on the iPad • Watch Live on Phones • Shout Out Answers!
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <View
            style={[
              styles.serverBadge,
              serverStatus.running
                ? styles.serverBadgeOnline
                : styles.serverBadgeOffline,
            ]}
          >
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: serverStatus.running ? '#10B981' : '#F59E0B',
                },
              ]}
            />
            <Text style={styles.serverBadgeText}>
              {serverStatus.running
                ? `Server Online: ${serverStatus.url}`
                : `Server Starting (${serverStatus.url})`}
            </Text>
          </View>

          <TouchableOpacity onPress={onToggleMute} style={styles.muteBtn}>
            <Text style={styles.muteBtnText}>
              {isMuted ? '🔇 Muted' : '🔊 Sound ON'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Split Content */}
      <View style={styles.mainRow}>
        {/* LEFT COLUMN: Mode Selector + QR Code + Game Settings */}
        <ScrollView
          style={styles.leftCol}
          contentContainerStyle={styles.leftColContent}
        >
          {/* Party Mode Selector Card */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>🎮 How Are You Playing?</Text>
            <View style={styles.modeToggleRow}>
              <TouchableOpacity
                onPress={() => onUpdateSettings({ localPartyMode: true })}
                style={[
                  styles.modeOptionBtn,
                  isLocalPartyMode && styles.modeOptionBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.modeOptionTitle,
                    isLocalPartyMode && styles.modeOptionTitleActive,
                  ]}
                >
                  🛋️ Local Party Mode
                </Text>
                <Text style={styles.modeOptionDesc}>
                  Enter names on iPad • Share 1+ phones/screens to guess
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => onUpdateSettings({ localPartyMode: false })}
                style={[
                  styles.modeOptionBtn,
                  !isLocalPartyMode && styles.modeOptionBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.modeOptionTitle,
                    !isLocalPartyMode && styles.modeOptionTitleActive,
                  ]}
                >
                  📱 Individual Phones
                </Text>
                <Text style={styles.modeOptionDesc}>
                  Each player joins with their own phone & selfie
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* QR Code Card */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {isLocalPartyMode
                ? '📺 Connect Shared Guesser Device(s)'
                : '📱 Scan to Join on Phone'}
            </Text>
            <Text style={styles.sectionHint}>
              {isLocalPartyMode
                ? 'Scan on 1 or more shared phones/tablets to mirror the live drawing canvas & word hints for guessers — no phone sign-up required!'
                : 'Open your phone camera, scan the QR code, snap a selfie & enter your name!'}
            </Text>

            <View style={styles.qrRow}>
              <View style={styles.qrBox}>
                <QRCode
                  value={serverStatus.url || 'http://192.168.1.100:8080'}
                  size={140}
                  backgroundColor="#FFFFFF"
                  color="#0F172A"
                />
              </View>

              <View style={styles.qrInfo}>
                <Text style={styles.urlLabel}>OR TYPE IN BROWSER:</Text>
                <View style={styles.urlPill}>
                  <Text style={styles.urlText}>{serverStatus.url}</Text>
                </View>
                {isLocalPartyMode ? (
                  <>
                    <Text style={styles.stepItem}>
                      1️⃣ Enter all player names on the iPad →
                    </Text>
                    <Text style={styles.stepItem}>
                      2️⃣ Scan QR on 1+ shared phones to watch live
                    </Text>
                    <Text style={styles.stepItem}>
                      3️⃣ Pass the iPad to draw; guessers share screens!
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.stepItem}>
                      1️⃣ Connect to the same Wi-Fi
                    </Text>
                    <Text style={styles.stepItem}>
                      2️⃣ Take a selfie for your avatar
                    </Text>
                    <Text style={styles.stepItem}>
                      3️⃣ Screen auto-locks to Fullscreen!
                    </Text>
                  </>
                )}
              </View>
            </View>
          </View>

          {/* Game Settings Card */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>⚙️ Game Settings</Text>

            {/* Turn Timer */}
            <Text style={styles.settingLabel}>
              Drawing Time per Turn ({settings.turnDurationSec}s)
            </Text>
            <View style={styles.chipRow}>
              {TURN_DURATION_OPTIONS.map((sec) => {
                const active = settings.turnDurationSec === sec;
                return (
                  <TouchableOpacity
                    key={sec}
                    onPress={() => onUpdateSettings({ turnDurationSec: sec })}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {sec}s
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Total Rounds */}
            <Text style={styles.settingLabel}>
              Rounds per Player ({settings.totalRounds}{' '}
              {settings.totalRounds === 1 ? 'Round' : 'Rounds'})
            </Text>
            <View style={styles.chipRow}>
              {ROUND_OPTIONS.map((r) => {
                const active = settings.totalRounds === r;
                return (
                  <TouchableOpacity
                    key={r}
                    onPress={() => onUpdateSettings({ totalRounds: r })}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {r} {r === 1 ? 'Round' : 'Rounds'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Word Category */}
            <Text style={styles.settingLabel}>
              Built-In Word Category
              {hasActiveCustomDecks && !mixCustomWithBuiltIn
                ? ' (Custom Deck Active)'
                : ''}
            </Text>
            <View style={styles.chipRow}>
              {WORD_CATEGORIES.map((cat: WordCategory) => {
                const active =
                  settings.category === cat &&
                  (!hasActiveCustomDecks || mixCustomWithBuiltIn);
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => handleSelectBuiltInCategory(cat)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Automated Custom Topic Decks */}
            <View style={styles.customDecksHeaderRow}>
              <Text style={[styles.settingLabel, { marginTop: 0, marginBottom: 0 }]}>
                ✨ Custom Topic Decks ({customDecks.length})
              </Text>
              <TouchableOpacity
                onPress={handleOpenNewDeckModal}
                style={styles.generateDeckBtn}
              >
                <Text style={styles.generateDeckBtnText}>
                  + Generate Topic Deck
                </Text>
              </TouchableOpacity>
            </View>

            {customDecks.length === 0 ? (
              <Text style={styles.customDecksEmptyHint}>
                Generate a word list for any topic — e.g. "League of Legends",
                "Greek Gods", "Pokémon", or "Kitchen"!
              </Text>
            ) : (
              <View style={styles.chipRow}>
                {customDecks.map((deck) => {
                  const selected = activeCustomIds.includes(deck.id);
                  return (
                    <View
                      key={deck.id}
                      style={[
                        styles.customDeckChipWrap,
                        selected && styles.customDeckChipWrapActive,
                      ]}
                    >
                      <TouchableOpacity
                        onPress={() => handleToggleCustomDeck(deck.id)}
                        style={styles.customDeckChipMain}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selected && styles.customDeckChipTextActive,
                          ]}
                        >
                          ✨ {deck.name} ({deck.words.length})
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleOpenEditDeckModal(deck)}
                        style={styles.customDeckEditBtn}
                      >
                        <Text style={styles.customDeckEditText}>✏️</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            )}

            {hasActiveCustomDecks && (
              <TouchableOpacity
                onPress={() =>
                  onUpdateSettings({
                    mixCustomWithBuiltIn: !mixCustomWithBuiltIn,
                  })
                }
                style={[
                  styles.mixToggleBtn,
                  mixCustomWithBuiltIn && styles.mixToggleBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.mixToggleText,
                    mixCustomWithBuiltIn && styles.mixToggleTextActive,
                  ]}
                >
                  {mixCustomWithBuiltIn
                    ? `🔀 Mixing Custom Deck(s) + Built-In "${settings.category}"`
                    : '🎯 Playing Custom Deck(s) Only — Tap to Mix with Built-In Words'}
                </Text>
              </TouchableOpacity>
            )}

            {/* Difficulty */}
            <Text style={styles.settingLabel}>Word Difficulty</Text>
            <View style={styles.chipRow}>
              {WORD_DIFFICULTIES.map((diff: WordDifficulty) => {
                const active = settings.difficulty === diff;
                return (
                  <TouchableOpacity
                    key={diff}
                    onPress={() => onUpdateSettings({ difficulty: diff })}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {diff}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>

        {/* RIGHT COLUMN: Player Entry & Connected Players & Start Button */}
        <View style={styles.rightCol}>
          <View style={styles.playersHeader}>
            <View>
              <Text style={styles.sectionTitle}>
                👥 Players ({players.length})
              </Text>
              <Text style={styles.sectionHint}>
                Minimum 2 players required • Enter names below or join by phone
              </Text>
            </View>

            <TouchableOpacity
              onPress={onAddDemoPlayer}
              style={styles.demoPlayerBtn}
            >
              <Text style={styles.demoPlayerBtnText}>+ Quick Demo</Text>
            </TouchableOpacity>
          </View>

          {/* Direct iPad Player Name Entry Box */}
          <View style={styles.addPlayerCard}>
            <View style={styles.addPlayerInputRow}>
              <PlayerAvatar
                uri={formatEmojiAvatarUri(
                  currentPreset.emoji,
                  currentPreset.bg
                )}
                name={newPlayerName || 'P'}
                size={44}
                borderColor="#FDE047"
              />
              <TextInput
                style={styles.playerNameInput}
                value={newPlayerName}
                onChangeText={setNewPlayerName}
                placeholder="Enter player name on iPad..."
                placeholderTextColor="#64748B"
                maxLength={24}
                returnKeyType="done"
                blurOnSubmit={false}
                onSubmitEditing={handleSubmitNewPlayer}
              />
              <TouchableOpacity
                onPress={handleSubmitNewPlayer}
                disabled={!newPlayerName.trim()}
                style={[
                  styles.addPlayerSubmitBtn,
                  !newPlayerName.trim() && styles.addPlayerSubmitBtnDisabled,
                ]}
              >
                <Text style={styles.addPlayerSubmitText}>+ Add Player</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.avatarPickerRow}>
              {LOCAL_AVATAR_PRESETS.map((preset, idx) => {
                const selected =
                  idx === selectedPresetIdx % LOCAL_AVATAR_PRESETS.length;
                return (
                  <TouchableOpacity
                    key={preset.emoji}
                    onPress={() => setSelectedPresetIdx(idx)}
                    style={[
                      styles.avatarChip,
                      { backgroundColor: preset.bg },
                      selected && styles.avatarChipSelected,
                    ]}
                  >
                    <Text style={styles.avatarChipEmoji}>{preset.emoji}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <ScrollView
            style={styles.playersScroll}
            contentContainerStyle={styles.playersGrid}
          >
            {players.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyIcon}>🛋️</Text>
                <Text style={styles.emptyTitle}>Add Players to Begin!</Text>
                <Text style={styles.emptySub}>
                  Type each player's name above and tap "+ Add Player" so
                  everyone can share devices, or scan the QR code on phones.
                </Text>
              </View>
            ) : (
              players.map((p, index) => (
                <View key={p.id} style={styles.playerCard}>
                  <PlayerAvatar
                    uri={p.avatarDataUrl}
                    name={p.name}
                    size={56}
                    borderColor={p.connected ? '#818CF8' : '#64748B'}
                  />
                  <View style={styles.playerCardInfo}>
                    <Text style={styles.playerOrderBadge}>
                      DRAWER #{index + 1}
                    </Text>
                    <Text style={styles.playerName} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text
                      style={[
                        styles.playerStatus,
                        {
                          color: p.isLocal
                            ? '#38BDF8'
                            : p.connected
                            ? '#34D399'
                            : '#94A3B8',
                        },
                      ]}
                    >
                      {p.isLocal
                        ? '● Local Party (iPad)'
                        : p.connected
                        ? '● Phone Connected'
                        : '○ Offline'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => onRemovePlayer(p.id)}
                    style={styles.removeBtn}
                  >
                    <Text style={styles.removeBtnText}>✕</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </ScrollView>

          <TouchableOpacity
            disabled={!canStart}
            onPress={onStartGame}
            style={[styles.startBtn, !canStart && styles.startBtnDisabled]}
          >
            <Text style={styles.startBtnText}>
              {canStart
                ? `🚀 Start Game (${players.length} Players • ${settings.totalRounds} Rounds)`
                : `Waiting for ${Math.max(0, 2 - players.length)} More Player(s)...`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <CustomDeckModal
        visible={deckModalVisible}
        editingDeck={editingDeck}
        onClose={() => setDeckModalVisible(false)}
        onSaveDeck={(deck) => {
          onSaveCustomDeck(deck);
          setDeckModalVisible(false);
        }}
        onDeleteDeck={(deckId) => {
          onDeleteCustomDeck(deckId);
          setDeckModalVisible(false);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    padding: 18,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1E293B',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoEmoji: {
    fontSize: 32,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  serverBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  serverBadgeOnline: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: '#10B981',
  },
  serverBadgeOffline: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderColor: '#F59E0B',
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  serverBadgeText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
  },
  muteBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#475569',
  },
  muteBtnText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  mainRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 16,
  },
  leftCol: {
    flex: 1.05,
  },
  leftColContent: {
    gap: 14,
    paddingBottom: 12,
  },
  rightCol: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
    justifyContent: 'space-between',
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
  },
  sectionHint: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  modeToggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  modeOptionBtn: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderWidth: 2,
    borderColor: '#334155',
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  modeOptionBtnActive: {
    backgroundColor: 'rgba(79, 70, 229, 0.22)',
    borderColor: '#818CF8',
  },
  modeOptionTitle: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '900',
  },
  modeOptionTitleActive: {
    color: '#FDE047',
  },
  modeOptionDesc: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 15,
  },
  qrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginTop: 14,
  },
  qrBox: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 16,
  },
  qrInfo: {
    flex: 1,
    gap: 6,
  },
  urlLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  urlPill: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 4,
  },
  urlText: {
    color: '#FDE047',
    fontSize: 16,
    fontWeight: '900',
  },
  stepItem: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  settingLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 12,
    marginBottom: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  chip: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  chipActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#818CF8',
  },
  chipText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  customDecksHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
  },
  generateDeckBtn: {
    backgroundColor: '#4F46E5',
    borderWidth: 1,
    borderColor: '#818CF8',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  generateDeckBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  customDecksEmptyHint: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
    fontStyle: 'italic',
  },
  customDeckChipWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 10,
    overflow: 'hidden',
  },
  customDeckChipWrapActive: {
    backgroundColor: 'rgba(124, 58, 237, 0.3)',
    borderColor: '#A78BFA',
  },
  customDeckChipMain: {
    paddingLeft: 11,
    paddingRight: 8,
    paddingVertical: 7,
  },
  customDeckChipTextActive: {
    color: '#FDE047',
  },
  customDeckEditBtn: {
    borderLeftWidth: 1,
    borderLeftColor: '#334155',
    paddingHorizontal: 8,
    paddingVertical: 7,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  customDeckEditText: {
    fontSize: 12,
  },
  mixToggleBtn: {
    marginTop: 8,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  mixToggleBtnActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: '#10B981',
  },
  mixToggleText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  mixToggleTextActive: {
    color: '#34D399',
  },
  playersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  demoPlayerBtn: {
    backgroundColor: '#334155',
    borderWidth: 1,
    borderColor: '#475569',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  demoPlayerBtnText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
  },
  addPlayerCard: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#475569',
    marginBottom: 12,
    gap: 10,
  },
  addPlayerInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playerNameInput: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  addPlayerSubmitBtn: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#818CF8',
  },
  addPlayerSubmitBtnDisabled: {
    backgroundColor: '#334155',
    borderColor: '#475569',
    opacity: 0.6,
  },
  addPlayerSubmitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  avatarPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  avatarChip: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    opacity: 0.72,
  },
  avatarChipSelected: {
    borderColor: '#FDE047',
    opacity: 1,
    transform: [{ scale: 1.08 }],
  },
  avatarChipEmoji: {
    fontSize: 17,
  },
  playersScroll: {
    flex: 1,
  },
  playersGrid: {
    gap: 10,
    paddingBottom: 12,
  },
  emptyBox: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyIcon: {
    fontSize: 42,
    marginBottom: 10,
  },
  emptyTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySub: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 12,
  },
  playerCardInfo: {
    flex: 1,
  },
  playerOrderBadge: {
    color: '#818CF8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  playerName: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
  },
  playerStatus: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtnText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '800',
  },
  startBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  startBtnDisabled: {
    backgroundColor: '#334155',
  },
  startBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
  },
});
