import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider, useSession } from './src/lib/session';
import { colors } from './src/lib/theme';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { MessScreen } from './src/screens/MessScreen';
import { FoodScreen } from './src/screens/FoodScreen';
import { AssistantScreen } from './src/screens/AssistantScreen';
import { PassScreen } from './src/screens/PassScreen';

type TabParamList = {
  Today: undefined;
  Mess: undefined;
  Order: undefined;
  Tiffy: undefined;
  Pass: undefined;
};

const Tab = createBottomTabNavigator<TabParamList>();

const navTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.accent,
    background: colors.paper,
    card: colors.surface,
    text: colors.ink,
    border: colors.line,
    notification: colors.accent,
  },
};

function Root() {
  const { ready, profile } = useSession();

  if (!ready) {
    return (
      <View style={styles.splash}>
        <View style={styles.logo}>
          <Text style={styles.logoText}>T</Text>
        </View>
        <Text style={styles.brand}>Tiffy</Text>
        <Text style={styles.tagline}>Your Campus. Your Food. Smarter.</Text>
        <ActivityIndicator color={colors.accent} style={{ marginTop: 16 }} />
      </View>
    );
  }

  if (!profile) return <OnboardingScreen />;

  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.accentInk,
          tabBarInactiveTintColor: colors.inkFaint,
          tabBarShowLabel: true,
          tabBarIconStyle: { display: 'none' },
          tabBarLabelStyle: { fontSize: 12.5, fontWeight: '800' },
          tabBarItemStyle: { paddingVertical: 6 },
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
            height: 58,
            paddingTop: 6,
            paddingBottom: 6,
          },
          tabBarHideOnKeyboard: true,
        }}
      >
        <Tab.Screen name="Today" component={HomeScreen} />
        <Tab.Screen name="Mess" component={MessScreen} />
        <Tab.Screen name="Order" component={FoodScreen} options={{ tabBarLabel: 'Food' }} />
        <Tab.Screen name="Tiffy" component={AssistantScreen} options={{ tabBarLabel: 'Tiffy AI' }} />
        <Tab.Screen name="Pass" component={PassScreen} options={{ tabBarLabel: 'Pass' }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SessionProvider>
        <Root />
      </SessionProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper, padding: 24 },
  logo: {
    width: 56, height: 56, borderRadius: 18, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  logoText: { color: '#FFFFFF', fontWeight: '900', fontSize: 30 },
  brand: { fontSize: 28, fontWeight: '900', color: colors.ink, letterSpacing: -0.6 },
  tagline: { fontSize: 13, color: colors.inkSoft, fontWeight: '600', marginTop: 2 },
});
