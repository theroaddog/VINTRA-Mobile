import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, spacing, typography } from '../../src/theme';

export default function InicioScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brand}>
          <Text style={styles.title}>VINTRA</Text>
          <Text style={styles.subtitle}>
            Rutas coordinadas para la recolección de residuos
          </Text>
          <View style={styles.locationPill}>
            <Text style={styles.locationText}>Buenaventura, Colombia</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sobre la aplicación</Text>
          <Text style={styles.cardBody}>
            VINTRA conecta la operación del servicio de aseo con la ciudadanía
            para coordinar y dar seguimiento a las rutas de recolección de
            residuos sólidos.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>¿Qué puedes hacer aquí?</Text>
          <Text style={styles.cardBody}>
            Consulta las rutas activas de recolección, revisa la sección de
            reportes y gestiona tu perfil desde las pestañas inferiores.
          </Text>
        </View>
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
    padding: spacing.xl,
    gap: spacing.lg,
  },
  brand: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  title: {
    ...typography.title,
    fontSize: 40,
    letterSpacing: 2,
    color: colors.primary,
  },
  subtitle: {
    ...typography.body,
    marginTop: spacing.sm,
    textAlign: 'center',
    color: colors.textSecondary,
  },
  locationPill: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryLight,
  },
  locationText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  cardTitle: {
    ...typography.subtitle,
    color: colors.primaryDark,
  },
  cardBody: {
    ...typography.body,
    marginTop: spacing.sm,
    color: colors.text,
  },
});
