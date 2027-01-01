import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthForm } from '../../components/AuthForm';
import { Note } from '../../components/CheckoutParts';
import { Button } from '../../components/ui';
import { useAccount } from '../../lib/account';
import { colors, shadow } from '../../lib/theme';

const ROLE_LABEL = { customer: 'Customer', owner: 'Shop owner', demo: 'Demo account' } as const;

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const account = useAccount();
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoError, setDemoError] = useState('');
  const offline = account.server === 'offline';
  const user = account.user;

  const tryDemo = async () => {
    setDemoBusy(true);
    setDemoError((await account.tryDemo()) ?? '');
    setDemoBusy(false);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 120, gap: 14 }}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title} accessibilityRole="header">
        Account
      </Text>
      {offline ? (
        <Note
          tone="warning"
          icon="cloud-offline-outline"
          text="Offline: the shop's server can't be reached right now, so orders are saved on this phone."
        />
      ) : null}

      {user ? (
        <>
          <View style={styles.card}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={26} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{user.name}</Text>
              <Text style={styles.meta}>{user.email}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{ROLE_LABEL[user.role]}</Text>
              </View>
            </View>
          </View>
          <Note
            tone="success"
            icon="shield-checkmark-outline"
            text="Your orders are kept in your account, priced and stock-checked by the shop's server."
          />
          {user.role === 'demo' ? (
            <Note
              icon="people-outline"
              text="Everyone who taps “Try the demo account” shares it, so only its newest orders are kept."
            />
          ) : null}
          <Button title="My orders" icon="cube-outline" onPress={() => router.navigate('/orders')} />
          {user.role !== 'customer' ? (
            <Button
              title={user.role === 'owner' ? 'Shop owner view' : 'Shop owner view (demo)'}
              icon="storefront-outline"
              variant="ghost"
              onPress={() => router.push('/owner')}
            />
          ) : null}
          <Button title="Sign out" icon="log-out-outline" variant="ghost" onPress={account.signOut} />
        </>
      ) : (
        <>
          <Text style={styles.lead}>
            Sign in to keep your orders in your account, see them on any device and track each step. You can still shop
            without one: orders are then saved on this phone.
          </Text>
          <Button
            title="Try the demo account"
            icon="sparkles-outline"
            onPress={tryDemo}
            loading={demoBusy}
            disabled={offline}
          />
          <Text style={styles.small}>
            One tap, no password. The demo account also opens a sandboxed shop owner view.
          </Text>
          {demoError ? (
            <Text style={styles.error} accessibilityRole="alert">
              {demoError}
            </Text>
          ) : null}
          <AuthForm onSignIn={account.signIn} onSignUp={account.signUp} disabled={offline} />
        </>
      )}
      <Text style={styles.foot}>
        Cove is a concept shop. Designed and Developed by Tajé Pierre André Thomas. Accounts are real, but products,
        brands and payments are made up.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 30, fontWeight: '800' },
  lead: { color: colors.textDim, fontSize: 15, lineHeight: 22 },
  small: { color: colors.textMuted, fontSize: 12, textAlign: 'center', marginTop: -6 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 16,
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    ...shadow,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: colors.text, fontSize: 18, fontWeight: '800' },
  meta: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accentSoft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 6,
  },
  badgeText: { color: colors.accent, fontWeight: '800', fontSize: 12 },
  error: { color: colors.dangerText, textAlign: 'center' },
  foot: { color: colors.textMuted, fontSize: 11, textAlign: 'center', lineHeight: 16, marginTop: 10 },
});
