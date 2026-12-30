import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { readTokens } from '../src/auth/session-store';

export default function HomeScreen() {
  useEffect(() => {
    let cancelled = false;

    async function guardSession() {
      const tokens = await readTokens();
      if (!cancelled && !tokens) {
        router.replace('/login');
      }
    }

    void guardSession();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>VINTRA</Text>
      <Text style={styles.subtitle}>
        Rutas coordinadas para la recolección de residuos
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    padding: 24,
  },
  title: {
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: 2,
    color: '#2f7d3b',
  },
  subtitle: {
    marginTop: 12,
    fontSize: 16,
    textAlign: 'center',
    color: '#4a5568',
  },
});
