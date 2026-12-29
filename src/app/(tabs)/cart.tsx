import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Note } from '../../components/CheckoutParts';
import { Button, ProductArt } from '../../components/ui';
import { useAccount } from '../../lib/account';
import { byId, PROMOS } from '../../lib/data';
import { priceCart, useShop } from '../../lib/store';
import { colors, money, shadow } from '../../lib/theme';
import { useServerQuote } from '../../lib/useServerQuote';

export default function Cart() {
  const insets = useSafeAreaInsets();
  const { cart, setQty, remove, promo, applyPromo, clearPromo } = useShop();
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const t = priceCart(cart, promo, 'standard');
  const { server } = useAccount();
  // The shop's server checks the bag against live stock, so a sold-out line shows before checkout.
  const { quote } = useServerQuote(cart, promo, 'standard', server !== 'offline');
  const stockProblems = quote?.problems ?? [];

  const apply = () => {
    const err = applyPromo(code);
    setCodeError(err || '');
    if (!err) setCode('');
  };

  if (!cart.length) {
    return (
      <View style={[styles.emptyWrap, { paddingTop: insets.top + 12 }]}>
        <Text style={[styles.title, { alignSelf: 'flex-start', paddingHorizontal: 20 }]}>Bag</Text>
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="bag-handle-outline" size={40} color={colors.accent} />
          </View>
          <Text style={styles.emptyTitle}>Your bag is empty</Text>
          <Text style={styles.emptyText}>Things you add will wait here until you check out.</Text>
          <Button title="Start shopping" onPress={() => router.navigate('/')} style={{ marginTop: 10 }} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 200 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>
          Bag <Text style={styles.count}>({t.count})</Text>
        </Text>

        <View style={styles.ship}>
          <Ionicons name={t.toFree ? 'car-outline' : 'checkmark-circle'} size={18} color={colors.accent} />
          <Text style={styles.shipText}>
            {t.toFree ? `Add ${money(t.toFree)} more for free delivery` : 'You get free delivery'}
          </Text>
        </View>
        <View style={styles.bar}>
          <View
            style={[
              styles.barFill,
              {
                width: `${Math.min(100, ((t.subtotal - t.discount) / (t.subtotal - t.discount + t.toFree || 1)) * 100)}%`,
              },
            ]}
          />
        </View>

        {stockProblems.length ? (
          <Note tone="warning" icon="alert-circle-outline" text={stockProblems.map((p) => p.message).join(' ')} />
        ) : null}

        <View style={{ gap: 12, marginTop: 16 }}>
          {cart.map((l) => {
            const p = byId(l.productId);
            if (!p) return null;
            return (
              <View key={l.key} style={styles.line}>
                <Pressable onPress={() => router.push(`/product/${p.id}`)}>
                  <ProductArt b={p} height={86} radius={14} iconSize={30} style={{ width: 86 }} />
                </Pressable>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.name} numberOfLines={2}>
                    {p.name}
                  </Text>
                  <Text style={styles.opts}>
                    {[l.color, l.size && `Size ${l.size}`].filter(Boolean).join(' · ') || p.brand}
                  </Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: 6,
                    }}
                  >
                    <View style={styles.qty}>
                      <Pressable
                        onPress={() => (l.qty === 1 ? remove(l.key) : setQty(l.key, l.qty - 1))}
                        style={styles.qtyBtn}
                        accessibilityLabel={`One less ${p.name}`}
                      >
                        <Ionicons
                          name={l.qty === 1 ? 'trash-outline' : 'remove'}
                          size={16}
                          color={l.qty === 1 ? colors.danger : colors.text}
                        />
                      </Pressable>
                      <Text style={styles.qtyText}>{l.qty}</Text>
                      <Pressable
                        onPress={() => setQty(l.key, l.qty + 1)}
                        style={styles.qtyBtn}
                        accessibilityLabel={`One more ${p.name}`}
                      >
                        <Ionicons name="add" size={16} color={colors.text} />
                      </Pressable>
                    </View>
                    <Text style={styles.price}>{money(p.price * l.qty)}</Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        <Text style={styles.label}>Promo code</Text>
        {promo ? (
          <View style={styles.applied}>
            <Ionicons name="pricetag" size={16} color={colors.accent} />
            <Text style={{ flex: 1, color: colors.accent, fontWeight: '800' }}>
              {promo} · {PROMOS[promo]?.label}
            </Text>
            <Pressable
              style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
              onPress={clearPromo}
              hitSlop={8}
              accessibilityLabel="Remove code"
            >
              <Ionicons name="close" size={18} color={colors.accent} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.promo}>
            <TextInput
              accessibilityLabel="Promo code"
              value={code}
              onChangeText={(v) => {
                setCode(v);
                setCodeError('');
              }}
              placeholder="Try COVE10"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
              style={[styles.promoInput, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
              onSubmitEditing={apply}
            />
            <Pressable
              onPress={apply}
              disabled={!code.trim()}
              style={[styles.applyBtn, !code.trim() && { opacity: 0.4 }]}
            >
              <Text style={styles.applyText}>Apply</Text>
            </Pressable>
          </View>
        )}
        {codeError ? <Text style={styles.error}>{codeError}</Text> : null}

        <View style={styles.summary}>
          <Row label="Subtotal" value={money(t.subtotal)} />

          {t.discount ? <Row label={`Code ${promo}`} value={`-${money(t.discount)}`} color={colors.accent} /> : null}
          <Row label="Delivery (standard)" value={t.delivery ? money(t.delivery) : 'Free'} />
          <View style={styles.sep} />
          <Row label="Total" value={money(t.total)} bold />
          {t.savings ? (
            <Text style={styles.saved}>You're saving {money(t.savings + t.discount)} on this order</Text>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.bottom]}>
        <Button title={`Checkout · ${money(t.total)}`} icon="lock-closed" onPress={() => router.push('/checkout')} />
      </View>
    </View>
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
  title: { color: colors.text, fontSize: 30, fontWeight: '800', marginBottom: 14 },
  count: { color: colors.textMuted, fontSize: 22 },
  ship: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shipText: { color: colors.text, fontWeight: '700' },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.surface2, marginTop: 8, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  line: { flexDirection: 'row', gap: 12, backgroundColor: colors.surface, borderRadius: 22, padding: 10, ...shadow },
  name: { color: colors.text, fontWeight: '700', fontSize: 15 },
  opts: { color: colors.textDim, fontSize: 13 },
  qty: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface2, borderRadius: 14 },
  qtyBtn: { padding: 8 },
  qtyText: { color: colors.text, fontWeight: '800', minWidth: 22, textAlign: 'center' },
  price: { color: colors.text, fontWeight: '800', fontSize: 15 },
  label: {
    color: colors.textDim,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 24,
    marginBottom: 10,
  },
  promo: { flexDirection: 'row', gap: 8 },
  promoInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  applyBtn: { backgroundColor: colors.text, borderRadius: 17, paddingHorizontal: 18, justifyContent: 'center' },
  applyText: { color: '#fff', fontWeight: '800' },
  applied: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.accentSoft,
    borderRadius: 17,
    padding: 14,
  },
  error: { color: colors.dangerText, marginTop: 8, fontSize: 13 },
  summary: { backgroundColor: colors.surface, borderRadius: 22, padding: 16, marginTop: 20, ...shadow },
  saved: { color: colors.success, fontWeight: '700', fontSize: 13, textAlign: 'right', marginTop: 4 },
  sep: { height: 1, backgroundColor: colors.border, marginVertical: 8 },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  emptyWrap: { flex: 1, backgroundColor: colors.bg },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 30 },
  emptyIcon: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  emptyText: { color: colors.textDim, textAlign: 'center' },
});
