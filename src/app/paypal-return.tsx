// The phone apps come back here from the PayPal page (cove://paypal-return?order=..&ref=..).
// The payment is checked with the web preview's server, then the order is placed as usual.
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/ui';
import { useAccount } from '../lib/account';
import { failureText } from '../lib/api';
import { checkPayment, isOrderId, usdFromJmd, verifyUrl } from '../lib/paypal';
import { clearPending, loadPending, pendingFor } from '../lib/paypalCheckout';
import { priceCart, useShop } from '../lib/store';
import { colors } from '../lib/theme';

export default function PaypalReturn() {
  const { order, ref } = useLocalSearchParams<{ order?: string; ref?: string }>();
  const { cart, promo, placeOrder, clearBag } = useShop();
  const { payOrder } = useAccount();
  const [error, setError] = useState('');
  const started = useRef(false);
  const shop = useRef({ cart, promo, placeOrder, clearBag, payOrder });
  useEffect(() => {
    shop.current = { cart, promo, placeOrder, clearBag, payOrder };
  });
  const showOrder = (id: string) => {
    if (router.canDismiss()) router.dismissAll();
    router.replace({ pathname: '/order/[id]', params: { id, fresh: '1' } });
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const pending = pendingFor(await loadPending(), ref);
      if (!pending || !isOrderId(order)) {
        throw new Error("This PayPal payment doesn't match a checkout on this phone. Nothing was ordered.");
      }
      const s = shop.current;
      if (pending.serverOrderId) {
        // Signed in: the order waits on the shop's server, which checks the payment with PayPal.
        const paid = await s.payOrder(pending.serverOrderId, order);
        await clearPending();
        s.clearBag();
        return showOrder(paid.id);
      }
      const total = priceCart(s.cart, s.promo, pending.deliveryId).total;
      if (total !== pending.total || usdFromJmd(total) !== pending.usd) {
        throw new Error('Your bag changed while PayPal was open. Nothing was ordered.');
      }
      const check = await checkPayment(
        { orderId: order, usd: pending.usd, ref: pending.ref },
        { url: verifyUrl(Platform.OS) },
      );
      if (!check.ok) throw new Error(`PayPal didn't confirm this payment (${check.reason}). Nothing was ordered.`);
      const placed = await s.placeOrder(pending.deliveryId, 'paypal', {
        orderId: order,
        usd: pending.usd,
        checked: check.checked,
      });
      await clearPending();
      showOrder(placed.id);
    })().catch((e) => setError(failureText(e)));
  }, [order, ref]);

  return (
    <View style={styles.page}>
      {error ? (
        <>
          <Ionicons name="alert-circle-outline" size={40} color={colors.danger} />
          <Text style={styles.text} accessibilityLiveRegion="polite">
            {error}
          </Text>
          <Button title="Back to checkout" variant="ghost" onPress={() => router.replace('/checkout')} />
        </>
      ) : (
        <>
          <ActivityIndicator accessibilityLabel="Checking your PayPal payment" color={colors.accent} />
          <Text style={styles.text}>Checking your PayPal test payment…</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, backgroundColor: colors.bg },
  text: { color: colors.text, fontSize: 15, textAlign: 'center', lineHeight: 21, maxWidth: 360 },
});
