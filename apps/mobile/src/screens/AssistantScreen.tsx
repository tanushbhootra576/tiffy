import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Card, H2, Muted, Pill } from '../components/ui';
import { useTabNav, type TabName } from '../lib/nav';
import { useSession } from '../lib/session';
import { colors, inr, radius } from '../lib/theme';
import type { AgentAnswer, AgentProposal, AgentTrace } from '../lib/types';

interface PlacedSummary {
  id: string;
  total: number;
  channel: 'swiggy_food' | 'instamart';
  status: string;
  pickupPointId: string | null;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  tools?: AgentTrace[];
  links?: Array<{ label: string; href: string }>;
  proposal?: AgentProposal | null;
  proposalState?: 'pending' | 'confirming' | 'done' | 'declined' | 'error';
  proposalError?: string;
  placedOrder?: PlacedSummary | null;
  retryPrompt?: string;
}

const SUGGESTIONS = [
  "What's the lunch skip risk?",
  'Suggest lunch under ₹120',
  'Order a dosa for me',
  'Find chips on Instamart',
  'Track my order',
];

function tabForHref(href: string): { tab: TabName; label: string } | null {
  if (!href.startsWith('#/student')) return null;
  if (href.includes('/mess')) return { tab: 'Mess', label: 'Open Mess Pulse' };
  if (href.includes('/instamart') || href.includes('/discover')) return { tab: 'Order', label: 'Open menu' };
  if (href.includes('/orders') || href.includes('/pass')) return { tab: 'Pass', label: 'Open pass & orders' };
  if (href.includes('/profile')) return { tab: 'Today', label: 'Open today' };
  return { tab: 'Today', label: 'Open today' };
}

