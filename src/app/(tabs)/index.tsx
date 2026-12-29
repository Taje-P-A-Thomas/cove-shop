import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProductCard } from '../../components/ProductCard';
import { Section, type IconName } from '../../components/ui';
import { byId, categories, FREE_SHIP_OVER, products } from '../../lib/data';
import { useAllOrders } from '../../lib/account';
import { isActive, stageOf, stagesFor, statusText } from '../../lib/orderView';
import { useShop } from '../../lib/store';
import { colors, money, shadow } from '../../lib/theme';
import { Image as RNImage } from 'react-native';

export default function Shop() {
  const insets = useSafeAreaInsets();
  const { wishlist, recent, now } = useShop();
  const orders = useAllOrders();
  const deals = products.filter((p) => p.was);
  // The banner's figure comes from the real sale prices, so it can't drift from the products.
  const bestPct = Math.max(0, ...deals.map((p) => Math.floor((1 - p.price / (p.was || p.price)) * 100)));
  const fresh = products.filter((p) => p.isNew);
  const popular = [...products].sort((a, b) => b.reviewCount - a.reviewCount).slice(0, 6);
  const active = orders.find((o) => isActive(o, now));
  const saved = wishlist.map(byId).filter(Boolean);
  const seen = recent.map(byId).filter(Boolean);

  const rail = (items: typeof products) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 20, gap: 12, paddingVertical: 4 }}
    >
      {items.map((p, i) => (
        <ProductCard index={i} key={p.id} p={p} width={168} />
      ))}
    </ScrollView>
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 120 }}
    >
      <View style={styles.top}>
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <RNImage
              source={require('../../../assets/logo.png')}
              style={{ width: 32, height: 32, borderRadius: 9 }}
              accessibilityLabel="Cove logo"
            />
            <Text style={styles.logo}>cove</Text>
          </View>
          <Text style={styles.sub}>Island-made goods, delivered</Text>
        </View>
        <Pressable onPress={() => router.navigate('/search')} style={styles.searchBtn} accessibilityLabel="Search">
          <Ionicons name="search" size={20} color={colors.text} />
        </Pressable>
      </View>

      <View style={{ paddingHorizontal: 20 }}>
        <LinearGradient colors={['#0F766E', '#14B8A6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroBlob} />
          <Text style={styles.heroKicker}>Holiday sale</Text>
          <Text style={styles.heroTitle}>
            Up to {bestPct}% off{'\n'}island favourites
          </Text>
          <Text style={styles.heroText}>
            Use code COVE10 for another 10% off. Free delivery over {money(FREE_SHIP_OVER)}.
          </Text>
          <Pressable
            onPress={() => router.navigate({ pathname: '/search', params: { sale: '1' } })}
            style={styles.heroBtn}
          >
            <Text style={styles.heroBtnText}>Shop the sale</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.accent} />
          </Pressable>
        </LinearGradient>

        {active ? (
          <Pressable onPress={() => router.push(`/order/${active.id}`)} style={styles.track}>
            <View style={styles.trackIcon}>
              <Ionicons
                name={stagesFor(active)[stageOf(active, now)].icon as IconName}
                size={20}
                color={colors.accent}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.trackTitle}>{statusText(active, now)}</Text>
              <Text style={styles.trackSub}>Order {active.number} · tap to track</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 14, paddingVertical: 20 }}
      >
        {categories.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => router.navigate({ pathname: '/search', params: { cat: c.id } })}
            style={styles.cat}
          >
            <View style={styles.catIcon}>
              <Ionicons name={c.icon as IconName} size={24} color={colors.accent} />
            </View>
            <Text style={styles.catText}>{c.name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: 20 }}>
        <Section
          title="On sale now"
          right={
            <Text style={styles.link} onPress={() => router.navigate({ pathname: '/search', params: { sale: '1' } })}>
              See all
            </Text>
          }
        >
          <View />
        </Section>
      </View>
      {rail(deals)}
      <View style={{ paddingHorizontal: 20 }}>
        <Section title="Just in">
          <View />
        </Section>
      </View>
      {rail(fresh)}
      <View style={{ paddingHorizontal: 20 }}>
        <Section title="Most loved">
          <View />
        </Section>
      </View>
      {rail(popular)}
      {saved.length ? (
        <>
          <View style={{ paddingHorizontal: 20 }}>
            <Section title="Your wishlist">
              <View />
            </Section>
          </View>
          {rail(saved as typeof products)}
        </>
      ) : null}
      {seen.length ? (
        <>
          <View style={{ paddingHorizontal: 20 }}>
            <Section title="Recently viewed">
              <View />
            </Section>
          </View>
          {rail(seen as typeof products)}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  logo: { color: colors.accent, fontSize: 34, fontWeight: '900', letterSpacing: -1 },
  sub: { color: colors.textDim, fontSize: 13, marginTop: -2 },
  searchBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  hero: { borderRadius: 29, padding: 20, overflow: 'hidden' },
  heroBlob: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255,255,255,0.12)',
    right: -60,
    top: -80,
  },
  heroKicker: { color: '#CCFBF1', fontWeight: '800', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 },
  heroTitle: { color: '#fff', fontSize: 26, fontWeight: '900', marginTop: 6, lineHeight: 31 },
  heroText: { color: '#E6FFFA', fontSize: 13, marginTop: 8, lineHeight: 18, maxWidth: 280 },
  heroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 17,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 14,
  },
  heroBtnText: { color: colors.accent, fontWeight: '800' },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 14,
    marginTop: 14,
    ...shadow,
  },
  trackIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackTitle: { color: colors.text, fontWeight: '800', fontSize: 15 },
  trackSub: { color: colors.textDim, fontSize: 12 },
  cat: { alignItems: 'center', gap: 6, width: 70 },
  catIcon: {
    width: 62,
    height: 62,
    borderRadius: 26,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  catText: { color: colors.text, fontSize: 12, fontWeight: '700' },
  link: { color: colors.accent, fontWeight: '700' },
});
