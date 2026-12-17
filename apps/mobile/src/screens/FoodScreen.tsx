import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Card, Chip, ErrorCard, H2, Loading, Muted, Pill, Screen } from '../components/ui';
import { FoodArt } from '../components/FoodArt';
import { newIdempotencyKey } from '../lib/api';
import { useTabNav } from '../lib/nav';
import { useSession } from '../lib/session';
import { colors, inr, radius } from '../lib/theme';
import type {
  CartChannel, CartView, CatalogEntry, OrderRecord, PaymentIntent, PickupPoint,
} from '../lib/types';

const CATEGORIES: Record<CartChannel, Array<{ id: string; label: string }>> = {
  food: [
    { id: 'all', label: 'All' },
    { id: 'main', label: 'Mains' },
    { id: 'combo', label: 'Combos' },
    { id: 'drink', label: 'Drinks' },
    { id: 'dessert', label: 'Desserts' },
  ],
  instamart: [
    { id: 'all', label: 'All' },
    { id: 'Munchies', label: 'Munchies' },
    { id: 'Drinks', label: 'Drinks' },
    { id: 'Essentials', label: 'Essentials' },
    { id: 'Sweet tooth', label: 'Sweet tooth' },
  ],
};

const METHODS = ['UPI', 'Campus wallet', 'Card'] as const;

