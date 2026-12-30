import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError } from '../src/api/client';
import { login } from '../src/auth/auth-api';

function loginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'AUTHENTICATION_REQUIRED') {
      return 'Correo o contraseña incorrectos.';
    }
    if (error.code === 'CONFIGURATION_ERROR' || error.code === 'NETWORK_ERROR') {
      return error.message;
    }
  }
  return 'No se pudo iniciar sesión. Intenta de nuevo.';
}

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (submitting) return;
    if (!email.trim() || !password) {
      setErrorMessage('Ingresa tu correo y contraseña.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await login(email, password);
      router.replace('/');
    } catch (error: unknown) {
      setErrorMessage(loginErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>VINTRA</Text>
      <Text style={styles.subtitle}>Inicia sesión para continuar</Text>

      <View style={styles.field}>
        <Text style={styles.label}>Correo electrónico</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="correo@ejemplo.com"
          placeholderTextColor="#a0aec0"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          editable={!submitting}
          returnKeyType="next"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Contraseña</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="Tu contraseña"
          placeholderTextColor="#a0aec0"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          editable={!submitting}
          returnKeyType="done"
          onSubmitEditing={() => {
            void handleSubmit();
          }}
        />
      </View>

      {errorMessage ? (
        <Text style={styles.error} accessibilityRole="alert">
          {errorMessage}
        </Text>
      ) : null}

      <Pressable
        style={({ pressed }) => [
          styles.button,
          (pressed || submitting) && styles.buttonPressed,
        ]}
        onPress={() => {
          void handleSubmit();
        }}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel="Iniciar sesión"
      >
        {submitting ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.buttonText}>Iniciar sesión</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    padding: 24,
  },
  title: {
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: 2,
    color: '#2f7d3b',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 32,
    fontSize: 16,
    textAlign: 'center',
    color: '#4a5568',
  },
  field: {
    marginBottom: 16,
  },
  label: {
    marginBottom: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3748',
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1a202c',
    backgroundColor: '#ffffff',
  },
  error: {
    marginBottom: 16,
    fontSize: 14,
    color: '#b42318',
  },
  button: {
    marginTop: 8,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2f7d3b',
    minHeight: 48,
  },
  buttonPressed: {
    opacity: 0.75,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
});
