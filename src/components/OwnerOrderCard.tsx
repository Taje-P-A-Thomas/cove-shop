// One order in the shop owner view: who and what, where it's up to, and the button for its next step.
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import type { ApiOrder } from '../lib/apiTypes';
import { DELIVERY } from '../lib/data';
import { nextStage, statusLabel, type StageKey } from '../lib/stages';
import { colors, money, shadow } from '../lib/theme';
import { Button } from './ui';

const ACTION: Record<StageKey, string> = {
  placed: 'Mark placed',
  packed: 'Mark packed',
  out: 'Send out for delivery',
  delivered: 'Mark delivered',
  ready: 'Mark ready to collect',
  collected: 'Mark collected',
};

const PAYMENT: Record<ApiOrder['payment'], string> = {
  awaiting: 'Waiting for PayPal',
  paid: 'PayPal sandbox, checked',
  unchecked: 'PayPal sandbox, not server-checked',
  demo: 'Demo card',
  on_delivery: 'Pay on delivery',
  refunded: 'Refunded',
};

export function OwnerOrderCard({
  order,
  busy,
  onAdvance,
}: {
  order: ApiOrder;
  busy: boolean;
  onAdvance: (status: StageKey) => void;
}) {
  const next = nextStage(order.deliveryId, order.status);
  const delivery = DELIVERY.find((d) => d.id === order.deliveryId);
  const items = order.lines.map((l) => `${l.qty} × ${l.name}${l.size ? ` (${l.size})` : ''}`).join(', ');
  const placed = order.placedAt ? new Date(order.placedAt) : null;
  return (
    <View
      style={styles.card}
      accessibilityLabel={`Order ${order.number}, ${statusLabel(order.deliveryId, order.status)}`}
    >
      <View style={styles.row}>
        <Text style={styles.num}>{order.number}</Text>
        <View style={[styles.chip, order.status === 'placed' && styles.chipNew]}>
          <Text style={[styles.chipText, order.status === 'placed' && { color: colors.warning }]}>
            {statusLabel(order.deliveryId, order.status)}
          </Text>
        </View>
      </View>
      <Text style={styles.meta}>
        {order.customer?.name || order.address?.name || 'Customer'}
        {placed
          ? ` · ${placed.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
          : ''}
      </Text>
      <Text style={styles.items} numberOfLines={3}>
        {items}
      </Text>
      <View style={styles.facts}>
        <Fact icon={order.deliveryId === 'pickup' ? 'storefront-outline' : 'car-outline'} text={delivery?.name ?? ''} />
        <Fact icon="cash-outline" text={`${money(order.total)} · ${PAYMENT[order.payment]}`} />
        {order.address ? (
          <Fact
            icon="location-outline"
            text={`${order.address.line1}, ${order.address.area}, ${order.address.parish}`}
          />
        ) : null}
        {order.autoAdvance ? <Fact icon="bicycle-outline" text="Demo courier moves it if you don't" /> : null}
      </View>
      {next ? (
        <Button
          title={ACTION[next]}
          icon="arrow-forward-circle-outline"
          onPress={() => onAdvance(next)}
          loading={busy}
        />
      ) : null}
    </View>
  );
}

function Fact({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={15} color={colors.textDim} />
      <Text style={styles.factText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, gap: 6, ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  num: { color: colors.text, fontSize: 16, fontWeight: '800' },
  chip: { backgroundColor: colors.accentSoft, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 3 },
  chipNew: { backgroundColor: colors.warningSoft },
  chipText: { color: colors.accent, fontWeight: '800', fontSize: 12 },
  meta: { color: colors.textDim, fontSize: 13 },
  items: { color: colors.text, fontSize: 14, lineHeight: 20 },
  facts: { gap: 4, marginVertical: 4 },
  fact: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  factText: { color: colors.textDim, fontSize: 13, flex: 1 },
});
