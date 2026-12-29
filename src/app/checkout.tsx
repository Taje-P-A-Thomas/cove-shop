import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddressCard, addressComplete, ChoiceRow, checkoutStyles, Note, TotalRow } from '../components/CheckoutParts';
import PayPalButtons from '../components/PayPalButtons';
import { Button, IconButton, type IconName } from '../components/ui';
import { useAccount } from '../lib/account';
import { ApiFailure, failureText, type NewOrder } from '../lib/api';
import { DELIVERY, type DeliveryId } from '../lib/data';
import { goBack } from '../lib/nav';
import {
  checkoutPageUrl,
  checkPayment,
  newPaymentRef,
  RETURN_PATH,
  rateText,
  TEST_NOTE,
  usdFromJmd,
  usdText,
  verifyUrl,
} from '../lib/paypal';
import { savePending, usePaypalAvailable } from '../lib/paypalCheckout';
import { priceCart, useShop } from '../lib/store';
import { colors, money } from '../lib/theme';
import type { Address, Order } from '../lib/types';
import { bagLines, useServerQuote } from '../lib/useServerQuote';

const PAY: { id: Order['method']; label: string; sub: string; icon: IconName }[] = [
  { id: 'visa', label: 'Visa •••• 4242', sub: 'Demo card', icon: 'card' },
  { id: 'mc', label: 'Mastercard •••• 5454', sub: 'Demo card', icon: 'card-outline' },
  { id: 'cod', label: 'Cash on delivery', sub: 'Pay the driver or at pickup', icon: 'cash-outline' },
];
const PAYPAL: (typeof PAY)[number] = {
  id: 'paypal',
  label: 'Pay with PayPal (test sandbox)',
  sub: 'Sandbox test account only · no real money',
  icon: 'logo-paypal',
};
const DELIVERY_ICON: Record<DeliveryId, IconName> = {
  standard: 'car-outline',
  express: 'flash-outline',
  pickup: 'storefront-outline',
};
const s = checkoutStyles;

