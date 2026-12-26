import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Product } from '../lib/data';
import { useShop } from '../lib/store';
import { colors, money, shadow } from '../lib/theme';
import { ProductArt } from './ui';
import { FadeIn } from './Motion';

export function ProductCard({ p, width, index = 0 }: { p: Product; width?: number; index?: number }) {
  const { wishlist, toggleWish } = useShop();
  const fav = wishlist.includes(p.id);
  const off = p.was ? Math.round((1 - p.price / p.was) * 100) : 0;
  return (
    <FadeIn index={index} style={width ? undefined : { flex: 1 }}>
      <Pressable
        onPress={() => router.push(`/product/${p.id}`)}
        style={[styles.card, width ? { width } : { flex: 1 }]}
        accessibilityLabel={`Open ${p.name}`}
      >
        <View>
          <ProductArt b={p} height={150} radius={16} iconSize={46} />
          <Pressable
            onPress={() => toggleWish(p.id)}
            hitSlop={8}
            style={styles.heart}
            accessibilityLabel={fav ? `Remove ${p.name} from wishlist` : `Save ${p.name}`}
          >
            <Ionicons name={fav ? 'heart' : 'heart-outline'} size={16} color={fav ? colors.coral : colors.text} />
          </Pressable>
          {off ? (
            <View style={[styles.badge, { backgroundColor: colors.coral }]}>
              <Text style={styles.badgeText}>-{off}%</Text>
            </View>
          ) : p.isNew ? (
            <View style={[styles.badge, { backgroundColor: colors.accent }]}>
              <Text style={styles.badgeText}>New</Text>
            </View>
          ) : null}
        </View>
        <View style={{ paddingHorizontal: 4, paddingTop: 10, paddingBottom: 4, gap: 2 }}>
          <Text style={styles.brand} numberOfLines={1}>
            {p.brand}
          </Text>
          <Text style={styles.name} numberOfLines={2}>
            {p.name}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
            <Text style={styles.price}>{money(p.price)}</Text>
            {p.was ? <Text style={styles.was}>{money(p.was)}</Text> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <Ionicons name="star" size={11} color={colors.gold} />
            <Text style={styles.rating}>
              {p.rating.toFixed(1)} ({p.reviewCount})
            </Text>
          </View>
        </View>
      </Pressable>
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 6, ...shadow },
  heart: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: { position: 'absolute', top: 8, left: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  brand: { color: colors.textMuted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  name: { color: colors.text, fontSize: 14, fontWeight: '700', minHeight: 36 },
  price: { color: colors.text, fontSize: 15, fontWeight: '800' },
  was: { color: colors.textMuted, fontSize: 12, textDecorationLine: 'line-through' },
  rating: { color: colors.textDim, fontSize: 11 },
});
