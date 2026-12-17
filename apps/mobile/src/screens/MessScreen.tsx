import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Bar, Card, Chip, ErrorCard, H2, Loading, Muted, Pill, Screen } from '../components/ui';
import { useSession } from '../lib/session';
import { colors, pct } from '../lib/theme';
import type { DemandForecast, MealId, MessMenu, VoteTally } from '../lib/types';

const MEALS: Array<{ id: MealId; label: string }> = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'snacks', label: 'Snacks' },
  { id: 'dinner', label: 'Dinner' },
];

interface MessData {
  menu: MessMenu;
  hostelVotes: VoteTally;
  campusVotes: VoteTally;
  demand: DemandForecast;
}

function VoteBreakdown({ tally }: { tally: VoteTally }) {
  const total = Math.max(1, tally.total);
  const rows: Array<{ label: string; value: number; color: string }> = [
    { label: 'Will eat', value: tally.eat, color: colors.ok },
    { label: 'Will skip', value: tally.skip, color: colors.risk },
    { label: 'Unsure', value: tally.unsure, color: colors.inkFaint },
  ];
  return (
    <View style={{ gap: 8 }}>
      {rows.map((r) => (
        <View key={r.label} style={{ gap: 4 }}>
          <View style={styles.between}>
            <Text style={styles.small}>{r.label}</Text>
            <Text style={styles.smallStrong}>{r.value} ({pct(r.value / total)})</Text>
          </View>
          <Bar value={r.value / total} color={r.color} />
        </View>
      ))}
    </View>
  );
}

export function MessScreen() {
  const { api, profile } = useSession();
  const [meal, setMeal] = useState<MealId>('lunch');
  const [data, setData] = useState<MessData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile) return;
    try {
      const [menu, hostelVotes, campusVotes, demand] = await Promise.all([
        api.messMenu(meal),
        api.mealVotes(meal, profile.hostelId),
        api.mealVotes(meal),
        api.predictDemand(meal, profile.hostelId),
      ]);
      setData({ menu, hostelVotes, campusVotes, demand });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Mess Pulse.');
    }
  }, [api, meal, profile]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setData(null);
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

  return (
    <Screen
      title="Mess Pulse"
      subtitle="Today’s mess board, live votes and the demand it predicts"
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      <View style={styles.tabs}>
        {MEALS.map((m) => (
          <Chip key={m.id} label={m.label} active={meal === m.id} onPress={() => setMeal(m.id)} />
        ))}
      </View>

      {loading && !data ? <Loading label="Tallying votes and feedback…" /> : null}
      {error ? <ErrorCard message={error} onRetry={() => { setLoading(true); void load().finally(() => setLoading(false)); }} /> : null}

      {data ? (
        <>
          <Card style={{ gap: 10 }}>
            <View style={styles.between}>
              <Text style={styles.kicker}>{data.menu.label} · {data.menu.dateKey}</Text>
              <Pill label="Mess board" tone="neutral" />
            </View>
            {data.menu.dishes.length ? (
              <View style={styles.wrap}>
                {data.menu.dishes.map((d) => (
                  <View key={d} style={styles.dish}>
                    <Text style={styles.dishText}>{d}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Muted>No mess menu has been posted for this meal yet.</Muted>
            )}
            <Muted>Mess menus are uploaded and edited by the campus admin (including the Menu OCR lab in the web dashboard).</Muted>
          </Card>

          <Card style={{ gap: 12 }}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>Votes · {data.hostelVotes.scope}</Text>
                <H2>{data.hostelVotes.total} votes cast</H2>
              </View>
              <Pill label={`${pct(data.hostelVotes.skipShare)} skip`} tone={data.hostelVotes.skipShare > 0.4 ? 'risk' : 'ok'} />
            </View>
            <VoteBreakdown tally={data.hostelVotes} />
            <View style={styles.divider} />
            <View style={styles.between}>
              <Text style={styles.smallStrong}>Campus-wide</Text>
              <Text style={styles.small}>
                {data.campusVotes.total} votes · {pct(data.campusVotes.skipShare)} skip · {pct(data.campusVotes.eatShare)} eat
              </Text>
            </View>
            <Muted>
              Voting is read-only in this native scaffold — cast or change your vote in the Tiffy web app and this screen
              will show the same tallies.
            </Muted>
          </Card>

          <Card style={{ gap: 10 }}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>Demand AI · {data.demand.meal}</Text>
                <H2>{pct(data.demand.skipRisk)} skip risk at {data.demand.hostel}</H2>
              </View>
              <Pill label={`${data.demand.low * 100 | 0}–${Math.round(data.demand.high * 100)}% band`} tone="accent" />
            </View>
            <Bar value={data.demand.skipRisk} color={data.demand.skipRisk > 0.35 ? colors.risk : colors.accent} />
            <View style={styles.statRow}>
              <View style={styles.stat}><Text style={styles.statNum}>{data.demand.expectedSkips}</Text><Text style={styles.statLabel}>expected skips</Text></View>
              <View style={styles.stat}><Text style={styles.statNum}>{data.demand.alternativeOrders}</Text><Text style={styles.statLabel}>alternative orders</Text></View>
              <View style={styles.stat}><Text style={styles.statNum}>{data.demand.recommendedWindowCapacity}</Text><Text style={styles.statLabel}>suggested slots</Text></View>
            </View>
            {data.demand.window ? (
              <Muted>
                Meal window {data.demand.window.opensAt} – {data.demand.window.closesAt} · {data.demand.window.capacity} seats.
              </Muted>
            ) : null}
            <View style={{ gap: 6 }}>
              <Text style={styles.smallStrong}>Why this prediction</Text>
              {data.demand.drivers.map((d) => (
                <View key={d.label} style={styles.driverRow}>
                  <Text style={styles.driverLabel}>• {d.label}</Text>
                  <Text style={styles.driverPts}>+{d.pts} pts</Text>
                </View>
              ))}
            </View>
          </Card>

          <Muted style={{ textAlign: 'center', fontSize: 11.5 }}>
            Simulated campus data · votes and feedback are demo records, not real students.
          </Muted>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dish: { backgroundColor: colors.surface2, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  dishText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  kicker: { fontSize: 11, fontWeight: '800', color: colors.accentInk, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  small: { fontSize: 12, color: colors.inkSoft, lineHeight: 17 },
  smallStrong: { fontSize: 12.5, color: colors.ink, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.line },
  statRow: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: colors.surface2, borderRadius: 12, padding: 10, gap: 2 },
  statNum: { fontSize: 19, fontWeight: '800', color: colors.ink },
  statLabel: { fontSize: 11, color: colors.inkSoft, lineHeight: 14 },
  driverRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  driverLabel: { flex: 1, fontSize: 12.5, color: colors.ink, lineHeight: 18 },
  driverPts: { fontSize: 12.5, color: colors.accentInk, fontWeight: '800' },
});
