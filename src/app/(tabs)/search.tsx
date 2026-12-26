import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProductCard } from '../../components/ProductCard';
import { categories, products, type CategoryId } from '../../lib/data';
import { colors } from '../../lib/theme';

const SORTS = [
  { id: 'popular', label: 'Popular' },
  { id: 'low', label: 'Price: low' },
  { id: 'high', label: 'Price: high' },
  { id: 'rating', label: 'Top rated' },
] as const;
type Sort = (typeof SORTS)[number]['id'];
const PRICES = [
  { id: 'any', label: 'Any price', max: Infinity },
  { id: 'u5', label: 'Under J$5k', max: 5000 },
  { id: 'u10', label: 'Under J$10k', max: 10000 },
] as const;

/** A filter chip; defined once here so it isn't recreated on every render. */
const Chip = ({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} style={[styles.chip, on && { backgroundColor: colors.text, borderColor: colors.text }]}>
    <Text style={[styles.chipText, on && { color: '#fff' }]}>{label}</Text>
  </Pressable>
);

export default function Search() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ cat?: string; sale?: string }>();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<CategoryId | null>((params.cat as CategoryId) || null);
  const [sale, setSale] = useState(params.sale === '1');
  const [sort, setSort] = useState<Sort>('popular');
  const [price, setPrice] = useState<(typeof PRICES)[number]['id']>('any');

  useEffect(() => {
    if (params.cat) setCat(params.cat as CategoryId);
  }, [params.cat]);
  useEffect(() => {
    if (params.sale) setSale(params.sale === '1');
  }, [params.sale]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const max = PRICES.find((p) => p.id === price)!.max;
    const out = products.filter(
      (p) =>
        (!cat || p.category === cat) &&
        (!sale || p.was) &&
        p.price <= max &&
        (!needle ||
          [p.name, p.brand, p.description, ...(p.colors?.map((c) => c.name) || [])].some((t) =>
            t.toLowerCase().includes(needle),
          )),
    );
    return out.sort((a, b) =>
      sort === 'low'
        ? a.price - b.price
        : sort === 'high'
          ? b.price - a.price
          : sort === 'rating'
            ? b.rating - a.rating
            : b.reviewCount - a.reviewCount,
    );
  }, [q, cat, sale, sort, price]);

  const rows: (typeof products)[] = [];
  for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 12 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <Text style={styles.title}>Search</Text>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            accessibilityLabel="Search products"
            value={q}
            onChangeText={setQ}
            placeholder="Linen, speaker, sunscreen…"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
            returnKeyType="search"
          />
          {q ? (
            <Pressable
              style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
              onPress={() => setQ('')}
              hitSlop={8}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        style={{ flexGrow: 0 }}
      >
        <Chip on={!cat} label="All" onPress={() => setCat(null)} />
        {categories.map((c) => (
          <Chip key={c.id} on={cat === c.id} label={c.name} onPress={() => setCat(cat === c.id ? null : c.id)} />
        ))}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.chips, { paddingTop: 0 }]}
        style={{ flexGrow: 0 }}
      >
        <Chip on={sale} label="On sale" onPress={() => setSale(!sale)} />
        {PRICES.slice(1).map((p) => (
          <Chip
            key={p.id}
            on={price === p.id}
            label={p.label}
            onPress={() => setPrice(price === p.id ? 'any' : p.id)}
          />
        ))}
        <View style={styles.divider} />
        {SORTS.map((s) => (
          <Chip key={s.id} on={sort === s.id} label={s.label} onPress={() => setSort(s.id)} />
        ))}
      </ScrollView>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, gap: 12 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.count}>
          {list.length} item{list.length === 1 ? '' : 's'}
        </Text>
        {rows.map((r, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
            {r.map((p, i) => (
              <ProductCard index={i} key={p.id} p={p} />
            ))}
            {r.length === 1 ? <View style={{ flex: 1 }} /> : null}
          </View>
        ))}
        {list.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="search-outline" size={30} color={colors.textMuted} />
            <Text style={styles.emptyText}>Nothing matches those filters. Try fewer filters or another word.</Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 30, fontWeight: '800', marginBottom: 12 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: 19,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: { flex: 1, color: colors.text, fontSize: 15, paddingVertical: 13 },
  chips: { paddingHorizontal: 20, gap: 8, paddingVertical: 12, alignItems: 'center' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { color: colors.text, fontWeight: '700', fontSize: 13 },
  divider: { width: 1, height: 22, backgroundColor: colors.border, marginHorizontal: 4 },
  count: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  empty: { alignItems: 'center', gap: 10, padding: 30 },
  emptyText: { color: colors.textDim, textAlign: 'center' },
});
