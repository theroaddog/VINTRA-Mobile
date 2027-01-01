import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '../../src/api/client';
import type { Schedule } from '../../src/api/types';
import { listActiveSchedules } from '../../src/routes/routes-api';
import {
  formatScheduleDays,
  formatScheduleName,
  formatScheduleTime,
} from '../../src/routes/schedule-format';
import { colors, radii, spacing, typography } from '../../src/theme';

function routesErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === 'FORBIDDEN') {
    return 'No tienes permisos para ver las rutas.';
  }
  return 'No se pudieron cargar las rutas. Intenta de nuevo.';
}

type ScheduleCardProps = {
  schedule: Schedule;
};

function ScheduleCard({ schedule }: ScheduleCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{formatScheduleName(schedule)}</Text>
      <Text style={styles.cardTime}>
        {formatScheduleTime(schedule.startTime)} –{' '}
        {formatScheduleTime(schedule.endTime)}
      </Text>
      <Text style={styles.cardDays}>
        {formatScheduleDays(schedule.daysOfWeek)}
      </Text>
    </View>
  );
}

export default function RutasScreen() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchSchedules = useCallback(() => {
    return listActiveSchedules()
      .then((data) => {
        if (!mountedRef.current) return;
        setSchedules(data);
        setErrorMessage(null);
      })
      .catch((error: unknown) => {
        if (!mountedRef.current) return;
        setSchedules([]);
        setErrorMessage(routesErrorMessage(error));
      })
      .finally(() => {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      });
  }, []);

  useEffect(() => {
    void fetchSchedules();
  }, [fetchSchedules]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        <Text style={styles.title}>Rutas</Text>
        <Text style={styles.subtitle}>Horarios activos de recolección</Text>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={styles.message}>Cargando rutas…</Text>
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
                void fetchSchedules();
              }}
              accessibilityRole="button"
              accessibilityLabel="Reintentar"
            >
              <Text style={styles.retryButtonText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={schedules}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <ScheduleCard schedule={item} />}
            contentContainerStyle={
              schedules.length === 0
                ? styles.emptyContent
                : styles.listContent
            }
            ListEmptyComponent={
              <Text style={styles.message}>No hay rutas programadas.</Text>
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  void fetchSchedules();
                }}
                colors={[colors.primary]}
                tintColor={colors.primary}
              />
            }
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
  },
  title: {
    ...typography.title,
    color: colors.primaryDark,
  },
  subtitle: {
    ...typography.body,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
    color: colors.textSecondary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: spacing.xxl,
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
  buttonPressed: {
    opacity: 0.75,
  },
  listContent: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  emptyContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: spacing.xxl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  cardTitle: {
    ...typography.subtitle,
    color: colors.primaryDark,
  },
  cardTime: {
    ...typography.body,
    fontWeight: '600',
    marginTop: spacing.sm,
    color: colors.text,
  },
  cardDays: {
    ...typography.caption,
    marginTop: spacing.xs,
    color: colors.textSecondary,
  },
});
