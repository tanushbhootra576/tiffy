import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import QRCode from 'react-native-qrcode-svg';
import { Btn, Card, ErrorCard, H2, Loading, Muted, Pill, Screen } from '../components/ui';
import { notifyLocal } from '../lib/notify';
import { useTabNav } from '../lib/nav';
import { useSession } from '../lib/session';
import { colors, inr, radius } from '../lib/theme';
import type { CartChannel, OrderRecord, PickupPoint } from '../lib/types';

const STEPS: Array<{ id: OrderRecord['status']; label: string }> = [
  { id: 'confirmed', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'in_wave', label: 'In wave' },
  { id: 'completed', label: 'Collected' },
];

const CHANNEL_LABEL: Record<OrderRecord['channel'], string> = {
  window: 'Meal window',
  swiggy_food: 'Swiggy Food (simulated)',
  instamart: 'Instamart (simulated)',
};

function apiChannelOf(order: OrderRecord): CartChannel {
  return order.channel === 'instamart' ? 'instamart' : 'food';
}

function statusLabel(status: OrderRecord['status']): string {
  switch (status) {
    case 'confirmed': return 'Preparing';
    case 'ready': return 'Ready';
    case 'in_wave': return 'In CampusDrop wave';
    case 'completed': return 'Collected';
    case 'cancelled': return 'Cancelled';
  }
}

function statusTone(status: OrderRecord['status']): 'neutral' | 'accent' | 'ok' | 'risk' {
  switch (status) {
    case 'confirmed': return 'neutral';
    case 'ready': return 'accent';
    case 'in_wave': return 'accent';
    case 'completed': return 'ok';
    case 'cancelled': return 'risk';
  }
}

