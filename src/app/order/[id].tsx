import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton, ProductArt, type IconName } from '../../components/ui';
import { byId, DELIVERY } from '../../lib/data';
import { goBack } from '../../lib/nav';
import { supported as notesSupported } from '../../lib/notify';
import { stageOf, stagesFor, useShop } from '../../lib/store';
import { colors, money, shadow } from '../../lib/theme';

export default function OrderScreen() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const insets = useSafeAreaInsets();
  const { orders, now, cancelOrder, reorder } = useShop();
  const o = orders.find((x) => x.id === id);

  if (!o) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.bg }}>
        <Text style={{ color: colors.textDim }}>This order isn't here any more.</Text>
        <Button title="Go to orders" variant="ghost" onPress={() => router.replace('/orders')} />
      </View>
    );
  }

  const stages = stagesFor(o);
  const i = stageOf(o, now);
  const last = stages.length - 1;
  const canCancel = !o.cancelled && i < 2;
  const nextIn =
    !o.cancelled && i < last ? Math.max(0, Math.ceil((o.placedAt + (i + 1) * o.stageSeconds * 1000 - now) / 1000)) : 0;
  const opt = DELIVERY.find((d) => d.id === o.deliveryId)!;
  const eta = new Date(o.placedAt + Math.max(opt.days, 0) * 86400000);

  const doCancel = () => cancelOrder(o.id);
  const askCancel = () => {
    const msg =
      o.method === 'cod'
        ? `Cancel order ${o.number}?`
        : `Cancel order ${o.number}? ${money(o.total)} goes back to your demo card.`;
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) doCancel();
      return;
    }
    Alert.alert('Cancel order?', msg, [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel order', style: 'destructive', onPress: doCancel },
    ]);
  };
  const again = () => {
    reorder(o.id);
    router.navigate('/cart');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <IconButton
          icon={fresh ? 'close' : 'chevron-back'}
          label={fresh ? 'Done' : 'Back'}
          onPress={() => (fresh ? router.replace('/orders') : goBack())}
        />
        <Text style={styles.headTitle}>Order {o.number}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 6, paddingBottom: 60 }}>
        {fresh && !o.cancelled ? (
          <View style={styles.thanks}>
            <View style={styles.thanksIcon}>
              <Ionicons name="checkmark" size={32} color="#fff" />
            </View>
            <Text style={styles.thanksTitle}>Thanks, it's ordered</Text>
            <Text style={styles.thanksSub}>
              {o.method === 'cod'
                ? `Pay ${money(o.total)} ${o.deliveryId === 'pickup' ? 'when you collect' : 'when it arrives'}.`
                : `${money(o.total)} paid with your demo card.`}{' '}
              {notesSupported ? "We'll send a notification at each step." : 'Watch it move below.'}
            </Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.cardTitle}>
              {o.cancelled
                ? 'Cancelled'
                : i === last
                  ? stages[last].label
                  : o.deliveryId === 'pickup'
                    ? 'Pick up in store'
                    : `Arriving ${opt.days <= 1 ? 'tomorrow' : eta.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}`}
            </Text>
            {nextIn ? <Text style={styles.demo}>Demo: next step in {nextIn}s</Text> : null}
          </View>
          <View style={{ marginTop: 14 }}>
            {stages.map((s, k) => {
              const done = !o.cancelled && k <= i;
              const current = !o.cancelled && k === i;
              const at = new Date(o.placedAt + k * o.stageSeconds * 1000);
              return (
                <View key={s.key} style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ alignItems: 'center' }}>
                    <View
                      style={[
                        styles.dot,
                        done && { backgroundColor: colors.accent, borderColor: colors.accent },
                        current && styles.dotNow,
                      ]}
                    >
                      <Ionicons name={s.icon as IconName} size={15} color={done ? '#fff' : colors.textMuted} />
                    </View>
                    {k < last ? (
                      <View
                        style={[
                          styles.lineV,
                          { backgroundColor: !o.cancelled && k < i ? colors.accent : colors.border },
                        ]}
                      />
                    ) : null}
                  </View>
                  <View style={{ flex: 1, paddingBottom: k < last ? 18 : 0, paddingTop: 5 }}>
                    <Text style={[styles.stage, !done && { color: colors.textMuted }]}>{s.label}</Text>
                    {done ? (
                      <Text style={styles.stageTime}>
                        {at.toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        <View style={[styles.card, { marginTop: 14 }]}>
          <Text style={styles.cardTitle}>Items</Text>
          {o.lines.map((l) => {
            const p = byId(l.productId);
            return (
              <View key={l.key} style={styles.item}>
                {p ? <ProductArt b={p} height={52} radius={12} iconSize={20} style={{ width: 52 }} /> : null}
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {l.name}
                  </Text>
                  <Text style={styles.itemMeta}>
                    {[l.color, l.size && `Size ${l.size}`, `Qty ${l.qty}`].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Text style={styles.itemPrice}>{money(l.price * l.qty)}</Text>
              </View>
            );
          })}
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 10 }} />
          <Row label="Subtotal" value={money(o.subtotal)} />
          {o.discount ? <Row label={`Code ${o.promo}`} value={`-${money(o.discount)}`} /> : null}
          <Row label={opt.name} value={o.delivery ? money(o.delivery) : 'Free'} />
          <Row label="Total" value={money(o.total)} bold />
          <Row
            label="Payment"
            value={
              o.method === 'cod'
                ? 'Cash on delivery'
                : o.method === 'visa'
                  ? 'Visa 4242 (demo)'
                  : 'Mastercard 5454 (demo)'
            }
          />
        </View>

        {o.deliveryId !== 'pickup' ? (
          <View style={[styles.card, { marginTop: 14, flexDirection: 'row', gap: 12 }]}>
            <Ionicons name="location" size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{o.address.name}</Text>
              <Text style={styles.itemMeta}>
                {o.address.line1}, {o.address.area}, {o.address.parish}
              </Text>
            </View>
          </View>
        ) : null}

        <View style={{ gap: 10, marginTop: 18 }}>
          {canCancel ? (
            <Button title="Cancel order" icon="close-circle-outline" variant="danger" onPress={askCancel} />
          ) : null}
          {o.cancelled || i === last ? <Button title="Buy again" icon="refresh" onPress={again} /> : null}
          {!canCancel && !o.cancelled && i < last ? (
            <Text style={styles.hint}>
              It's on its way, so it can't be cancelled now. You can return it within 14 days.
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 3 }}>
      <Text
        style={{
          color: bold ? colors.text : colors.textDim,
          fontWeight: bold ? '800' : '500',
          fontSize: bold ? 16 : 14,
        }}
      >
        {label}
      </Text>
      <Text style={{ color: colors.text, fontWeight: bold ? '800' : '600', fontSize: bold ? 16 : 14 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  headTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  thanks: { alignItems: 'center', marginBottom: 18 },
  thanksIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  thanksTitle: { color: colors.text, fontSize: 24, fontWeight: '800' },
  thanksSub: { color: colors.textDim, textAlign: 'center', marginTop: 4, lineHeight: 20 },
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 16, ...shadow },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '800', flexShrink: 1 },
  demo: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotNow: { shadowColor: colors.accent, shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  lineV: { width: 2, flex: 1, minHeight: 18 },
  stage: { color: colors.text, fontWeight: '700', fontSize: 15 },
  stageTime: { color: colors.textDim, fontSize: 12, marginTop: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  itemName: { color: colors.text, fontWeight: '700' },
  itemMeta: { color: colors.textDim, fontSize: 13 },
  itemPrice: { color: colors.text, fontWeight: '800' },
  hint: { color: colors.textMuted, fontSize: 12, textAlign: 'center' },
});
