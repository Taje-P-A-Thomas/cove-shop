// The shop owner view: orders to pack and send (oldest first), moving each to its next step, and
// the shelves running low. The demo account opens a sandboxed copy that only holds its own orders.
import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Note } from '../components/CheckoutParts';
import { OwnerOrderCard } from '../components/OwnerOrderCard';
import { Button, IconButton } from '../components/ui';
import { useAccount } from '../lib/account';
import { failureText, shopApi } from '../lib/api';
import type { ApiAdmin } from '../lib/apiTypes';
import { goBack } from '../lib/nav';
import type { StageKey } from '../lib/stages';
import { colors, shadow } from '../lib/theme';

export default function OwnerScreen() {
  const insets = useSafeAreaInsets();
  const { user, token, refreshOrders, refreshCatalogue } = useAccount();
  const [data, setData] = useState<ApiAdmin | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const fetchView = useCallback(async () => {
    if (!token) return;
    try {
      setData(await shopApi.admin(token));
      setError('');
    } catch (e) {
      setError(failureText(e));
    } finally {
      setLoading(false);
    }
  }, [token]);
  const load = useCallback(() => {
    setLoading(true);
    return fetchView();
  }, [fetchView]);
  useEffect(() => {
    fetchView();
  }, [fetchView]);

  if (!user || user.role === 'customer') return <Redirect href="/account" />;

  const advance = async (id: string, status: StageKey) => {
    if (!token) return;
    setBusy(id);
    setError('');
    try {
      await shopApi.setStatus(token, id, status);
      await Promise.all([load(), refreshOrders()]);
    } catch (e) {
      setError(failureText(e));
    } finally {
      setBusy('');
    }
  };
  const restock = async (productId: string) => {
    if (!token) return;
    setBusy(productId);
    try {
      await shopApi.restock(token, productId, 10);
      await Promise.all([load(), refreshCatalogue()]);
    } catch (e) {
      setError(failureText(e));
    } finally {
      setBusy('');
    }
  };

  const toPack = data?.queue.filter((o) => o.status === 'placed') ?? [];
  const onTheWay = data?.queue.filter((o) => o.status !== 'placed') ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <IconButton icon="chevron-back" label="Back" onPress={goBack} />
        <Text style={styles.headTitle} accessibilityRole="header">
          Shop owner view
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingTop: 6, paddingBottom: 60, gap: 12 }}
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={load} />}
      >
        {data?.scope === 'demo' || user.role === 'demo' ? (
          <Note
            icon="flask-outline"
            text="Demo view: you see and move the demo account's own orders. Place one with the demo account, then move it along here."
          />
        ) : null}
        {error ? (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
        {loading && !data ? (
          <View style={styles.center}>
            <ActivityIndicator accessibilityLabel="Loading the shop's orders" color={colors.accent} />
            <Text style={styles.dim}>Loading the shop's orders…</Text>
          </View>
        ) : !data ? (
          <View style={styles.center}>
            <Ionicons name="cloud-offline-outline" size={32} color={colors.textMuted} />
            <Button title="Try again" variant="ghost" onPress={load} />
          </View>
        ) : (
          <>
            <View style={styles.stats}>
              <Stat label="To pack" value={toPack.length} tone={toPack.length ? colors.warning : colors.textDim} />
              <Stat label="On the way" value={onTheWay.length} tone={colors.accent} />
              <Stat
                label="Delivered"
                value={(data.counts.delivered ?? 0) + (data.counts.collected ?? 0)}
                tone={colors.success}
              />
            </View>

            <Text style={styles.section}>To pack</Text>
            {toPack.length ? (
              toPack.map((o) => (
                <OwnerOrderCard key={o.id} order={o} busy={busy === o.id} onAdvance={(s) => advance(o.id, s)} />
              ))
            ) : (
              <Text style={styles.dim}>Nothing to pack. New orders show up here, oldest first.</Text>
            )}

            <Text style={styles.section}>Packed and on the way</Text>
            {onTheWay.length ? (
              onTheWay.map((o) => (
                <OwnerOrderCard key={o.id} order={o} busy={busy === o.id} onAdvance={(s) => advance(o.id, s)} />
              ))
            ) : (
              <Text style={styles.dim}>No orders out right now.</Text>
            )}

            <Text style={styles.section}>Low stock</Text>
            {data.lowStock.length ? (
              <View style={styles.card}>
                {data.lowStock.map((p) => (
                  <View key={p.id} style={styles.stockRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.stockName}>{p.name}</Text>
                      <Text style={[styles.stockLeft, { color: p.stock ? colors.warning : colors.dangerText }]}>
                        {p.stock ? `${p.stock} left` : 'Sold out'}
                      </Text>
                    </View>
                    <Button
                      title="Restock +10"
                      variant="ghost"
                      onPress={() => restock(p.id)}
                      loading={busy === p.id}
                      style={{ paddingVertical: 10 }}
                    />
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.dim}>Every shelf has more than 5 left.</Text>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <View style={styles.stat} accessibilityLabel={`${label}: ${value}`}>
      <Text style={[styles.statValue, { color: tone }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  headTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  section: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 10 },
  dim: { color: colors.textDim, lineHeight: 20 },
  error: { color: colors.dangerText, lineHeight: 20 },
  center: { alignItems: 'center', gap: 10, padding: 30 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: 18, padding: 12, alignItems: 'center', ...shadow },
  statValue: { fontSize: 24, fontWeight: '800' },
  statLabel: { color: colors.textDim, fontSize: 12, fontWeight: '700', marginTop: 2 },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, gap: 12, ...shadow },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stockName: { color: colors.text, fontWeight: '700' },
  stockLeft: { fontSize: 13, fontWeight: '700', marginTop: 2 },
});
