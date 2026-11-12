import React from 'react';
import { View, Image, Text, StyleSheet } from 'react-native';

export interface LocalAvatarPreset {
  emoji: string;
  bg: string;
}

export const LOCAL_AVATAR_PRESETS: LocalAvatarPreset[] = [
  { emoji: '🦊', bg: '#EA580C' },
  { emoji: '🐼', bg: '#2563EB' },
  { emoji: '🐸', bg: '#16A34A' },
  { emoji: '🦄', bg: '#9333EA' },
  { emoji: '🐙', bg: '#E11D48' },
  { emoji: '🦁', bg: '#D97706' },
  { emoji: '🤖', bg: '#0891B2' },
  { emoji: '👽', bg: '#4F46E5' },
  { emoji: '🐯', bg: '#CA8A04' },
  { emoji: '🐨', bg: '#0D9488' },
  { emoji: '🦖', bg: '#65A30D' },
  { emoji: '🦉', bg: '#7C3AED' },
];

export function formatEmojiAvatarUri(emoji: string, bg: string): string {
  return `emoji:${emoji}:${bg}`;
}

export function parseEmojiAvatarUri(
  uri?: string
): { emoji: string; bg: string } | null {
  if (!uri || !uri.startsWith('emoji:')) return null;
  const parts = uri.split(':');
  if (parts.length < 3) return null;
  return {
    emoji: parts[1] || '🎨',
    bg: parts.slice(2).join(':') || '#312E81',
  };
}

interface PlayerAvatarProps {
  uri?: string;
  name: string;
  size?: number;
  borderColor?: string;
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  uri,
  name,
  size = 56,
  borderColor = '#818CF8',
}) => {
  const initials = (name || 'P')
    .trim()
    .split(/\s+/)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  if (uri && uri.startsWith('data:image/')) {
    return (
      <Image
        source={{ uri }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: Math.max(2, Math.round(size * 0.06)),
          borderColor,
          backgroundColor: '#0F172A',
        }}
      />
    );
  }

  const emojiAvatar = parseEmojiAvatarUri(uri);
  if (emojiAvatar) {
    return (
      <View
        style={[
          styles.fallbackCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: Math.max(2, Math.round(size * 0.06)),
            borderColor,
            backgroundColor: emojiAvatar.bg,
          },
        ]}
      >
        <Text style={{ fontSize: Math.round(size * 0.5) }}>
          {emojiAvatar.emoji}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.fallbackCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: Math.max(2, Math.round(size * 0.06)),
          borderColor,
        },
      ]}
    >
      <Text style={[styles.initialsText, { fontSize: Math.round(size * 0.38) }]}>
        {initials}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  fallbackCircle: {
    backgroundColor: '#312E81',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    color: '#F8FAFC',
    fontWeight: '800',
  },
});
