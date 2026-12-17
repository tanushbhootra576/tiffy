import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Card, Chip, Muted } from '../components/ui';
import { DEFAULT_API_URL } from '../lib/api';
import { DEMO_PROFILE, useSession } from '../lib/session';
import { colors, radius } from '../lib/theme';
import type { Profile } from '../lib/types';

const HOSTELS: Array<{ id: string; name: string; gate: string }> = [
  { id: 'h1', name: 'Kaveri Hostel', gate: 'North Gate' },
  { id: 'h2', name: 'Krishna Hostel', gate: 'North Gate' },
  { id: 'h3', name: 'Narmada Hostel', gate: 'North Gate' },
  { id: 'h4', name: 'Godavari Hostel', gate: 'South Gate' },
  { id: 'h5', name: 'Yamuna Hostel', gate: 'South Gate' },
  { id: 'h6', name: 'Tunga Hostel', gate: 'South Gate' },
];

const DIETS: Array<{ id: Profile['diet']; label: string }> = [
  { id: 'any', label: 'Anything' },
  { id: 'veg', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
];

const SPICES: Array<{ id: Profile['spice']; label: string }> = [
  { id: 'mild', label: 'Mild' },
  { id: 'medium', label: 'Medium' },
  { id: 'spicy', label: 'Spicy' },
];

export function OnboardingScreen() {
  const { apiUrl, setApiUrl, saveProfile } = useSession();
  const [name, setName] = useState('');
  const [hostelId, setHostelId] = useState('h1');
  const [diet, setDiet] = useState<Profile['diet']>('any');
  const [spice, setSpice] = useState<Profile['spice']>('medium');
  const [serverUrl, setServerUrl] = useState(apiUrl === DEFAULT_API_URL ? '' : apiUrl);
  const [error, setError] = useState('');

  const finish = async (profile: Profile) => {
    if (serverUrl.trim()) await setApiUrl(serverUrl);
    await saveProfile(profile);
  };

  const onContinue = () => {
    const clean = name.trim();
    if (clean.length < 2) {
      setError('Enter your name (at least 2 characters), or use the demo profile.');
      return;
    }
    const hostel = HOSTELS.find((h) => h.id === hostelId) ?? HOSTELS[0];
    setError('');
    void finish({ name: clean, hostelId: hostel.id, hostelName: hostel.name, gate: hostel.gate, diet, spice });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brandRow}>
            <View style={styles.logo}><Text style={styles.logoText}>T</Text></View>
            <View>
              <Text style={styles.brand}>Tiffy</Text>
              <Text style={styles.tagline}>Your Campus. Your Food. Smarter.</Text>
            </View>
          </View>

          <Card style={{ gap: 10 }}>
            <Text style={styles.step}>Step 1 of 3 · About you</Text>
            <Text style={styles.h}>Welcome to your campus kitchen</Text>
            <Muted>Garden City Institute of Technology · demo campus with simulated Swiggy Food, Instamart and payments.</Muted>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name (e.g. Aarav Sharma)"
              placeholderTextColor={colors.inkFaint}
              autoCapitalize="words"
              style={styles.input}
              accessibilityLabel="Your name"
            />
          </Card>

          <Card style={{ gap: 10 }}>
            <Text style={styles.step}>Step 2 of 3 · Where you live</Text>
            <Text style={styles.label}>Hostel</Text>
            <View style={styles.wrap}>
              {HOSTELS.map((h) => (
                <Chip
                  key={h.id}
                  label={`${h.name.replace(' Hostel', '')} · ${h.gate.replace(' Gate', '')} gate`}
                  active={hostelId === h.id}
                  onPress={() => setHostelId(h.id)}
                />
              ))}
            </View>
            <Text style={styles.label}>Dietary preference</Text>
            <View style={styles.wrap}>
              {DIETS.map((d) => (
                <Chip key={d.id} label={d.label} active={diet === d.id} onPress={() => setDiet(d.id)} />
              ))}
            </View>
            <Text style={styles.label}>Spice level</Text>
            <View style={styles.wrap}>
              {SPICES.map((s) => (
                <Chip key={s.id} label={s.label} active={spice === s.id} onPress={() => setSpice(s.id)} />
              ))}
            </View>
          </Card>

          <Card style={{ gap: 8 }}>
            <Text style={styles.step}>Step 3 of 3 · Tiffy server</Text>
            <Muted>
              This app talks to the Tiffy server for campus tools, simulated Swiggy / Instamart carts and Tiffy AI. Use
              http://10.0.2.2:8787 on an Android emulator, or your computer's LAN IP on a real phone.
            </Muted>
            <TextInput
              value={serverUrl}
              onChangeText={setServerUrl}
              placeholder={DEFAULT_API_URL}
              placeholderTextColor={colors.inkFaint}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={styles.input}
              accessibilityLabel="Tiffy server URL"
            />
          </Card>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Btn label="Continue" onPress={onContinue} />
          <Btn label="Use demo profile · skip sign-in" kind="dark" onPress={() => void finish(DEMO_PROFILE)} />
          <Muted style={{ textAlign: 'center' }}>
            Concept demo. Not affiliated with or endorsed by Swiggy. No real orders, payments or OTPs are created.
          </Muted>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  logo: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  logoText: { color: '#FFFFFF', fontWeight: '900', fontSize: 24 },
  brand: { fontSize: 26, fontWeight: '900', color: colors.ink, letterSpacing: -0.6 },
  tagline: { fontSize: 12.5, color: colors.inkSoft, fontWeight: '600' },
  step: { fontSize: 11.5, fontWeight: '800', color: colors.accentInk, textTransform: 'uppercase', letterSpacing: 0.6 },
  h: { fontSize: 19, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  label: { fontSize: 12.5, fontWeight: '700', color: colors.inkSoft },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 15, color: colors.ink, backgroundColor: colors.surface,
  },
  error: { color: colors.risk, fontSize: 13, fontWeight: '600' },
});