export default function Checkout() {
  const insets = useSafeAreaInsets();
  const { cart, promo, address, setAddress, placeOrder, clearBag, say } = useShop();
  const account = useAccount();
  const [delivery, setDelivery] = useState<DeliveryId>('standard');
  const [method, setMethod] = useState<Order['method']>('visa');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Address>(address);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const paypalOn = usePaypalAvailable();
  const [paymentRef, setPaymentRef] = useState(() => newPaymentRef());
  // The server order waiting for this bag's PayPal payment, reused while the bag stays the same.
  const awaiting = useRef<{ key: string; order: Order } | null>(null);

  const serverMode = !!account.user && account.server !== 'offline';
  const { quote, problem } = useServerQuote(cart, promo, delivery, account.server !== 'offline');

  if (!cart.length && !busy) return <Redirect href="/cart" />;
  const t = quote ?? priceCart(cart, promo, delivery);
  const usd = quote?.usd ?? usdFromJmd(t.total);
  const stockProblems = quote?.problems ?? [];
  const methods = paypalOn ? [...PAY, PAYPAL] : PAY;
  const payingPaypal = paypalOn && method === 'paypal';
  // On the web PayPal's own buttons sit in the page, in place of the Pay button.
  const paypalInPage = payingPaypal && Platform.OS === 'web' && !busy;

  // The address to send: the one being edited (saved first) or the saved one. Null when incomplete.
  const commitAddress = (): Address | null => {
    if (!editing) return address;
    if (!addressComplete(draft)) {
      setError('Fill in every address field first.');
      return null;
    }
    setAddress(draft);
    setEditing(false);
    return draft;
  };
  const orderBody = (m: Order['method'], addr: Address): NewOrder => ({
    lines: bagLines(cart),
    promo,
    deliveryId: delivery,
    method: m,
    address: delivery === 'pickup' ? undefined : addr,
    expectedTotal: t.total,
  });
  const showOrder = (id: string) => {
    if (router.canDismiss()) router.dismissAll();
    router.replace({ pathname: '/order/[id]', params: { id, fresh: '1' } });
  };
  const offline = (e: unknown) => e instanceof ApiFailure && e.offline;

  // Signed in: the server PayPal order for this bag (made once, then reused). Null means use the phone.
  const serverPaypalOrder = async (addr: Address) => {
    if (!serverMode) return null;
    const body = orderBody('paypal', addr);
    const key = JSON.stringify(body);
    if (awaiting.current?.key === key) return awaiting.current.order;
    const stale = awaiting.current;
    if (stale) account.cancelOrder(stale.order.id).catch(() => {});
    try {
      const order = await account.placeOrder(body);
      awaiting.current = { key, order };
      return order;
    } catch (e) {
      if (offline(e)) return null;
      throw e;
    }
  };

  // Web: runs before PayPal opens. Tells the buttons which amount and reference to charge.
  const beforePaypal = async () => {
    const addr = commitAddress();
    if (!addr) return false;
    try {
      const order = await serverPaypalOrder(addr);
      return order?.server?.usd && order.server.paymentRef
        ? { usd: order.server.usd, ref: order.server.paymentRef }
        : true;
    } catch (e) {
      setError(failureText(e));
      return false;
    }
  };
  // Web: PayPal's buttons have captured the payment; the server checks it, then the order counts.
  const paidWithPaypal = async (orderId: string, paidUsd: number, ref: string) => {
    setBusy(true);
    setError('');
    try {
      const server = awaiting.current?.order;
      if (server && server.server?.paymentRef === ref) {
        const paid = await account.payOrder(server.id, orderId);
        awaiting.current = null;
        clearBag();
        showOrder(paid.id);
        return;
      }
      if (paidUsd !== usd) throw new Error('Your total changed while PayPal was open. Nothing was ordered.');
      const check = await checkPayment({ orderId, usd: paidUsd, ref }, { url: verifyUrl(Platform.OS) });
      if (!check.ok) throw new Error(`PayPal didn't confirm this payment (${check.reason}). Nothing was ordered.`);
      const order = await placeOrder(delivery, 'paypal', { orderId, usd: paidUsd, checked: check.checked });
      showOrder(order.id);
    } catch (e) {
      setError(failureText(e));
      setPaymentRef(newPaymentRef());
      setBusy(false);
    }
  };
  // Phone: PayPal runs on the web preview's page in the browser, which sends the buyer back here.
  const openPaypal = async () => {
    const addr = commitAddress();
    if (!addr) return;
    setError('');
    setBusy(true);
    try {
      const server = await serverPaypalOrder(addr);
      const pay = server?.server?.usd && server.server.paymentRef ? server.server : null;
      const ref = pay?.paymentRef ?? newPaymentRef();
      const amount = pay?.usd ?? usd;
      await savePending({ ref, usd: amount, total: t.total, deliveryId: delivery, serverOrderId: server?.id });
      await Linking.openURL(checkoutPageUrl(amount, ref, Linking.createURL(RETURN_PATH)));
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "PayPal didn't open. Try again, or pick a demo card.");
    } finally {
      setBusy(false);
    }
  };

  const place = async () => {
    if (payingPaypal) return openPaypal();
    const addr = commitAddress();
    if (!addr) return;
    setBusy(true);
    setError('');
    try {
      if (serverMode) {
        try {
          const order = await account.placeOrder(orderBody(method, addr));
          // A PayPal order started earlier for this bag is no longer needed: let it go now.
          if (awaiting.current) account.cancelOrder(awaiting.current.order.id).catch(() => {});
          awaiting.current = null;
          clearBag();
          showOrder(order.id);
          return;
        } catch (e) {
          if (!offline(e)) throw e;
          say('Offline: saved on this phone');
        }
      }
      await new Promise((r) => setTimeout(r, method === 'cod' ? 600 : 1500));
      const order = await placeOrder(delivery, method === 'paypal' ? 'visa' : method);
      showOrder(order.id);
    } catch (e) {
      setError(failureText(e));
      setBusy(false);
    }
  };

  const status = !account.user
    ? {
        tone: 'info' as const,
        icon: 'person-circle-outline' as IconName,
        text: 'Signed out: this order is saved on this phone. Sign in on the Account tab to keep orders in your account.',
      }
    : account.server === 'offline'
      ? {
          tone: 'warning' as const,
          icon: 'cloud-offline-outline' as IconName,
          text: 'Offline: this order will be saved on this phone.',
        }
      : quote
        ? {
            tone: 'success' as const,
            icon: 'shield-checkmark-outline' as IconName,
            text: `Prices and stock checked by the shop. The order goes to your account (${account.user.email}).`,
          }
        : { tone: 'info' as const, icon: 'sync-outline' as IconName, text: 'Checking prices with the shop…' };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <IconButton icon="chevron-back" label="Back" onPress={goBack} />
        <Text style={styles.headTitle} accessibilityRole="header">
          Checkout
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: paypalInPage ? 40 + insets.bottom : 170 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={s.label}>Delivery</Text>
        <View style={{ gap: 10 }} accessibilityRole="radiogroup">
          {DELIVERY.map((d) => {
            const fee = d.id === delivery ? t.delivery : priceCart(cart, promo, d.id).delivery;
            return (
              <ChoiceRow
                key={d.id}
                on={delivery === d.id}
                icon={DELIVERY_ICON[d.id]}
                title={d.name}
                sub={d.note}
                right={fee ? money(fee) : 'Free'}
                onPress={() => setDelivery(d.id)}
              />
            );
          })}
        </View>

        {delivery !== 'pickup' ? (
          <AddressCard
            address={address}
            draft={draft}
            editing={editing}
            onEdit={() => {
              setDraft(address);
              setEditing(true);
            }}
            onChange={setDraft}
            onSave={() => commitAddress()}
          />
        ) : (
          <View style={[s.card, { flexDirection: 'row', gap: 12, marginTop: 14 }]}>
            <Ionicons name="storefront" size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={s.optTitle}>Cove Store, New Kingston</Text>
              <Text style={s.optSub}>We'll let you know when it's ready. Bring your order number.</Text>
            </View>
          </View>
        )}

        <Text style={s.label}>Payment</Text>
        <View style={{ gap: 10 }} accessibilityRole="radiogroup">
          {methods.map((m) => (
            <ChoiceRow
              key={m.id}
              on={method === m.id}
              icon={m.icon}
              title={m.label}
              sub={m.sub}
              radio
              onPress={() => setMethod(m.id)}
            />
          ))}
        </View>
        <Note
          icon="information-circle-outline"
          text={
            payingPaypal
              ? `${TEST_NOTE} PayPal charges ${usdText(usd)} for ${money(t.total)} (${rateText()}). ${
                  Platform.OS === 'web'
                    ? 'Log in with a PayPal sandbox buyer account.'
                    : 'PayPal opens in your browser, then brings you back here.'
                }${serverMode ? ' Your order is paid once the shop has checked the payment with PayPal.' : ''}`
              : 'Demo checkout. No card details are collected and no money moves.'
          }
        />
        <Note tone={status.tone} icon={status.icon} text={status.text} />
        {stockProblems.length ? (
          <Note tone="warning" icon="alert-circle-outline" text={stockProblems.map((p) => p.message).join(' ')} />
        ) : null}

        <View style={[s.card, { marginTop: 18 }]}>
          <TotalRow label={`Items (${t.count})`} value={money(t.subtotal)} />
          {t.discount ? (
            <TotalRow label={`Code ${promo}`} value={`-${money(t.discount)}`} color={colors.success} />
          ) : null}
          <TotalRow label="Delivery" value={t.delivery ? money(t.delivery) : 'Free'} />
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 8 }} />
          <TotalRow label="Total" value={money(t.total)} bold />
          {payingPaypal ? <TotalRow label="PayPal test charge" value={usdText(usd)} /> : null}
        </View>
        {error || problem ? (
          <Text style={styles.error} accessibilityLiveRegion="polite" accessibilityRole="alert">
            {error || problem}
          </Text>
        ) : null}
        {paypalInPage ? (
          <View style={{ marginTop: 18 }}>
            <PayPalButtons
              key={paymentRef}
              usd={usd}
              description={`Cove order (test) · ${money(t.total)}`}
              paymentRef={paymentRef}
              beforeCreate={beforePaypal}
              onPaid={paidWithPaypal}
              onCancel={() => setError('PayPal was closed before paying. Nothing was ordered.')}
              onError={() => setError("PayPal couldn't finish the payment. Nothing was ordered. Try again.")}
            />
          </View>
        ) : null}
      </ScrollView>

      {paypalInPage ? null : (
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]}>
          <Button
            title={
              busy
                ? 'Placing order…'
                : payingPaypal
                  ? `Pay ${usdText(usd)} with PayPal (test)`
                  : method === 'cod'
                    ? `Place order · ${money(t.total)}`
                    : `Pay ${money(t.total)}`
            }
            icon={busy ? undefined : payingPaypal ? 'logo-paypal' : 'lock-closed'}
            onPress={place}
            loading={busy}
            disabled={stockProblems.length > 0}
          />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  headTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  error: { color: colors.dangerText, marginTop: 12, textAlign: 'center', lineHeight: 20 },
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
