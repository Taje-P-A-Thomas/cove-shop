import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton } from '../components/ui';
import { DELIVERY, type DeliveryId } from '../lib/data';
import { goBack } from '../lib/nav';
import { priceCart, useShop, type Address, type Order } from '../lib/store';
import { colors, money, shadow } from '../lib/theme';

const PAY: { id: Order['method']; label: string; sub: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'visa', label: 'Visa •••• 4242', sub: 'Demo card', icon: 'card' },
  { id: 'mc', label: 'Mastercard •••• 5454', sub: 'Demo card', icon: 'card-outline' },
  { id: 'cod', label: 'Cash on delivery', sub: 'Pay the driver or at pickup', icon: 'cash-outline' },
];
const FIELDS: { key: keyof Address; label: string; half?: boolean }[] = [
  { key: 'name', label: 'Full name' },
  { key: 'phone', label: 'Phone' },
  { key: 'line1', label: 'Street address' },
  { key: 'area', label: 'Area', half: true },
  { key: 'parish', label: 'Parish', half: true },
];

export default function Checkout() {
  const insets = useSafeAreaInsets();
  const { cart, promo, address, setAddress, placeOrder } = useShop();
  const [delivery, setDelivery] = useState<DeliveryId>('standard');
  const [method, setMethod] = useState<Order['method']>('visa');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Address>(address);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!cart.length && !busy) return <Redirect href="/cart" />;
  const t = priceCart(cart, promo, delivery);
  const addrOk = FIELDS.every((f) => draft[f.key].trim().length > 1);

  const saveAddr = () => {
    if (!addrOk) return;
    setAddress(draft);
    setEditing(false);
  };
  const place = async () => {
    if (editing) {
      if (!addrOk) {
        setError('Fill in every address field first.');
        return;
      }
      setAddress(draft);
      setEditing(false);
    }
    setBusy(true);
    setError('');
    try {
      await new Promise((r) => setTimeout(r, method === 'cod' ? 600 : 1500));
      const order = await placeOrder(delivery, method);
      if (router.canDismiss()) router.dismissAll();
      router.replace({ pathname: '/order/[id]', params: { id: order.id, fresh: '1' } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <IconButton icon="chevron-back" label="Back" onPress={goBack} />
        <Text style={styles.headTitle}>Checkout</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 170 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Delivery</Text>
        <View style={{ gap: 10 }}>
          {DELIVERY.map((d) => {
            const on = delivery === d.id;
            const fee = priceCart(cart, promo, d.id).delivery;
            return (
              <Pressable
                key={d.id}
                onPress={() => setDelivery(d.id)}
                style={[styles.option, on && styles.optionOn]}
                accessibilityLabel={d.name}
              >
                <Ionicons
                  name={d.id === 'pickup' ? 'storefront-outline' : d.id === 'express' ? 'flash-outline' : 'car-outline'}
                  size={22}
                  color={on ? colors.accent : colors.textDim}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.optTitle}>{d.name}</Text>
                  <Text style={styles.optSub}>{d.note}</Text>
                </View>
                <Text style={styles.optPrice}>{fee ? money(fee) : 'Free'}</Text>
              </Pressable>
            );
          })}
        </View>

        {delivery !== 'pickup' ? (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.label}>Deliver to</Text>
              {!editing ? (
                <Pressable
                  onPress={() => {
                    setDraft(address);
                    setEditing(true);
                  }}
                  hitSlop={8}
                >
                  <Text style={styles.link}>Change</Text>
                </Pressable>
              ) : null}
            </View>
            {editing ? (
              <View style={styles.card}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {FIELDS.map((f) => (
                    <View key={f.key} style={{ width: f.half ? '48%' : '100%' }}>
                      <Text style={styles.fieldLabel}>{f.label}</Text>
                      <TextInput
                        accessibilityLabel={f.label}
                        value={draft[f.key]}
                        onChangeText={(v) => setDraft({ ...draft, [f.key]: v })}
                        style={[styles.input, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
                        keyboardType={f.key === 'phone' ? 'phone-pad' : 'default'}
                      />
                    </View>
                  ))}
                </View>
                <Button
                  title="Save address"
                  onPress={saveAddr}
                  disabled={!addrOk}
                  style={{ marginTop: 12, paddingVertical: 12 }}
                />
              </View>
            ) : (
              <View style={[styles.card, { flexDirection: 'row', gap: 12 }]}>
                <Ionicons name="location" size={20} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.optTitle}>{address.name}</Text>
                  <Text style={styles.optSub}>
                    {address.line1}, {address.area}, {address.parish}
                  </Text>
                  <Text style={styles.optSub}>{address.phone}</Text>
                </View>
              </View>
            )}
          </>
        ) : (
          <View style={[styles.card, { flexDirection: 'row', gap: 12, marginTop: 14 }]}>
            <Ionicons name="storefront" size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.optTitle}>Cove Store, New Kingston</Text>
              <Text style={styles.optSub}>We'll let you know when it's ready. Bring your order number.</Text>
            </View>
          </View>
        )}

        <Text style={styles.label}>Payment</Text>
        <View style={{ gap: 10 }}>
          {PAY.map((m) => {
            const on = method === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => setMethod(m.id)}
                style={[styles.option, on && styles.optionOn]}
                accessibilityLabel={m.label}
              >
                <Ionicons name={m.icon} size={22} color={on ? colors.accent : colors.textDim} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.optTitle}>{m.label}</Text>
                  <Text style={styles.optSub}>{m.sub}</Text>
                </View>
                <View style={[styles.radio, on && { borderColor: colors.accent }]}>
                  {on ? <View style={styles.radioDot} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={18} color={colors.textDim} />
          <Text style={styles.noteText}>Demo checkout. No card details are collected and no money moves.</Text>
        </View>

        <View style={[styles.card, { marginTop: 18 }]}>
          <Row label={`Items (${t.count})`} value={money(t.subtotal)} />
          {t.discount ? <Row label={`Code ${promo}`} value={`-${money(t.discount)}`} color={colors.accent} /> : null}
          <Row label="Delivery" value={t.delivery ? money(t.delivery) : 'Free'} />
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 8 }} />
          <Row label="Total" value={money(t.total)} bold />
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]}>
        <Button
          title={
            busy ? 'Placing order…' : method === 'cod' ? `Place order · ${money(t.total)}` : `Pay ${money(t.total)}`
          }
          icon={busy ? undefined : 'lock-closed'}
          onPress={place}
          loading={busy}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function Row({ label, value, bold, color }: { label: string; value: string; bold?: boolean; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 3 }}>
      <Text
        style={{
          color: color || (bold ? colors.text : colors.textDim),
          fontSize: bold ? 17 : 14,
          fontWeight: bold ? '800' : '500',
        }}
      >
        {label}
      </Text>
      <Text style={{ color: color || colors.text, fontSize: bold ? 17 : 14, fontWeight: bold ? '800' : '600' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  headTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  label: {
    color: colors.textDim,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 22,
    marginBottom: 10,
  },
  link: { color: colors.accent, fontWeight: '800', marginTop: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 19,
    padding: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  optionOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  optTitle: { color: colors.text, fontWeight: '700', fontSize: 15 },
  optSub: { color: colors.textDim, fontSize: 13, marginTop: 1 },
  optPrice: { color: colors.text, fontWeight: '800' },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, ...shadow },
  fieldLabel: { color: colors.textDim, fontSize: 12, fontWeight: '600', marginBottom: 4 },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 15,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  note: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.surface2,
    borderRadius: 17,
    padding: 12,
    marginTop: 12,
  },
  noteText: { flex: 1, color: colors.textDim, fontSize: 13, lineHeight: 18 },
  error: { color: colors.coral, marginTop: 12, textAlign: 'center' },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
