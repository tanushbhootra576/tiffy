import React from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View,
  type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius } from '../lib/theme';

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function H2({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.h2, style]}>{children}</Text>;
}

export function Muted({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'accent' | 'ok' | 'risk' | 'dark' }) {
  const toneStyle = {
    neutral: { backgroundColor: colors.surface2, color: colors.inkSoft },
    accent: { backgroundColor: colors.accentWash, color: colors.accentInk },
    ok: { backgroundColor: colors.okWash, color: colors.ok },
    risk: { backgroundColor: colors.riskWash, color: colors.risk },
    dark: { backgroundColor: colors.rail, color: colors.railInk },
  }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: toneStyle.backgroundColor }]}>
      <Text style={[styles.pillText, { color: toneStyle.color }]}>{label}</Text>
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(active) }}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function Btn({
  label, onPress, kind = 'primary', disabled, loading, style, small,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'dark' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const bg = kind === 'primary' ? colors.accent : kind === 'dark' ? colors.rail : kind === 'danger' ? colors.risk : 'transparent';
  const fg = kind === 'ghost' ? colors.ink : '#FFFFFF';
  const border = kind === 'ghost' ? colors.lineStrong : bg;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <Text style={[styles.btnText, small && { fontSize: 13 }, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator color={colors.accent} />
      <Muted style={{ marginTop: 8 }}>{label}</Muted>
    </View>
  );
}

export function ErrorCard({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card style={{ borderColor: colors.risk, backgroundColor: colors.riskWash }}>
      <Text style={{ color: colors.risk, fontWeight: '700', marginBottom: 4 }}>Something went wrong</Text>
      <Text style={{ color: colors.ink, fontSize: 13, lineHeight: 19 }}>{message}</Text>
      {onRetry ? <Btn label="Try again" kind="ghost" small onPress={onRetry} style={{ marginTop: 10, alignSelf: 'flex-start' }} /> : null}
    </Card>
  );
}

export function Bar({ value, color = colors.accent }: { value: number; color?: string }) {
  const width = `${Math.max(2, Math.min(100, Math.round(value * 100)))}%` as const;
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width, backgroundColor: color }]} />
    </View>
  );
}

export function Screen({
  title, subtitle, children, refreshing, onRefresh, right, footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  right?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.accent} /> : undefined}
      >
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  subtitle: { fontSize: 12.5, color: colors.inkSoft, marginTop: 2 },
  scrollContent: { padding: 16, paddingBottom: 40, gap: 12 },
  footer: {
    paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.surface,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.md, padding: 14,
    borderWidth: 1, borderColor: colors.line,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  h2: { fontSize: 15.5, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  muted: { fontSize: 12.5, color: colors.inkSoft, lineHeight: 18 },
  pill: { borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' },
  pillText: { fontSize: 11, fontWeight: '700' },
  chip: {
    borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 7,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
  },
  chipActive: { backgroundColor: colors.rail, borderColor: colors.rail },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  chipTextActive: { color: colors.railInk },
  btn: {
    borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: 20, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', minHeight: 46,
  },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 14, minHeight: 36 },
  btnText: { fontSize: 14.5, fontWeight: '700' },
  centerBox: { padding: 32, alignItems: 'center', justifyContent: 'center' },
  barTrack: { height: 8, borderRadius: 999, backgroundColor: colors.surface2, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 999 },
});
