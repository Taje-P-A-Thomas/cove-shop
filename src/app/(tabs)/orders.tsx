import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, ProductArt, type IconName } from '../../components/ui';
import { byId } from '../../lib/data';
import { stageOf, stagesFor, useShop } from '../../lib/store';
import { colors, money, shadow } from '../../lib/theme';

export default function Orders() {
  const insets = useSafeAreaInsets();
  const { orders, now, reset } = useShop();
  const askReset = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Reset the demo bag, wishlist and orders?')) reset();
      return;
    }
    reset();
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 120 }}
    >
      <Text style={styles.title}>Orders</Text>
      {orders.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="cube-outline" size={34} color={colors.textMuted} />
          <Text style={styles.emptyText}>No orders yet.</Text>
          <Button title="Start shopping" variant="ghost" onPress={() => router.navigate('/')} />
        </View>
      ) : null}
      <View style={{ gap: 14 }}>
        {orders.map((o) => {
          const stages = stagesFor(o);
          const i = stageOf(o, now);
          const done = i === stages.length - 1;
          const first = byId(o.lines[0].productId);
          const status = o.cancelled ? 'Cancelled' : stages[i].label;
          const tone = o.cancelled ? colors.danger : done ? colors.success : colors.accent;
          return (
            <Pressable
              key={o.id}
              onPress={() => router.push(`/order/${o.id}`)}
              style={styles.card}
              accessibilityLabel={`Order ${o.number}`}
            >
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                {first ? <ProductArt b={first} height={58} radius={14} iconSize={22} style={{ width: 58 }} /> : null}
                <View style={{ flex: 1 }}>
                  <Text style={styles.num}>Order {o.number}</Text>
                  <Text style={styles.meta}>
                    {new Date(o.placedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ·{' '}
                    {o.lines.reduce((a, l) => a + l.qty, 0)} items · {money(o.total)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </View>
              <View style={styles.statusRow}>
                <Ionicons name={(o.cancelled ? 'close-circle' : stages[i].icon) as IconName} size={16} color={tone} />
                <Text style={[styles.status, { color: tone }]}>{status}</Text>
              </View>
              {!o.cancelled ? (
                <View style={styles.progress}>
                  {stages.map((s, k) => (
                    <View key={s.key} style={[styles.seg, { backgroundColor: k <= i ? tone : colors.surface2 }]} />
                  ))}
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={askReset} style={styles.reset}>
        <Ionicons name="refresh" size={16} color={colors.textDim} />
        <Text style={{ color: colors.textDim, fontWeight: '700' }}>Reset demo data</Text>
      </Pressable>
      <Text style={styles.foot}>
        Cove is a concept shop. Products, brands and orders are made up, and checkout is simulated.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 30, fontWeight: '800', marginBottom: 16 },
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 14, ...shadow },
  num: { color: colors.text, fontWeight: '800', fontSize: 16 },
  meta: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  status: { fontWeight: '800' },
  progress: { flexDirection: 'row', gap: 4, marginTop: 8 },
  seg: { flex: 1, height: 5, borderRadius: 3 },
  empty: { alignItems: 'center', gap: 10, padding: 30 },
  emptyText: { color: colors.textDim },
  reset: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 28, padding: 12 },
  foot: { color: colors.textMuted, fontSize: 11, textAlign: 'center', lineHeight: 16 },
});