function Stepper({
  qty, onChange, disabled, label,
}: {
  qty: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  label: string;
}) {
  if (qty <= 0) {
    return (
      <Btn
        label="Add"
        small
        onPress={() => onChange(1)}
        disabled={disabled}
        style={{ minWidth: 78 }}
      />
    );
  }
  return (
    <View style={styles.stepper} accessibilityLabel={`${label} quantity ${qty}`}>
      <Pressable
        onPress={() => onChange(qty - 1)}
        disabled={disabled}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Remove one ${label}`}
        style={styles.stepBtn}
      >
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <Text style={styles.stepQty}>{qty}</Text>
      <Pressable
        onPress={() => onChange(qty + 1)}
        disabled={disabled || qty >= 10}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Add one ${label}`}
        style={styles.stepBtn}
      >
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

function BillRows({ cart }: { cart: CartView }) {
  const b = cart.bill;
  const rows: Array<[string, string]> = [
    ['Item total', inr(b.itemTotal)],
    ['Delivery fee', inr(b.deliveryFee)],
    ['Packaging fee', inr(b.packagingFee)],
    ['GST (5%)', inr(b.gst)],
  ];
  return (
    <View style={{ gap: 6 }}>
      {rows.map(([k, v]) => (
        <View key={k} style={styles.between}>
          <Text style={styles.small}>{k}</Text>
          <Text style={styles.smallStrong}>{v}</Text>
        </View>
      ))}
      <View style={styles.divider} />
      <View style={styles.between}>
        <Text style={styles.totalLabel}>To pay</Text>
        <Text style={styles.totalValue}>{inr(b.total)}</Text>
      </View>
    </View>
  );
}

type CheckoutStep = 'cart' | 'confirm' | 'done';

export function FoodScreen() {
  const { api, profile, saveLatestOrder } = useSession();
  const nav = useTabNav();

  const [channel, setChannel] = useState<CartChannel>('food');
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [cart, setCart] = useState<CartView | null>(null);
  const [points, setPoints] = useState<PickupPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  // Checkout sheet state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [step, setStep] = useState<CheckoutStep>('cart');
  const [stepBusy, setStepBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [method, setMethod] = useState<string>('UPI');
  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const [placedOrder, setPlacedOrder] = useState<OrderRecord | null>(null);
  const [pointId, setPointId] = useState('');
  const intentKeyRef = useRef<string | null>(null);
  const orderKeyRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    if (!profile) return;
    try {
      const [cat, current, pts] = await Promise.all([
        api.browse(channel),
        api.getCart(channel),
        api.pickupPoints(),
      ]);
      setCatalog(cat.items);
      setCart(current);
      setPoints(pts);
      setPointId((prev) => {
        if (prev && pts.some((p) => p.id === prev && p.open)) return prev;
        const atGate = pts.find((p) => p.open && p.gate === profile.gate);
        return (atGate ?? pts.find((p) => p.open))?.id ?? prev;
      });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load menus right now.');
    }
  }, [api, channel, profile]);

  const resetCheckout = useCallback(() => {
    intentKeyRef.current = null;
    orderKeyRef.current = null;
    setIntent(null);
    setPlacedOrder(null);
    setCheckoutError('');
    setStep('cart');
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setCatalog([]);
    setCart(null);
    setActionError('');
    setCategory('all');
    setQuery('');
    setCheckoutOpen(false);
    resetCheckout();
    void load().finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [load, resetCheckout]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const switchChannel = (next: CartChannel) => {
    if (next !== channel) setChannel(next);
  };

  const mutateQty = useCallback(
    async (itemId: string, qty: number) => {
      setBusyItem(itemId);
      setActionError('');
      try {
        const next = await api.setCartItem(channel, itemId, qty);
        setCart(next);
        // Any cart change invalidates a pending payment intent (amount re-check).
        intentKeyRef.current = null;
        orderKeyRef.current = null;
        setIntent(null);
        setStep('cart');
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Could not update the cart.');
      } finally {
        setBusyItem(null);
      }
    },
    [api, channel],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((item) => {
      const catOk = category === 'all' || item.category.toLowerCase() === category.toLowerCase();
      const qOk = !q || `${item.name} ${item.category} ${item.kitchenName}`.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [catalog, category, query]);

  const groups = useMemo(() => {
    const out: Array<{ kitchen: string; items: CatalogEntry[] }> = [];
    for (const item of visible) {
      const last = out[out.length - 1];
      if (last && last.kitchen === item.kitchenName) last.items.push(item);
      else out.push({ kitchen: item.kitchenName, items: [item] });
    }
    return out;
  }, [visible]);

  const qtyOf = useCallback(
    (itemId: string) => cart?.lines.find((l) => l.itemId === itemId)?.qty ?? 0,
    [cart],
  );

  const cartCount = cart ? cart.lines.reduce((s, l) => s + l.qty, 0) : 0;
  const openPoints = points.filter((p) => p.open);
  const selectedPoint = points.find((p) => p.id === pointId) ?? null;

  const openCheckout = () => {
    resetCheckout();
    setMethod('UPI');
    setCheckoutOpen(true);
  };

  const closeCheckout = () => {
    setCheckoutOpen(false);
    if (step === 'done') {
      void load();
    }
  };

  const startPayment = async () => {
    if (!cart || !cart.lines.length) return;
    if (!pointId || !points.some((p) => p.id === pointId && p.open)) {
      setCheckoutError('Choose an open CampusDrop pickup point first.');
      return;
    }
    setStepBusy(true);
    setCheckoutError('');
    try {
      if (!intentKeyRef.current) intentKeyRef.current = newIdempotencyKey('pay');
      const created = await api.createPaymentIntent(channel, method, intentKeyRef.current);
      setIntent(created);
      setStep('confirm');
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Could not start the simulated payment.');
    } finally {
      setStepBusy(false);
    }
  };

  const confirmAndPlace = async () => {
    if (!intent || !cart || !profile) return;
    setStepBusy(true);
    setCheckoutError('');
    try {
      const paid = await api.confirmPayment(channel, intent.intentId, intentKeyRef.current ?? newIdempotencyKey('pay'));
      intentKeyRef.current = null;
      if (!orderKeyRef.current) orderKeyRef.current = newIdempotencyKey('order');
      const order = await api.placeOrder(channel, {
        intentId: paid.intentId,
        pickupPointId: pointId,
        idempotencyKey: orderKeyRef.current,
        studentName: profile.name,
        hostelId: profile.hostelId,
      });
      setPlacedOrder(order);
      await saveLatestOrder(order);
      const cleared = await api.getCart(channel).catch(() => null);
      if (cleared) setCart(cleared);
      setStep('done');
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'The simulated order could not be placed.');
    } finally {
      setStepBusy(false);
    }
  };

  const backToCart = () => {
    intentKeyRef.current = null;
    orderKeyRef.current = null;
    setIntent(null);
    setCheckoutError('');
    setStep('cart');
  };

  if (!profile) return null;
  const channelLabel = channel === 'food' ? 'Swiggy Food' : 'Instamart';

  return (
    <>
      <Screen
        title={channel === 'food' ? 'Order food' : 'Instamart'}
        subtitle={
          channel === 'food'
            ? 'Campus kitchens · simulated Swiggy Food · CampusDrop pickup'
            : 'Snacks & essentials · simulated Instamart · separate cart'
        }
        refreshing={refreshing}
        onRefresh={onRefresh}
        footer={
          cart && cart.lines.length ? (
            <Pressable
              onPress={openCheckout}
              accessibilityRole="button"
              accessibilityLabel={`View cart, ${cartCount} items, ${inr(cart.bill.total)}`}
              style={styles.cartBar}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.cartBarSub}>
                  {cartCount} item{cartCount === 1 ? '' : 's'} · {channelLabel} (simulated)
                </Text>
                <Text style={styles.cartBarTotal}>{inr(cart.bill.total)}</Text>
              </View>
              <Text style={styles.cartBarCta}>View cart</Text>
            </Pressable>
          ) : undefined
        }
      >
        <View style={styles.segment}>
          <Chip label="Food" active={channel === 'food'} onPress={() => switchChannel('food')} />
          <Chip label="Instamart" active={channel === 'instamart'} onPress={() => switchChannel('instamart')} />
        </View>
        <Muted style={{ fontSize: 12 }}>
          {channel === 'food'
            ? 'One kitchen per order. Food and Instamart use separate carts, sessions and payments.'
            : 'Separate Instamart session and cart from Food. Delivered to a CampusDrop pickup point.'}
        </Muted>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={channel === 'food' ? 'Search dishes, combos or kitchens' : 'Search snacks, drinks or essentials'}
          placeholderTextColor={colors.inkFaint}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={styles.search}
          accessibilityLabel="Search the catalogue"
        />

        <View style={styles.chipsRow}>
          {CATEGORIES[channel].map((c) => (
            <Chip key={c.id} label={c.label} active={category === c.id} onPress={() => setCategory(c.id)} />
          ))}
        </View>

        {loading && !catalog.length ? <Loading label="Opening the campus kitchens…" /> : null}
        {error ? (
          <ErrorCard
            message={error}
            onRetry={() => {
              setLoading(true);
              void load().finally(() => setLoading(false));
            }}
          />
        ) : null}
        {actionError ? <ErrorCard message={actionError} /> : null}

        {!loading && !error && !visible.length ? (
          <Card style={{ gap: 4 }}>
            <H2>Nothing matches that search</H2>
            <Muted>Try another dish, kitchen or category — or clear the search box.</Muted>
          </Card>
        ) : null}

        {groups.map((group) => (
          <View key={group.kitchen} style={{ gap: 8 }}>
            <Text style={styles.groupTitle}>{group.kitchen}</Text>
            {group.items.map((item) => {
              const qty = qtyOf(item.id);
              const busy = busyItem === item.id;
              const inCartOtherKitchen =
                channel === 'food' &&
                qty === 0 &&
                Boolean(cart?.lines.length) &&
                !cart?.lines.some((l) => l.itemId === item.id) &&
                cart?.lines.some((l) => {
                  const e = catalog.find((c) => c.id === l.itemId);
                  return e ? e.kitchenId !== item.kitchenId : false;
                });
              const unavailable = !item.available;
              return (
                <Card key={item.id} style={[styles.itemCard, unavailable && { opacity: 0.62 }]}>
                  <FoodArt name={item.name} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={styles.rowTop}>
                      {item.veg !== undefined ? (
                        <View style={[styles.vegDot, { borderColor: item.veg ? colors.ok : colors.risk }]}>
                          <View style={[styles.vegInner, { backgroundColor: item.veg ? colors.ok : colors.risk }]} />
                        </View>
                      ) : null}
                      <Text style={styles.itemName} numberOfLines={2}>{item.name}</Text>
                    </View>
                    <Text style={styles.itemMeta}>
                      {inr(item.price)}
                      {item.unit ? ` · ${item.unit}` : ''}
                      {channel === 'food' ? ` · ${item.kitchenName}` : ''}
                    </Text>
                    {unavailable ? (
                      <Pill label="Sold out" tone="risk" />
                    ) : inCartOtherKitchen ? (
                      <Text style={styles.hint}>Other kitchen in cart — clear it to add this</Text>
                    ) : item.tags?.length ? (
                      <Text style={styles.hint}>{item.tags.join(' · ')}</Text>
                    ) : null}
                  </View>
                  <Stepper
                    qty={qty}
                    label={item.name}
                    disabled={unavailable || busy}
                    onChange={(next) => void mutateQty(item.id, next)}
                  />
                </Card>
              );
            })}
          </View>
        ))}

        <Muted style={{ textAlign: 'center', fontSize: 11.5 }}>
          {channelLabel}, payments and campus data are simulated. Not affiliated with or endorsed by Swiggy. No real
          money moves and no real Swiggy order is placed.
        </Muted>
      </Screen>

      <Modal visible={checkoutOpen} animationType="slide" onRequestClose={closeCheckout}>
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <View style={styles.modalHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalKicker}>{channelLabel} · simulated</Text>
              <Text style={styles.modalTitle}>
                {step === 'done' ? 'Order placed' : step === 'confirm' ? 'Confirm simulated payment' : 'Your cart'}
              </Text>
            </View>
            <Pressable onPress={closeCheckout} accessibilityRole="button" hitSlop={10} style={styles.closeBtn}>
              <Text style={styles.closeText}>{step === 'done' ? 'Done' : 'Close'}</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            {cart && cart.lines.length && step !== 'done' ? (
              <>
                <Card style={{ gap: 12 }}>
                  {cart.lines.map((line) => (
                    <View key={line.itemId} style={styles.lineRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.lineName}>{line.name}</Text>
                        <Text style={styles.small}>
                          {inr(line.price)} × {line.qty} = {inr(line.lineTotal)}
                        </Text>
                      </View>
                      <Stepper
                        qty={line.qty}
                        label={line.name}
                        disabled={busyItem === line.itemId || step === 'confirm'}
                        onChange={(next) => void mutateQty(line.itemId, next)}
                      />
                    </View>
                  ))}
                </Card>

                <Card>
                  <BillRows cart={cart} />
                </Card>

                <Card style={{ gap: 8 }}>
                  <Text style={styles.sectionLabel}>CampusDrop pickup point</Text>
                  {points.map((p) => {
                    const active = p.id === pointId;
                    return (
                      <Pressable
                        key={p.id}
                        onPress={() => {
                          if (p.open) setPointId(p.id);
                        }}
                        disabled={!p.open || step === 'confirm'}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active, disabled: !p.open }}
                        style={[
                          styles.pointRow,
                          active && styles.pointRowActive,
                          !p.open && { opacity: 0.55 },
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pointName}>{p.name}</Text>
                          <Text style={styles.small}>{p.landmark} · {p.instructions}</Text>
                        </View>
                        {!p.open ? <Pill label="Closed" tone="risk" /> : active ? <Pill label="Selected" tone="ok" /> : null}
                      </Pressable>
                    );
                  })}
                  {!openPoints.length ? (
                    <Text style={styles.errorText}>All pickup points are closed right now. Try again later.</Text>
                  ) : null}
                </Card>
              </>
            ) : null}

            {step === 'cart' ? (
              <Card style={{ gap: 8 }}>
                <Text style={styles.sectionLabel}>Payment method (simulated)</Text>
                <View style={styles.chipsRow}>
                  {METHODS.map((m) => (
                    <Chip key={m} label={m} active={method === m} onPress={() => setMethod(m)} />
                  ))}
                </View>
                <Muted>
                  Next you will see the server-calculated total and an explicit confirmation step. No real money moves
                  and no real Swiggy order is created.
                </Muted>
              </Card>
            ) : null}

            {step === 'confirm' && intent && cart ? (
              <>
                <Card style={{ gap: 8, borderColor: colors.accent, backgroundColor: colors.accentWash }}>
                  <Text style={styles.confirmTitle}>You are about to pay {inr(intent.amount)}</Text>
                  <Text style={styles.confirmBody}>
                    Method: {intent.method} (simulated) · Intent {intent.intentId}
                  </Text>
                  <Text style={styles.confirmBody}>
                    Pickup: {selectedPoint ? `${selectedPoint.name} — ${selectedPoint.landmark}` : 'CampusDrop point'}
                  </Text>
                  <Text style={styles.confirmBody}>
                    This is a demo payment. No real money moves. Confirming places a <Text style={{ fontWeight: '800' }}>simulated</Text>{' '}
                    {channelLabel} order for CampusDrop pickup.
                  </Text>
                </Card>
                <Card>
                  <BillRows cart={cart} />
                </Card>
              </>
            ) : null}

            {step === 'done' && placedOrder ? (
              <>
                <Card style={{ gap: 8, borderColor: colors.ok, backgroundColor: colors.okWash }}>
                  <Pill label="Simulated order placed" tone="ok" />
                  <H2>Order {placedOrder.id}</H2>
                  <Text style={styles.confirmBody}>
                    {inr(placedOrder.total)} paid in the simulation · {placedOrder.paymentTxnId}
                  </Text>
                  <Text style={styles.confirmBody}>
                    Pickup: {selectedPoint ? `${selectedPoint.name} — ${selectedPoint.landmark}` : placedOrder.pickupPointId}
                  </Text>
                </Card>
                <Card style={{ gap: 8 }}>
                  <Text style={styles.sectionLabel}>Your CampusDrop pass</Text>
                  <Muted>
                    Your single-use QR and OTP are on the Pass tab. Show them at the CampusDrop desk — once verified, the
                    pass cannot be reused. Use the demo controls there to mark the order ready and dispatch it in a wave.
                  </Muted>
                </Card>
                <Btn label="View CampusDrop pass" onPress={() => { closeCheckout(); nav.navigate('Pass'); }} />
              </>
            ) : null}

            {checkoutError ? <ErrorCard message={checkoutError} /> : null}
            {step === 'done' ? (
              <Btn label="Back to menu" kind="ghost" onPress={closeCheckout} />
            ) : null}
          </ScrollView>

          {step === 'cart' && cart && cart.lines.length ? (
            <View style={styles.modalFooter}>
              <Btn
                label={`Pay ${inr(cart.bill.total)} (simulated)`}
                onPress={() => void startPayment()}
                loading={stepBusy}
                disabled={!openPoints.length}
              />
            </View>
          ) : null}
          {step === 'confirm' && intent ? (
            <View style={[styles.modalFooter, { gap: 8 }]}>
              <Btn
                label={`Confirm payment ${inr(intent.amount)} (simulated)`}
                onPress={() => void confirmAndPlace()}
                loading={stepBusy}
              />
              <Btn label="Back to cart" kind="ghost" disabled={stepBusy} onPress={backToCart} />
            </View>
          ) : null}
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', gap: 8 },
  search: {
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10,
    fontSize: 14.5, color: colors.ink, backgroundColor: colors.surface,
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  groupTitle: { fontSize: 13, fontWeight: '800', color: colors.ink, textTransform: 'uppercase', letterSpacing: 0.7, marginTop: 4 },
  itemCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  vegDot: { width: 13, height: 13, borderRadius: 3, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  vegInner: { width: 6, height: 6, borderRadius: 3 },
  itemName: { flex: 1, fontSize: 14.5, fontWeight: '700', color: colors.ink, lineHeight: 19 },
  itemMeta: { fontSize: 12.5, fontWeight: '700', color: colors.accentInk },
  hint: { fontSize: 11.5, color: colors.inkSoft, marginTop: 2 },
  stepper: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.accent,
  },
  stepBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { fontSize: 19, fontWeight: '800', color: colors.accentInk, lineHeight: 22 },
  stepQty: { minWidth: 20, textAlign: 'center', fontSize: 14.5, fontWeight: '800', color: colors.ink },
  cartBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.rail,
    borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 12,
  },
  cartBarSub: { color: colors.railSoft, fontSize: 11.5, fontWeight: '600' },
  cartBarTotal: { color: colors.railInk, fontSize: 18, fontWeight: '800' },
  cartBarCta: { color: colors.accent, fontSize: 14.5, fontWeight: '800' },

  modalSafe: { flex: 1, backgroundColor: colors.paper },
  modalHead: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  modalKicker: { fontSize: 11, fontWeight: '800', color: colors.accentInk, textTransform: 'uppercase', letterSpacing: 0.6 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  closeBtn: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface2,
  },
  closeText: { fontSize: 13.5, fontWeight: '700', color: colors.ink },
  modalContent: { padding: 16, gap: 12, paddingBottom: 28 },
  modalFooter: {
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.surface,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lineName: { fontSize: 14.5, fontWeight: '700', color: colors.ink },
  sectionLabel: { fontSize: 11.5, fontWeight: '800', color: colors.accentInk, textTransform: 'uppercase', letterSpacing: 0.6 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  small: { fontSize: 12.5, color: colors.inkSoft, lineHeight: 18 },
  smallStrong: { fontSize: 13, fontWeight: '700', color: colors.ink },
  divider: { height: 1, backgroundColor: colors.line },
  totalLabel: { fontSize: 15, fontWeight: '800', color: colors.ink },
  totalValue: { fontSize: 17, fontWeight: '800', color: colors.ink },
  pointRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12,
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface,
  },
  pointRowActive: { borderColor: colors.accent, backgroundColor: colors.accentWash },
  pointName: { fontSize: 14, fontWeight: '700', color: colors.ink },
  confirmTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  confirmBody: { fontSize: 13, color: colors.ink, lineHeight: 19 },
  errorText: { fontSize: 12.5, color: colors.risk, fontWeight: '600' },
});
