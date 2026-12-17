import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Bar, Card, Chip, ErrorCard, H2, Loading, Muted, Pill, Screen } from '../components/ui';
import { useSession } from '../lib/session';
import { colors, pct } from '../lib/theme';
import type { DemandForecast, HealthInfo, Kitchen, MessMenu, WindowInfo } from '../lib/types';

type TabsNav = { navigate: (tab: 'Today' | 'Mess' | 'Order' | 'Tiffy' | 'Pass') => void };

interface HomeData {
  window: WindowInfo;
  demand: DemandForecast;
  kitchens: Kitchen[];
  health: HealthInfo;
  menu: MessMenu;
}

export function HomeScreen() {
  const { api, profile } = useSession();
  const navigation = useNavigation() as unknown as TabsNav;
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile) return;
    try {
      const window = await api.currentWindow();
      const [demand, kitchens, health, menu] = await Promise.all([
        api.predictDemand(window.meal, profile.hostelId),
        api.kitchens(),
        api.health(),
        api.messMenu(window.meal),
      ]);
      setData({ window, demand, kitchens, health, menu });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load today’s campus data.');
    }
  }, [api, profile]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void load().finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  if (!profile) return null;
  const firstName = profile.name.split(' ')[0];

  return (
    <Screen title="Today" subtitle="Your campus. Your food. Smarter." refreshing={refreshing} onRefresh={onRefresh}>
      <View style={styles.hero}>
        <Text style={styles.heroHi}>Hi, {firstName}</Text>
        <Text style={styles.heroSub}>
          {profile.hostelName} · {profile.gate}
        </Text>
        <View style={styles.heroMeta}>
          <Pill label="Demo campus · simulated" tone="accent" />
          {data ? (
            <Text style={styles.clock}>
              {data.health.clock.dateKey} · {data.health.clock.now}
            </Text>
          ) : null}
        </View>
      </View>

      {loading && !data ? <Loading label="Reading today’s mess, votes and demand…" /> : null}
      {error ? <ErrorCard message={error} onRetry={() => { setLoading(true); void load().finally(() => setLoading(false)); }} /> : null}

      {data ? (
        <>
          <Card style={{ gap: 10 }}>
            <View style={styles.cardHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>Smart Meal Window</Text>
                <H2>{data.window.label}</H2>
              </View>
              <Pill
                label={data.window.status === 'open' ? 'Open now' : data.window.status === 'scheduled' ? 'Opens soon' : 'Closed'}
                tone={data.window.status === 'open' ? 'ok' : data.window.status === 'closed' ? 'risk' : 'neutral'}
              />
            </View>
            <Muted>
              Order {data.window.opensAt} – {data.window.closesAt} · pickup {data.window.serviceAt}. Kitchens:{' '}
              {data.window.kitchens.join(', ')}.
            </Muted>
            <View style={{ gap: 5 }}>
              <View style={styles.between}>
                <Text style={styles.smallStrong}>{data.window.slotsTaken} of {data.window.capacity} slots taken</Text>
                <Text style={styles.small}>Demand AI suggests {data.window.recommendedCapacity}</Text>
              </View>
              <Bar value={data.window.capacity ? data.window.slotsTaken / data.window.capacity : 0} />
            </View>
            <View style={styles.ctaRow}>
              <Chip label="Order food" onPress={() => navigation.navigate('Order')} />
              <Chip label="Mess Pulse" onPress={() => navigation.navigate('Mess')} />
            </View>
          </Card>

          <Card style={{ gap: 10 }}>
            <View style={styles.cardHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>Demand AI · {profile.hostelName}</Text>
                <H2>{pct(data.demand.skipRisk)} skip risk for {data.demand.meal}</H2>
              </View>
              <Pill label={`${data.demand.expectedSkips} skips`} tone="risk" />
            </View>
            <Muted>
              About {data.demand.alternativeOrders} residents may order alternative food. Campus-wide risk is{' '}
              {pct(data.demand.campusRisk)}.
            </Muted>
            <View style={{ gap: 6 }}>
              {data.demand.drivers.slice(0, 3).map((d) => (
                <View key={d.label} style={styles.driverRow}>
                  <Text style={styles.driverLabel}>• {d.label}</Text>
                  <Text style={styles.driverPts}>+{d.pts} pts</Text>
                </View>
              ))}
            </View>
          </Card>

          <Card style={{ gap: 8 }}>
            <Text style={styles.kicker}>Mess {data.menu.label.toLowerCase()} board</Text>
            <H2>{data.menu.dishes.join(' · ')}</H2>
            <Muted>Votes are open until the mess counter closes. See live tallies in Mess Pulse.</Muted>
            <View style={styles.ctaRow}>
              <Pressable onPress={() => navigation.navigate('Mess')} accessibilityRole="button">
                <Text style={styles.link}>See who’s eating</Text>
              </Pressable>
            </View>
          </Card>

          <Card style={{ gap: 10 }}>
            <Text style={styles.kicker}>Campus kitchens</Text>
            {data.kitchens.map((k) => (
              <View key={k.id} style={styles.kitchenRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.kitchenName}>{k.name}</Text>
                  <Text style={styles.small}>
                    {k.rating} rating · {k.prepMin} min prep · {k.availableItems} items
                  </Text>
                </View>
                <Pill label={k.acceptingOrders ? `${k.capacity} covers` : 'Paused'} tone={k.acceptingOrders ? 'ok' : 'risk'} />
              </View>
            ))}
            <Pressable onPress={() => navigation.navigate('Order')} accessibilityRole="button">
              <Text style={styles.link}>Browse menus & Instamart</Text>
            </Pressable>
          </Card>

          <Card style={[styles.aiCard, { gap: 6 }]}>
            <Text style={[styles.kicker, { color: colors.railSoft }]}>Tiffy AI</Text>
            <Text style={styles.aiText}>“What’s the lunch skip risk? Find snacks on Instamart. Suggest something under ₹120.”</Text>
            <Pressable onPress={() => navigation.navigate('Tiffy')} accessibilityRole="button">
              <Text style={[styles.link, { color: colors.accent }]}>Ask Tiffy</Text>
            </Pressable>
          </Card>

          <Muted style={{ textAlign: 'center', fontSize: 11.5 }}>
            Swiggy Food, Instamart, payments and campus data are simulated. Not affiliated with or endorsed by Swiggy.
          </Muted>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.rail, borderRadius: 18, padding: 16, gap: 4 },
  heroHi: { color: colors.railInk, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  heroSub: { color: colors.railSoft, fontSize: 13.5 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, gap: 8 },
  clock: { color: colors.railSoft, fontSize: 12, fontWeight: '600' },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  kicker: { fontSize: 11, fontWeight: '800', color: colors.accentInk, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  small: { fontSize: 12, color: colors.inkSoft, lineHeight: 17 },
  smallStrong: { fontSize: 12.5, color: colors.ink, fontWeight: '700' },
  ctaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  driverRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  driverLabel: { flex: 1, fontSize: 12.5, color: colors.ink, lineHeight: 18 },
  driverPts: { fontSize: 12.5, color: colors.accentInk, fontWeight: '800' },
  link: { fontSize: 13.5, fontWeight: '800', color: colors.accentInk },
  kitchenRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  kitchenName: { fontSize: 14.5, fontWeight: '700', color: colors.ink },
  aiCard: { backgroundColor: colors.rail, borderColor: colors.rail },
  aiText: { color: colors.railInk, fontSize: 14, lineHeight: 20, fontWeight: '600' },
});
