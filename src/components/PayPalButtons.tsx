// On the phone apps PayPal's buttons can't be drawn in the app, so nothing is drawn here: the
// checkout opens the web preview's PayPal page in the browser instead. The web version is
// PayPalButtons.web.tsx.

/** What PayPal is asked to charge: US dollars and the checkout's reference. */
export type PaypalCharge = { usd: number; ref: string };

export type PayPalButtonsProps = {
  /** Amount in US dollars. */
  usd: number;
  description: string;
  /** This checkout's reference, saved on the PayPal order. */
  paymentRef: string;
  /**
   * Runs before the PayPal order is created; return false to stop (e.g. an address is missing), or
   * the amount and reference to charge when the shop's server set them (a signed-in order).
   */
  beforeCreate?: () => Promise<PaypalCharge | boolean> | PaypalCharge | boolean;
  /** Runs after PayPal completes the capture, with the amount and reference that were sent. */
  onPaid: (orderId: string, usd: number, ref: string) => Promise<void> | void;
  onError?: () => void;
  onCancel?: () => void;
};

export default function PayPalButtons(_props: PayPalButtonsProps) {
  return null;
}
