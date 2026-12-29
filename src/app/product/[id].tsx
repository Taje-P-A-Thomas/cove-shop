import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProductCard } from '../../components/ProductCard';
import { Button, IconButton, ProductArt, Section } from '../../components/ui';
import { byId, FREE_SHIP_OVER, products } from '../../lib/data';
import { goBack } from '../../lib/nav';
import { useShop } from '../../lib/store';
import { colors, money } from '../../lib/theme';

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { add, wishlist, toggleWish, viewed, cart } = useShop();
  const p = byId(id);
  const [color, setColor] = useState(p?.colors?.[0]?.name);
  const [size, setSize] = useState<string | undefined>(undefined);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);

  useEffect(() => {
    if (p) viewed(p.id);
  }, [p?.id]);
  useEffect(() => {
    setColor(p?.colors?.[0]?.name);
    setSize(undefined);
    setQty(1);
  }, [p?.id]);

  if (!p)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text>Product not found</Text>
      </View>
    );
  const fav = wishlist.includes(p.id);
  const off = p.was ? Math.round((1 - p.price / p.was) * 100) : 0;
  const related = products.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4);
  const inBag = cart.filter((l) => l.productId === p.id).reduce((a, l) => a + l.qty, 0);
  const swatch = p.colors?.find((c) => c.name === color);

  const soldOut = p.stock === 0;
  const addToBag = () => {
    if (soldOut) return;
    if (p.sizes && !size) {
      setSizeError(true);
      return;
    }
    add(p.id, { color, size, qty });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        <View>
          <ProductArt b={p} height={360 + insets.top} radius={0} iconSize={110} iconColor={swatch?.hex} />
          <View style={[styles.topBar, { top: insets.top + 8 }]}>
            <IconButton icon="chevron-back" label="Back" onPress={goBack} />
            <IconButton
              icon={fav ? 'heart' : 'heart-outline'}
              color={fav ? colors.coral : colors.text}
              label={fav ? 'Remove from wishlist' : 'Save to wishlist'}
              onPress={() => toggleWish(p.id)}
            />
          </View>
        </View>

        <View style={styles.body}>
          <Text style={styles.brand}>{p.brand}</Text>
          <Text style={styles.name}>{p.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
            <Text style={styles.price}>{money(p.price)}</Text>
            {p.was ? <Text style={styles.was}>{money(p.was)}</Text> : null}
            {off ? (
              <View style={styles.off}>
                <Text style={styles.offText}>Save {off}%</Text>
              </View>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
            <Text style={{ color: colors.gold, letterSpacing: 1 }}>
              {'★'.repeat(Math.round(p.rating))}
              <Text style={{ color: colors.border }}>{'★'.repeat(5 - Math.round(p.rating))}</Text>
            </Text>
            <Text style={styles.meta}>
              {p.rating.toFixed(1)} · {p.reviewCount} reviews
            </Text>
          </View>
          <Text style={[styles.stock, p.stock <= 5 && { color: p.stock ? colors.warning : colors.dangerText }]}>
            {p.stock === 0 ? 'Sold out for now' : p.stock <= 5 ? `Only ${p.stock} left` : 'In stock'} · free delivery
            over {money(FREE_SHIP_OVER)}
          </Text>

          {p.colors ? (
            <>
              <Text style={styles.label}>
                Colour: <Text style={{ color: colors.text }}>{color}</Text>
              </Text>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {p.colors.map((c) => (
                  <Pressable
                    key={c.name}
                    onPress={() => setColor(c.name)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: color === c.name }}
                    accessibilityLabel={`Colour ${c.name}`}
                    style={[styles.swatchRing, color === c.name && { borderColor: colors.text }]}
                  >
                    <View style={[styles.swatch, { backgroundColor: c.hex }]} />
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}

          {p.sizes ? (
            <>
              <Text style={[styles.label, sizeError && { color: colors.dangerText }]}>
                {sizeError ? 'Pick a size first' : 'Size'}
                {size ? <Text style={{ color: colors.text }}>: {size}</Text> : null}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {p.sizes.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => {
                      setSize(s);
                      setSizeError(false);
                    }}
                    accessibilityLabel={`Size ${s}`}
                    style={[
                      styles.size,
                      size === s && { backgroundColor: colors.text, borderColor: colors.text },
                      sizeError && !size && { borderColor: colors.danger },
                    ]}
                  >
                    <Text style={[styles.sizeText, size === s && { color: '#fff' }]}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}

          <Text style={styles.label}>Quantity</Text>
          <View style={styles.qty}>
            <Pressable onPress={() => setQty(Math.max(1, qty - 1))} style={styles.qtyBtn} accessibilityLabel="One less">
              <Ionicons name="remove" size={18} color={colors.text} />
            </Pressable>
            <Text style={styles.qtyText}>{qty}</Text>
            <Pressable
              onPress={() => setQty(Math.min(p.stock, qty + 1))}
              style={styles.qtyBtn}
              accessibilityLabel="One more"
            >
              <Ionicons name="add" size={18} color={colors.text} />
            </Pressable>
          </View>

          <Section title="About it">
            <Text style={styles.desc}>{p.description}</Text>
            <View style={{ gap: 6, marginTop: 10 }}>
              {p.details.map((d) => (
                <View key={d} style={{ flexDirection: 'row', gap: 8 }}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.accent} />
                  <Text style={styles.meta}>{d}</Text>
                </View>
              ))}
            </View>
          </Section>

          <Section title="Reviews">
            <View style={{ gap: 10 }}>
              {p.reviews.map((r, i) => (
                <View key={i} style={styles.review}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{r.name}</Text>
                    <Text style={{ color: colors.gold }}>{'★'.repeat(r.stars)}</Text>
                  </View>
                  <Text style={styles.desc}>{r.text}</Text>
                </View>
              ))}
            </View>
          </Section>

          {related.length ? (
            <Section title="You may also like">
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 12, paddingVertical: 4 }}
              >
                {related.map((x, i) => (
                  <ProductCard index={i} key={x.id} p={x} width={160} />
                ))}
              </ScrollView>
            </Section>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bottomPrice}>{money(p.price * qty)}</Text>
          <Text style={styles.meta}>
            {inBag
              ? `${inBag} already in your bag`
              : qty > 1
                ? `${qty} × ${money(p.price)}`
                : 'Free returns within 14 days'}
          </Text>
        </View>
        {inBag ? <IconButton icon="bag-handle" label="Go to bag" onPress={() => router.navigate('/cart')} /> : null}
        <Button
          title={soldOut ? 'Sold out' : 'Add to bag'}
          icon={soldOut ? undefined : 'bag-add'}
          onPress={addToBag}
          disabled={soldOut}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  swatchBig: {
    position: 'absolute',
    right: 24,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: '#fff',
  },
  body: {
    marginTop: -28,
    backgroundColor: colors.bg,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingHorizontal: 20,
    paddingTop: 22,
  },
  brand: { color: colors.accent, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  name: { color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 4 },
  price: { color: colors.text, fontSize: 24, fontWeight: '900' },
  was: { color: colors.textMuted, fontSize: 16, textDecorationLine: 'line-through' },
  off: { backgroundColor: colors.coralSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  offText: { color: colors.coral, fontWeight: '800', fontSize: 12 },
  meta: { color: colors.textDim, fontSize: 14 },
  stock: { color: colors.success, fontSize: 13, fontWeight: '700', marginTop: 8 },
  label: {
    color: colors.textDim,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 22,
    marginBottom: 10,
  },
  swatchRing: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  size: {
    minWidth: 52,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  sizeText: { color: colors.text, fontWeight: '800' },
  qty: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
  },
  qtyBtn: { padding: 12 },
  qtyText: { color: colors.text, fontWeight: '800', fontSize: 16, minWidth: 30, textAlign: 'center' },
  desc: { color: colors.textDim, fontSize: 15, lineHeight: 22 },
  review: {
    backgroundColor: colors.surface,
    borderRadius: 19,
    padding: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bottomPrice: { color: colors.text, fontSize: 18, fontWeight: '800' },
});