let msgSeq = 0;
function nextId(prefix: string): string {
  msgSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${msgSeq}`;
}

export function AssistantScreen() {
  const { api, profile, saveLatestOrder } = useSession();
  const nav = useTabNav();
  const scrollRef = useRef<ScrollViewInstance>(null);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text:
        "Hi! I'm Tiffy, your campus food agent. Ask me about today's mess, votes, demand, meal windows, kitchens, Instamart or your order. I use campus tools to answer — and I always ask for your confirmation before placing anything.",
    },
  ]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);

  const updateMessage = useCallback((id: string, patch: Partial<ChatMessage>) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }, []);

  const scrollToEnd = useCallback(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }, []);

  const ask = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || pending || !profile) return;
      setPending(true);
      setInput('');
      const userMsg: ChatMessage = { id: nextId('u'), role: 'user', text };
      setMessages((prev) => [...prev, userMsg]);
      scrollToEnd();
      try {
        const answer: AgentAnswer = await api.ask(text, { studentName: profile.name, hostelId: profile.hostelId });
        const assistantMsg: ChatMessage = {
          id: nextId('a'),
          role: 'assistant',
          text: answer.reply,
          tools: answer.tools,
          links: answer.links,
          proposal: answer.confirm,
          proposalState: answer.confirm ? 'pending' : undefined,
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'Tiffy could not answer right now.';
        setMessages((prev) => [
          ...prev,
          {
            id: nextId('e'),
            role: 'assistant',
            text: `I couldn't reach the Tiffy server. ${detail}`,
            retryPrompt: text,
          },
        ]);
      } finally {
        setPending(false);
        scrollToEnd();
      }
    },
    [api, pending, profile, scrollToEnd],
  );

  const confirmProposal = useCallback(
    async (message: ChatMessage) => {
      const proposal = message.proposal;
      if (!proposal || message.proposalState === 'confirming' || message.proposalState === 'done') return;
      updateMessage(message.id, { proposalState: 'confirming', proposalError: undefined });
      scrollToEnd();
      try {
        const result = await api.confirmOrder(proposal.id);
        const placed: PlacedSummary | null = result.order
          ? {
              id: result.order.id,
              total: result.order.total,
              channel: result.order.channel,
              status: result.order.status,
              pickupPointId: result.order.pickupPointId,
            }
          : null;
        // Fetch the full order (with its single-use QR/OTP) so the Pass tab can show it.
        if (placed) {
          try {
            const full = await api.getOrder(placed.channel === 'instamart' ? 'instamart' : 'food', placed.id);
            await saveLatestOrder(full);
          } catch {
            // The order exists; the Pass tab also lists and loads it on demand.
          }
        }
        updateMessage(message.id, { proposalState: 'done', placedOrder: placed });
      } catch (err) {
        updateMessage(message.id, {
          proposalState: 'error',
          proposalError: err instanceof Error ? err.message : 'The simulated order could not be placed.',
        });
      } finally {
        scrollToEnd();
      }
    },
    [api, saveLatestOrder, scrollToEnd, updateMessage],
  );

  const declineProposal = useCallback(
    (messageId: string) => {
      updateMessage(messageId, { proposalState: 'declined' });
    },
    [updateMessage],
  );

  if (!profile) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Tiffy AI</Text>
            <Text style={styles.subtitle}>Campus agent · simulated commerce · asks before ordering</Text>
          </View>
          <Pill label="Simulated tools" tone="accent" />
        </View>
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={scrollToEnd}
          contentContainerStyle={styles.chatContent}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((m) => {
            if (m.role === 'user') {
              return (
                <View key={m.id} style={styles.userRow}>
                  <View style={styles.userBubble}>
                    <Text style={styles.userText}>{m.text}</Text>
                  </View>
                </View>
              );
            }
            const linkTabs = (m.links ?? [])
              .map((l) => ({ href: l.href, target: tabForHref(l.href), source: l }))
              .filter((x): x is { href: string; target: { tab: TabName; label: string }; source: { label: string; href: string } } => x.target !== null);
            const seenTabs = new Set<TabName>();
            const uniqueTabs = linkTabs.filter((l) => {
              if (seenTabs.has(l.target.tab)) return false;
              seenTabs.add(l.target.tab);
              return true;
            });

            return (
              <View key={m.id} style={{ gap: 6 }}>
                <View style={styles.aiBubble}>
                  <Text style={styles.aiName}>Tiffy</Text>
                  <Text style={styles.aiText}>{m.text}</Text>
                  {m.tools && m.tools.length ? (
                    <View style={styles.toolsBox}>
                      <Text style={styles.toolsTitle}>
                        {m.tools.length} tool{m.tools.length === 1 ? '' : 's'} used · simulated
                      </Text>
                      {m.tools.map((t, i) => (
                        <Text key={`${t.tool}-${i}`} style={styles.toolLine} numberOfLines={2}>
                          • {t.tool} — {t.summary}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </View>

                {m.retryPrompt ? (
                  <Btn label="Try again" kind="ghost" small onPress={() => void ask(m.retryPrompt ?? '')} style={{ alignSelf: 'flex-start' }} />
                ) : null}

                {uniqueTabs.length ? (
                  <View style={styles.linkRow}>
                    {uniqueTabs.map((l) => (
                      <Pressable
                        key={`${l.href}-${l.target.tab}`}
                        onPress={() => nav.navigate(l.target.tab)}
                        accessibilityRole="button"
                        style={styles.linkChip}
                      >
                        <Text style={styles.linkText}>{l.target.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {m.proposal && m.proposalState ? (
                  <Card style={[styles.proposal, m.proposalState === 'done' && { borderColor: colors.ok }]}>
                    <View style={styles.between}>
                      <Text style={styles.proposalKicker}>Needs your confirmation</Text>
                      <Pill label="Simulated" tone="accent" />
                    </View>
                    <H2>{m.proposal.label}</H2>
                    <Muted>
                      {m.proposal.kitchenName} · pickup at {m.proposal.pickupPointName}
                    </Muted>
                    <View style={{ gap: 4, marginTop: 2 }}>
                      {m.proposal.items.map((it) => (
                        <View key={it.itemId} style={styles.between}>
                          <Text style={styles.itemLine} numberOfLines={2}>
                            {it.qty} × {it.name}
                          </Text>
                          <Text style={styles.itemPrice}>{inr(it.price * it.qty)}</Text>
                        </View>
                      ))}
                    </View>
                    <View style={styles.divider} />
                    <View style={styles.between}>
                      <Text style={styles.smallStrong}>Estimated items</Text>
                      <Text style={styles.smallStrong}>{inr(m.proposal.estimatedItemTotal)}</Text>
                    </View>
                    <Muted style={{ fontSize: 12 }}>
                      Delivery fee, packaging and GST are calculated by the server before payment. Nothing is ordered
                      until you confirm. This creates a simulated order only — no real money moves.
                    </Muted>

                    {m.proposalState === 'pending' ? (
                      <View style={{ gap: 8, marginTop: 4 }}>
                        <Btn label="Confirm & place simulated order" onPress={() => void confirmProposal(m)} />
                        <Btn label="Not now" kind="ghost" small onPress={() => declineProposal(m.id)} />
                      </View>
                    ) : null}

                    {m.proposalState === 'confirming' ? (
                      <View style={styles.pendingRow}>
                        <ActivityIndicator color={colors.accent} size="small" />
                        <Text style={styles.small}>Confirming payment and placing the simulated order…</Text>
                      </View>
                    ) : null}

                    {m.proposalState === 'declined' ? (
                      <Text style={styles.declinedText}>Declined. Nothing was paid or ordered.</Text>
                    ) : null}

                    {m.proposalState === 'error' ? (
                      <View style={{ gap: 8 }}>
                        <Text style={styles.errorText}>{m.proposalError ?? 'Something went wrong.'}</Text>
                        <Btn label="Dismiss" kind="ghost" small onPress={() => declineProposal(m.id)} style={{ alignSelf: 'flex-start' }} />
                      </View>
                    ) : null}

                    {m.proposalState === 'done' && m.placedOrder ? (
                      <View style={styles.doneBox}>
                        <Pill label="Simulated order placed" tone="ok" />
                        <Text style={styles.doneTitle}>
                          {m.placedOrder.id} · {inr(m.placedOrder.total)}
                        </Text>
                        <Muted style={{ fontSize: 12 }}>
                          Paid in the simulation and sent to {m.proposal.kitchenName}. Your single-use QR/OTP pass is
                          ready on the Pass tab — use the demo controls there to advance it to the CampusDrop wave.
                        </Muted>
                        <Btn
                          label="View CampusDrop pass"
                          small
                          kind="dark"
                          onPress={() => nav.navigate('Pass')}
                          style={{ alignSelf: 'flex-start' }}
                        />
                      </View>
                    ) : null}
                  </Card>
                ) : null}
              </View>
            );
          })}

          {pending ? (
            <View style={styles.typingRow}>
              <ActivityIndicator color={colors.accent} size="small" />
              <Text style={styles.small}>Tiffy is checking campus tools…</Text>
            </View>
          ) : null}

          <View style={styles.suggestionWrap}>
            {SUGGESTIONS.map((s) => (
              <Pressable
                key={s}
                onPress={() => void ask(s)}
                disabled={pending}
                accessibilityRole="button"
                style={[styles.suggestion, pending && { opacity: 0.5 }]}
              >
                <Text style={styles.suggestionText}>{s}</Text>
              </Pressable>
            ))}
          </View>

          <Muted style={{ textAlign: 'center', fontSize: 11.5, marginTop: 4 }}>
            Tiffy answers from simulated campus tools and the local agent (or the OpenAI Agents SDK bridge when the
            server has a key). Swiggy Food, Instamart and payments are simulated.
          </Muted>
        </ScrollView>
        <View style={styles.composerBar}>
          <View style={styles.composer}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask about mess, demand, food, Instamart…"
              placeholderTextColor={colors.inkFaint}
              style={styles.input}
              multiline
              maxLength={500}
              editable={!pending}
              returnKeyType="send"
              onSubmitEditing={() => void ask(input)}
              blurOnSubmit={false}
              accessibilityLabel="Message Tiffy"
            />
            <Pressable
              onPress={() => void ask(input)}
              disabled={pending || !input.trim()}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              accessibilityState={{ disabled: pending || !input.trim(), busy: pending }}
              style={[styles.sendBtn, (pending || !input.trim()) && { opacity: 0.45 }]}
            >
              {pending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.sendText}>Send</Text>}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  subtitle: { fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  chatContent: { padding: 16, gap: 10, paddingBottom: 16 },
  composerBar: {
    paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.surface,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10,
    fontSize: 14.5, color: colors.ink, backgroundColor: colors.surface, maxHeight: 110, minHeight: 44,
  },
  sendBtn: {
    height: 44, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  sendText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  userRow: { alignItems: 'flex-end' },
  userBubble: { backgroundColor: colors.rail, borderRadius: 16, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '88%' },
  userText: { color: colors.railInk, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  aiBubble: {
    backgroundColor: colors.surface, borderRadius: 16, borderTopLeftRadius: 4, borderWidth: 1, borderColor: colors.line,
    padding: 12, gap: 6,
  },
  aiName: { fontSize: 11, fontWeight: '800', color: colors.accentInk, textTransform: 'uppercase', letterSpacing: 0.6 },
  aiText: { fontSize: 14, lineHeight: 21, color: colors.ink },
  toolsBox: { backgroundColor: colors.paper, borderRadius: 10, padding: 8, gap: 2, marginTop: 2 },
  toolsTitle: { fontSize: 10.5, fontWeight: '800', color: colors.inkSoft, textTransform: 'uppercase', letterSpacing: 0.5 },
  toolLine: { fontSize: 11.5, color: colors.inkSoft, lineHeight: 16 },
  linkRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  linkChip: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.accentWash,
    borderWidth: 1, borderColor: colors.accent,
  },
  linkText: { fontSize: 12.5, fontWeight: '800', color: colors.accentInk },
  proposal: { gap: 8, borderColor: colors.accent },
  proposalKicker: { fontSize: 11.5, fontWeight: '800', color: colors.accentInk, textTransform: 'uppercase', letterSpacing: 0.6 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  itemLine: { flex: 1, fontSize: 13.5, color: colors.ink, lineHeight: 19 },
  itemPrice: { fontSize: 13.5, fontWeight: '700', color: colors.ink },
  divider: { height: 1, backgroundColor: colors.line },
  small: { fontSize: 12.5, color: colors.inkSoft, lineHeight: 18 },
  smallStrong: { fontSize: 13, fontWeight: '800', color: colors.ink },
  pendingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  declinedText: { fontSize: 12.5, color: colors.inkFaint, fontWeight: '600' },
  errorText: { fontSize: 12.5, color: colors.risk, fontWeight: '600', lineHeight: 18 },
  doneBox: { gap: 8, backgroundColor: colors.okWash, borderRadius: 12, padding: 10 },
  doneTitle: { fontSize: 15.5, fontWeight: '800', color: colors.ink },
  typingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  suggestionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  suggestion: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.line,
  },
  suggestionText: { fontSize: 12.5, fontWeight: '600', color: colors.ink },
});
