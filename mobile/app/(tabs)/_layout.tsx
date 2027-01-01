import { useEffect, useState } from 'react';
import { router, Tabs } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { readTokens } from '../../src/auth/session-store';
import { colors, spacing, typography } from '../../src/theme';

type TabGlyphProps = {
  glyph: string;
  focused: boolean;
};

function TabGlyph({ glyph, focused }: TabGlyphProps) {
  return (
    <Text style={[styles.glyph, !focused && styles.glyphInactive]}>
      {glyph}
    </Text>
  );
}

export default function TabsLayout() {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      const tokens = await readTokens();
      if (cancelled) return;
      if (!tokens) {
        router.replace('/login');
        return;
      }
      setChecking(false);
    }

    void checkSession();
    return () => {
      cancelled = true;
    };
  }, []);

  if (checking) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator
          color={colors.primary}
          size="large"
          accessibilityLabel="Comprobando sesión"
        />
        <Text style={styles.loadingText}>Comprobando sesión…</Text>
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      <Tabs.Screen
        name="inicio"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ focused }) => (
            <TabGlyph glyph="🏠" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="rutas"
        options={{
          title: 'Rutas',
          tabBarIcon: ({ focused }) => (
            <TabGlyph glyph="🗺️" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="reportes"
        options={{
          title: 'Reportes',
          tabBarIcon: ({ focused }) => (
            <TabGlyph glyph="📝" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ focused }) => (
            <TabGlyph glyph="👤" focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.xl,
  },
  loadingText: {
    ...typography.body,
    marginTop: spacing.md,
    color: colors.textSecondary,
  },
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
  },
  tabLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  glyph: {
    fontSize: 20,
  },
  glyphInactive: {
    opacity: 0.55,
  },
});