function timeOf(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function StatusTracker({ status }: { status: OrderRecord['status'] }) {
  if (status === 'cancelled') {
    return (
      <View style={styles.cancelledBox}>
        <Text style={styles.cancelledText}>This order was cancelled. Nothing is pending at the pickup desk.</Text>
      </View>
    );
  }
  const activeIndex = STEPS.findIndex((s) => s.id === status);
  return (
    <View style={styles.tracker}>
      {STEPS.map((s, i) => {
        const done = i <= activeIndex;
        return (
          <View key={s.id} style={styles.trackerItem}>
            <View style={styles.trackerTop}>
              {i > 0 ? <View style={[styles.trackerLine, done && { backgroundColor: colors.ok }]} /> : <View style={styles.trackerLineSpacer} />}
              <View style={[styles.trackerDot, done && { backgroundColor: colors.ok, borderColor: colors.ok }, i === activeIndex && { backgroundColor: colors.accent, borderColor: colors.accent }]} />
              {i < STEPS.length - 1 ? <View style={[styles.trackerLine, i < activeIndex && { backgroundColor: colors.ok }]} /> : <View style={styles.trackerLineSpacer} />}
            </View>
            <Text style={[styles.trackerLabel, done && { color: colors.ink, fontWeight: '700' }]}>{s.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

type ActionKind = 'ready' | 'dispatch' | 'verify';

export function PassScreen() {
  const { api, latestOrder, saveLatestOrder } = useSession();
  const nav = useTabNav();

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [points, setPoints] = useState<PickupPoint[]>([]);
  const [selected, setSelected] = useState<OrderRecord | null>(latestOrder);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionBusy, setActionBusy] = useState<ActionKind | null>(null);

  const selectedRef = useRef<OrderRecord | null>(selected);
  const latestRef = useRef<OrderRecord | null>(latestOrder);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);
  useEffect(() => {
    latestRef.current = latestOrder;
  }, [latestOrder]);

  const load = useCallback(async () => {
    try {
      const [food, insta, pts] = await Promise.all([
        api.listOrders('food'),
        api.listOrders('instamart'),
        api.pickupPoints(),
      ]);
      const all = [...food, ...insta].sort((a, b) => b.placedAt - a.placedAt);
      setOrders(all);
      setPoints(pts);

      const currentId = selectedRef.current?.id;
      const latestId = latestRef.current?.id;
      const wantedId = all.find((o) => o.id === currentId)?.id ?? all.find((o) => o.id === latestId)?.id ?? all[0]?.id;
      if (!wantedId) {
        selectedRef.current = null;
        setSelected(null);
        setError('');
        return;
      }
      const summary = all.find((o) => o.id === wantedId);
      if (!summary) return;
      // The list endpoint masks OTPs; the single-order endpoint returns the full single-use pass.
      const full = await api.getOrder(apiChannelOf(summary), wantedId);
      selectedRef.current = full;
      setSelected(full);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your passes.');
    }
  }, [api]);

  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void loadRef.current().finally(() => setLoading(false));
    }, []),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setActionError('');
    await load();
    setRefreshing(false);
  }, [load]);

  const refreshOrder = useCallback(async () => {
    const cur = selectedRef.current;
    if (!cur) return;
    const fresh = await api.getOrder(apiChannelOf(cur), cur.id).catch(() => null);
    if (fresh) {
      selectedRef.current = fresh;
      setSelected(fresh);
    }
    void loadRef.current().catch(() => undefined);
  }, [api]);

  const selectOrder = async (summary: OrderRecord) => {
    if (summary.id === selected?.id && selectingId === null) return;
    setSelectingId(summary.id);
    setActionError('');
    try {
      const full = await api.getOrder(apiChannelOf(summary), summary.id);
      selectedRef.current = full;
      setSelected(full);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not open that pass.');
    } finally {
      setSelectingId(null);
    }
  };

  const pointOf = (order: OrderRecord) => points.find((p) => p.id === order.pickupPointId) ?? null;
  const pointLabel = (order: OrderRecord) => {
    const p = pointOf(order);
    return p ? `${p.name} — ${p.landmark}` : 'CampusDrop pickup desk';
  };

  const runAction = async (kind: ActionKind) => {
    const order = selectedRef.current;
    if (!order || actionBusy) return;
    setActionBusy(kind);
    setActionError('');
    try {
      if (kind === 'ready') {
        const res = await api.markReady(apiChannelOf(order), order.id);
        selectedRef.current = res.order;
        setSelected(res.order);
        void notifyLocal(`Order ${res.order.id} is ready`, `Pick it up at ${pointLabel(res.order)} once the wave is dispatched.`);
      } else if (kind === 'dispatch') {
        const res = await api.dispatchWave(apiChannelOf(order), order.id);
        selectedRef.current = res.order;
        setSelected(res.order);
        void notifyLocal('CampusDrop wave dispatched', `${res.order.id} is on its way to ${pointLabel(res.order)}. Show your pass at the desk.`);
      } else {
        const qr = order.pickupToken?.qr;
        const otp = order.pickupToken?.otp;
        if (!qr || !otp) throw new Error('This pass has no usable token.');
        const verify = await api.verifyPickup(order.id, { qr, otp });
        const fresh = await api.getOrder(apiChannelOf(order), order.id);
        selectedRef.current = fresh;
        setSelected(fresh);
        void saveLatestOrder(fresh);
        void notifyLocal('Picked up', `${verify.orderId} collected at ${pointLabel(fresh)}. The pass is now spent.`);
      }
      void loadRef.current().catch(() => undefined);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'That action did not go through.');
      // Re-sync with the server (for example when a used pass is rejected as TOKEN_USED).
      void refreshOrder();
    } finally {
      setActionBusy(null);
    }
  };

  if (loading && !selected) {
    return (
      <Screen title="CampusDrop pass" subtitle="Single-use QR + OTP for pickup" refreshing={refreshing} onRefresh={onRefresh}>
        <Loading label="Loading your passes…" />
      </Screen>
    );
  }

  if (error && !selected) {
    return (
      <Screen title="CampusDrop pass" subtitle="Single-use QR + OTP for pickup" refreshing={refreshing} onRefresh={onRefresh}>
        <ErrorCard
          message={error}
          onRetry={() => {
            setLoading(true);
            void load().finally(() => setLoading(false));
          }}
        />
      </Screen>
    );
  }

  if (!selected) {
    return (
      <Screen title="CampusDrop pass" subtitle="Single-use QR + OTP for pickup" refreshing={refreshing} onRefresh={onRefresh}>
        <Card style={{ gap: 8 }}>
          <Pill label="No passes yet" tone="neutral" />
          <H2>Your pickup pass will appear here</H2>
          <Muted>
            Place a simulated Swiggy Food order, an Instamart order or a meal-window order. You get a single-use QR and
            a 6-digit OTP for a CampusDrop pickup point. Once verified at the desk, the pass is spent and cannot be
            reused.
          </Muted>
          <Btn label="Browse food & Instamart" onPress={() => nav.navigate('Order')} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
        </Card>
      </Screen>
    );
  }

  const point = pointOf(selected);
  const spentToken = Boolean(selected.pickupToken?.usedAt) || selected.status === 'completed';
  const tokenUsable = !spentToken && selected.status !== 'cancelled' && Boolean(selected.pickupToken?.qr) && Boolean(selected.pickupToken?.otp) && /^\d{6}$/.test(selected.pickupToken?.otp ?? '');

  return (
    <Screen
      title="CampusDrop pass"
      subtitle="Single-use QR + OTP · show it at the pickup desk"
      refreshing={refreshing}
      onRefresh={onRefresh}
      right={<Pill label="Simulated" tone="accent" />}
    >
      {error ? <ErrorCard message={error} onRetry={() => { setLoading(true); void load().finally(() => setLoading(false)); }} /> : null}

      {orders.length > 1 ? (
        <View style={{ gap: 6 }}>
          <Text style={styles.sectionLabel}>Your orders ({orders.length})</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
            {orders.map((o) => {
              const active = o.id === selected.id;
              return (
                <Pressable
                  key={o.id}
                  onPress={() => void selectOrder(o)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active, busy: selectingId === o.id }}
                  style={[styles.orderChip, active && styles.orderChipActive]}
                >
                  <Text style={[styles.orderChipId, active && { color: colors.accentInk }]}>{o.id}</Text>
                  <Text style={styles.orderChipMeta}>
                    {inr(o.total)} · {statusLabel(o.status)}
                  </Text>
                  {selectingId === o.id ? <ActivityIndicator size="small" color={colors.accent} style={{ marginTop: 2 }} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      <Card style={{ gap: 10 }}>
        <View style={styles.between}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>{CHANNEL_LABEL[selected.channel]} · placed {timeOf(selected.placedAt)}</Text>
            <H2>Order {selected.id}</H2>
          </View>
          <Pill label={statusLabel(selected.status)} tone={statusTone(selected.status)} />
        </View>

        <StatusTracker status={selected.status} />

        {selected.status === 'confirmed' ? (
          <Muted>The kitchen is preparing your order. It becomes collectable once it is marked ready and the CampusDrop wave is dispatched.</Muted>
        ) : selected.status === 'ready' ? (
          <Muted>Packed and waiting. It can be verified at the desk only after the CampusDrop wave is dispatched.</Muted>
        ) : selected.status === 'in_wave' ? (
          <Muted>Out for handoff. Show the QR or read out the OTP at the desk — the first valid check completes the order.</Muted>
        ) : selected.status === 'completed' ? (
          <Muted>Collected and verified. This pass is spent and can never be reused.</Muted>
        ) : null}

        <View style={styles.divider} />
        <View style={styles.between}>
          <Text style={styles.smallStrong}>Pickup point</Text>
          <Text style={styles.smallRight}>{point ? point.name : 'CampusDrop pickup desk'}</Text>
        </View>
        <Muted>
          {point ? `${point.landmark} · ${point.gate}. ${point.instructions}` : 'Open Pass & pickup points in the web app for desk details.'}
        </Muted>
        <View style={styles.between}>
          <Text style={styles.smallStrong}>Total paid (simulated)</Text>
          <Text style={styles.smallStrong}>{inr(selected.total)}</Text>
        </View>
        <Muted style={{ fontSize: 12 }}>
          {selected.items.map((i) => `${i.qty} × ${i.name}`).join(' · ')} · Txn {selected.paymentTxnId || 'simulated'}
        </Muted>
      </Card>

      {spentToken ? (
        <Card style={{ gap: 8, borderColor: colors.ok, backgroundColor: colors.okWash }}>
          <Pill label="Picked up" tone="ok" />
          <H2>Pass spent</H2>
          <Muted>
            Collected{selected.pickupToken?.usedAt ? ` at ${timeOf(selected.pickupToken.usedAt)}` : ''} at{' '}
            {point ? point.name : 'the CampusDrop desk'}. The QR and OTP for {selected.id} no longer work — every later
            scan or code entry is rejected by the server as TOKEN_USED.
          </Muted>
        </Card>
      ) : tokenUsable ? (
        <Card style={{ gap: 12, alignItems: 'center' }}>
          <Text style={styles.sectionLabel}>Single-use pickup pass</Text>
          <View style={styles.qrWrap} accessibilityLabel={`QR pass for order ${selected.id}`}>
            <QRCode value={selected.pickupToken.qr} size={188} color={colors.ink} backgroundColor="#FFFFFF" />
          </View>
          <Text style={styles.qrHint}>Scan at the CampusDrop desk, or read out the OTP</Text>
          <View style={styles.otpRow} accessibilityLabel={`OTP ${selected.pickupToken.otp}`}>
            {selected.pickupToken.otp.split('').map((d, i) => (
              <View key={`${d}-${i}`} style={styles.otpBox}>
                <Text style={styles.otpDigit}>{d}</Text>
              </View>
            ))}
          </View>
          <Muted style={{ textAlign: 'center', fontSize: 12 }}>
            Works once. After the first valid scan or OTP entry the pass is spent. {selected.status !== 'in_wave' ? 'Desk verification is only accepted once the order is in a CampusDrop wave.' : 'This order is in a CampusDrop wave and ready for handoff.'}
          </Muted>
        </Card>
      ) : (
        <Card style={{ gap: 6 }}>
          <Pill label="Pass not available" tone="risk" />
          <Muted>This pass cannot be shown right now. Check the order status or contact the CampusDrop desk.</Muted>
        </Card>
      )}

      {actionError ? <ErrorCard message={actionError} /> : null}

      {selected.status !== 'completed' && selected.status !== 'cancelled' ? (
        <Card style={{ gap: 8, backgroundColor: colors.paper }}>
          <Text style={styles.sectionLabel}>Demo controls · simulated</Text>
          <Muted style={{ fontSize: 12 }}>
            In the real flow the kitchen marks your order ready and campus ops dispatches the CampusDrop wave. Use these
            buttons to move the simulation forward, then simulate the desk check with your pass.
          </Muted>
          {selected.status === 'confirmed' ? (
            <Btn label="Mark order ready (kitchen)" kind="dark" onPress={() => void runAction('ready')} loading={actionBusy === 'ready'} disabled={actionBusy !== null} />
          ) : null}
          {selected.status === 'ready' ? (
            <Btn label="Dispatch CampusDrop wave (ops)" kind="dark" onPress={() => void runAction('dispatch')} loading={actionBusy === 'dispatch'} disabled={actionBusy !== null} />
          ) : null}
          {selected.status === 'in_wave' ? (
            <Btn label="Simulate desk verification with this pass" onPress={() => void runAction('verify')} loading={actionBusy === 'verify'} disabled={actionBusy !== null} />
          ) : null}
        </Card>
      ) : null}

      <Muted style={{ textAlign: 'center', fontSize: 11.5 }}>
        CampusDrop passes, orders, payments and notifications are simulated in this demo. Not affiliated with or
        endorsed by Swiggy.
      </Muted>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionLabel: { fontSize: 11.5, fontWeight: '800', color: colors.accentInk, textTransform: 'uppercase', letterSpacing: 0.6 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  divider: { height: 1, backgroundColor: colors.line },
  kicker: { fontSize: 11, fontWeight: '800', color: colors.accentInk, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 },
  smallStrong: { fontSize: 13, fontWeight: '700', color: colors.ink },
  smallRight: { fontSize: 13, color: colors.ink, fontWeight: '600', flexShrink: 1, textAlign: 'right' },

  orderChip: {
    minWidth: 128, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.line, gap: 2,
  },
  orderChipActive: { borderColor: colors.accent, backgroundColor: colors.accentWash },
  orderChipId: { fontSize: 14, fontWeight: '800', color: colors.ink },
  orderChipMeta: { fontSize: 11.5, color: colors.inkSoft },

  tracker: { flexDirection: 'row', marginTop: 2 },
  trackerItem: { flex: 1, alignItems: 'center', gap: 4 },
  trackerTop: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  trackerLine: { flex: 1, height: 3, backgroundColor: colors.line },
  trackerLineSpacer: { flex: 1, height: 3, backgroundColor: 'transparent' },
  trackerDot: {
    width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: colors.lineStrong, backgroundColor: colors.surface,
  },
  trackerLabel: { fontSize: 11, color: colors.inkSoft, fontWeight: '600' },
  cancelledBox: { backgroundColor: colors.riskWash, borderRadius: 10, padding: 10 },
  cancelledText: { fontSize: 12.5, color: colors.risk, fontWeight: '600', lineHeight: 18 },

  qrWrap: {
    padding: 12, borderRadius: radius.md, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.line,
  },
  qrHint: { fontSize: 12.5, color: colors.inkSoft, fontWeight: '600' },
  otpRow: { flexDirection: 'row', gap: 6 },
  otpBox: {
    width: 36, height: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.paper,
    alignItems: 'center', justifyContent: 'center',
  },
  otpDigit: { fontSize: 22, fontWeight: '800', color: colors.ink },
});
