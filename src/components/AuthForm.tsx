// Sign in / create account form, with the same checks the server runs so mistakes show at once.
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { emailProblem, nameProblem, normaliseEmail, passwordProblem } from '../lib/validation';
import { colors } from '../lib/theme';
import { Button } from './ui';

type Mode = 'signin' | 'signup';

export function AuthForm({
  onSignIn,
  onSignUp,
  disabled,
}: {
  onSignIn: (email: string, password: string) => Promise<string | null>;
  onSignUp: (name: string, email: string, password: string) => Promise<string | null>;
  disabled?: boolean;
}) {
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e = normaliseEmail(email);
    const problem =
      (mode === 'signup' ? nameProblem(name) : null) ||
      emailProblem(e) ||
      (mode === 'signup' ? passwordProblem(password) : password ? null : 'Enter your password.');
    if (problem) return setError(problem);
    setBusy(true);
    setError('');
    const failed = mode === 'signup' ? await onSignUp(name.trim(), e, password) : await onSignIn(e, password);
    setBusy(false);
    if (failed) setError(failed);
    else setPassword('');
  };

  const field = Platform.OS === 'web' ? [styles.input, { outlineStyle: 'none' } as object] : styles.input;
  return (
    <View style={styles.card}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {(['signin', 'signup'] as Mode[]).map((m) => (
          <Pressable
            key={m}
            onPress={() => {
              setMode(m);
              setError('');
            }}
            style={[styles.tab, mode === m && styles.tabOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === m }}
          >
            <Text style={[styles.tabText, mode === m && { color: colors.text }]}>
              {m === 'signin' ? 'Sign in' : 'Create account'}
            </Text>
          </Pressable>
        ))}
      </View>
      {mode === 'signup' ? (
        <>
          <Text style={styles.label}>Name</Text>
          <TextInput accessibilityLabel="Name" value={name} onChangeText={setName} style={field} autoComplete="name" />
        </>
      ) : null}
      <Text style={styles.label}>Email</Text>
      <TextInput
        accessibilityLabel="Email"
        value={email}
        onChangeText={setEmail}
        style={field}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        inputMode="email"
      />
      <Text style={styles.label}>Password</Text>
      <TextInput
        accessibilityLabel="Password"
        value={password}
        onChangeText={setPassword}
        style={field}
        secureTextEntry
        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
        onSubmitEditing={submit}
      />
      {mode === 'signup' ? <Text style={styles.hint}>At least 8 characters.</Text> : null}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button
        title={mode === 'signin' ? 'Sign in' : 'Create account'}
        onPress={submit}
        loading={busy}
        disabled={disabled}
        style={{ marginTop: 14 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: colors.border },
  tabs: { flexDirection: 'row', backgroundColor: colors.surface2, borderRadius: 14, padding: 4, marginBottom: 6 },
  tab: { flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: colors.surface },
  tabText: { color: colors.textDim, fontWeight: '800' },
  label: { color: colors.textDim, fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 4 },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    color: colors.text,
    fontSize: 15,
  },
  hint: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  error: { color: colors.dangerText, marginTop: 10, lineHeight: 19 },
});
