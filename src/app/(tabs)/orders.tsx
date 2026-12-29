import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Note } from '../../components/CheckoutParts';
import { Button, ProductArt, type IconName } from '../../components/ui';
import { useAccount, useAllOrders } from '../../lib/account';
import { byId } from '../../lib/data';
import { isAwaitingPayment, stageOf, stagesFor, statusText } from '../../lib/orderView';
import { useShop } from '../../lib/store';
import { colors, money, shadow } from '../../lib/theme';
import type { Order } from '../../lib/types';

/** Colour by meaning: amber waits on the buyer, green is done, teal is moving, grey is cancelled. */
function toneOf(o: Order, i: number, last: number) {
  if (o.cancelled) return colors.textMuted;
  if (isAwaitingPayment(o)) return colors.warning;
  return i === last ? colors.success : colors.accent;
}

export default function Orders() {
  const insets = useSafeAreaInsets();
  const { now, reset } = useShop();
  const account = useAccount();
  const orders = useAllOrders();
  const askReset = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Reset the demo bag, wishlist and the orders saved on this phone?')) reset();
      return;
    }
    reset();
  };
  const firstLoad = account.ordersLoading && !account.orders.length && !!account.user;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 120 }}
      refreshControl={
        account.user ? (
          <RefreshControl refreshing={account.ordersLoading && !firstLoad} onRefresh={account.refreshOrders} />
        ) : undefined
      }
    >
      <Text style={styles.title} accessibilityRole="header">
        Orders
      </Text>
      {!account.user ? (
        <Pressable
          onPress={() => router.navigate('/account')}
          accessibilityRole="button"
          accessibilityLabel="Sign in to keep your orders in your account"
        >
          <Note
            icon="person-circle-outline"
            text="Orders here are saved on this phone. Sign in, or try the demo account, to keep them in your account."
          />
        </Pressable>
      ) : account.server === 'offline' ? (
        <Note
          tone="warning"
          icon="cloud-offline-outline"
          text="Offline: showing what this phone knows. Pull down to try again."
        />
      ) : null}
      {account.ordersError && account.server !== 'offline' ? (
        <Text style={styles.error} accessibilityRole="alert">
          {account.ordersError}
        </Text>
      ) : null}
      {firstLoad ? (
        <View style={styles.empty}>
          <ActivityIndicator accessibilityLabel="Loading your orders" color={colors.accent} />
          <Text style={styles.emptyText}>Loading your orders…</Text>
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="cube-outline" size={34} color={colors.textMuted} />
          <Text style={styles.emptyText}>No orders yet.</Text>
          <Button title="Start shopping" variant="ghost" onPress={() => router.navigate('/')} />
        </View>
      ) : null}
      <View style={{ gap: 14, marginTop: 14 }}>
        {orders.map((o) => {
          const stages = stagesFor(o);
          const i = stageOf(o, now);
          const tone = toneOf(o, i, stages.length - 1);
          const first = byId(o.lines[0]?.productId ?? '');
          const icon: IconName = o.cancelled
            ? 'close-circle'
            : isAwaitingPayment(o)
              ? 'time-outline'
              : (stages[i].icon as IconName);
          return (
            <Pressable
              key={o.id}
              onPress={() => router.push(`/order/${o.id}`)}
              style={styles.card}
              accessibilityRole="button"
              accessibilityLabel={`Order ${o.number}, ${statusText(o, now)}`}
            >
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                {first ? <ProductArt b={first} height={58} radius={14} iconSize={22} style={{ width: 58 }} /> : null}
                <View style={{ flex: 1 }}>
                  <Text style={styles.num}>Order {o.number}</Text>
                  <Text style={styles.meta}>
                    {new Date(o.placedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ·{' '}
                    {o.lines.reduce((a, l) => a + l.qty, 0)} items · {money(o.total)}
                  </Text>
                  {!o.server ? <Text style={styles.where}>Saved on this phone</Text> : null}
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </View>
              <View style={styles.statusRow}>
                <Ionicons name={icon} size={16} color={tone} />
                <Text style={[styles.status, { color: tone }]}>{statusText(o, now)}</Text>
              </View>
              {!o.cancelled ? (
                <View style={styles.progress}>
                  {stages.map((s, k) => (
                    <View
                      key={s.key}
                      style={[
                        styles.seg,
                        { backgroundColor: k <= i && !isAwaitingPayment(o) ? tone : colors.surface2 },
                      ]}
                    />
                  ))}
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {account.moreOrders ? (
        <Button title="Show older orders" variant="ghost" onPress={account.loadMoreOrders} style={{ marginTop: 16 }} />
      ) : null}
      <Pressable onPress={askReset} style={styles.reset} accessibilityRole="button">
        <Ionicons name="refresh" size={16} color={colors.textDim} />
        <Text style={{ color: colors.textDim, fontWeight: '700' }}>Reset demo data on this phone</Text>
      </Pressable>
      <Text style={styles.foot}>
        Cove is a concept shop. Products, brands and orders are made up, and checkout is simulated.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 30, fontWeight: '800', marginBottom: 4 },
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 14, ...shadow },
  num: { color: colors.text, fontWeight: '800', fontSize: 16 },
  meta: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  where: { color: colors.textMuted, fontSize: 12, marginTop: 2, fontWeight: '600' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  status: { fontWeight: '800' },
  progress: { flexDirection: 'row', gap: 4, marginTop: 8 },
  seg: { flex: 1, height: 5, borderRadius: 3 },
  empty: { alignItems: 'center', gap: 10, padding: 30 },
  emptyText: { color: colors.textDim },
  error: { color: colors.dangerText, marginTop: 10 },
  reset: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 28,
    padding: 12,
    minHeight: 44,
  },
  foot: { color: colors.textMuted, fontSize: 11, textAlign: 'center', lineHeight: 16 },
});
