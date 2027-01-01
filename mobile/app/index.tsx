import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { readTokens } from '../src/auth/session-store';
import { colors, spacing, typography } from '../src/theme';

export default function SplashScreen() {
  useEffect(() => {
    let cancelled = false;

    async function guardSession() {
      const tokens = await readTokens();
      if (cancelled) return;
      router.replace(tokens ? '/inicio' : '/login');
    }

    void guardSession();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.title}>VINTRA</Text>
        <Text style={styles.subtitle}>
          Rutas coordinadas para la recolección de residuos
        </Text>
        <ActivityIndicator
          style={styles.indicator}
          color={colors.primary}
          accessibilityLabel="Comprobando sesión"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  title: {
    ...typography.title,
    fontSize: 40,
    letterSpacing: 2,
    color: colors.primary,
  },
  subtitle: {
    ...typography.body,
    marginTop: spacing.md,
    textAlign: 'center',
    color: colors.textSecondary,
  },
  indicator: {
    marginTop: spacing.xxl,
  },
});
