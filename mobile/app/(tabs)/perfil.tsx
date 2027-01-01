import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '../../src/api/client';
import type { AuthUser } from '../../src/api/types';
import { getCurrentUser, logout } from '../../src/auth/auth-api';
import { readTokens } from '../../src/auth/session-store';
import { getCachedUser, setCachedUser } from '../../src/auth/session-user';
import { colors, radii, spacing, typography } from '../../src/theme';

function profileErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'FORBIDDEN') {
      return 'No tienes permisos para ver tu perfil.';
    }
    if (error.code === 'AUTHENTICATION_REQUIRED') {
      return 'Tu sesión no es válida. Vuelve a iniciar sesión.';
    }
  }
  return 'No se pudo cargar tu perfil. Intenta de nuevo.';
}

function formatRole(role: string): string {
  switch (role) {
    case 'ADMIN':
      return 'Administrador';
    case 'OP':
      return 'Jefe de operaciones';
    case 'DRIVER':
      return 'Conductor';
    default:
      return role;
  }
}

function formatFullName(user: AuthUser): string {
  const fullName = `${user.firstName} ${user.lastName}`.trim();
  return fullName || 'Usuario';
}

export default function PerfilScreen() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadUser = useCallback(() => {
    return readTokens()
      .then((tokens) => {
        if (!mountedRef.current) return;
        if (!tokens) {
          setCachedUser(null);
          setLoading(false);
          router.replace('/login');
          return;
        }
        const cached = getCachedUser();
        if (cached) {
          setUser(cached);
          setErrorMessage(null);
          setLoading(false);
          return;
        }
        return getCurrentUser().then((fetched) => {
          if (!mountedRef.current) return;
          setUser(fetched);
          setErrorMessage(null);
        });
      })
      .catch((error: unknown) => {
        if (!mountedRef.current) return;
        setErrorMessage(profileErrorMessage(error));
      })
      .finally(() => {
        if (mountedRef.current) {
          setLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // `logout()` limpia tokens y caché en `finally` aunque falle la red.
    } finally {
      if (mountedRef.current) {
        setLoggingOut(false);
      }
      router.replace('/login');
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Perfil</Text>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={styles.message}>Cargando perfil…</Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.center}>
            <Text style={styles.errorText} accessibilityRole="alert">
              {errorMessage}
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => {
                setLoading(true);
                setErrorMessage(null);
                void loadUser();
              }}
              accessibilityRole="button"
              accessibilityLabel="Reintentar"
            >
              <Text style={styles.retryButtonText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : user ? (
          <View style={styles.card}>
            <Text style={styles.name}>{formatFullName(user)}</Text>
            <Text style={styles.label}>Roles</Text>
            <Text style={styles.roles}>
              {user.roles.map(formatRole).join(', ')}
            </Text>
          </View>
        ) : null}

        <Pressable
          style={({ pressed }) => [
            styles.logoutButton,
            (pressed || loggingOut) && styles.buttonPressed,
          ]}
          onPress={() => {
            void handleLogout();
          }}
          disabled={loggingOut}
          accessibilityRole="button"
          accessibilityLabel="Cerrar sesión"
        >
          {loggingOut ? (
            <View style={styles.logoutLoading}>
              <ActivityIndicator color={colors.textOnPrimary} />
              <Text style={styles.logoutButtonText}>Cerrando sesión…</Text>
            </View>
          ) : (
            <Text style={styles.logoutButtonText}>Cerrar sesión</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  title: {
    ...typography.title,
    color: colors.primaryDark,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  message: {
    ...typography.body,
    marginTop: spacing.md,
    textAlign: 'center',
    color: colors.textSecondary,
  },
  errorText: {
    ...typography.body,
    textAlign: 'center',
    color: colors.danger,
  },
  retryButton: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    ...typography.button,
    color: colors.textOnPrimary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  name: {
    ...typography.subtitle,
    color: colors.primaryDark,
  },
  label: {
    ...typography.caption,
    marginTop: spacing.lg,
    textTransform: 'uppercase',
    fontWeight: '600',
    color: colors.textSecondary,
  },
  roles: {
    ...typography.body,
    marginTop: spacing.xs,
    color: colors.text,
  },
  logoutButton: {
    marginTop: 'auto',
    borderRadius: radii.sm,
    paddingVertical: spacing.md,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.danger,
  },
  logoutLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logoutButtonText: {
    ...typography.button,
    color: colors.textOnPrimary,
  },
  buttonPressed: {
    opacity: 0.75,
  },
});
