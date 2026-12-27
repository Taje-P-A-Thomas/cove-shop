# Cove · shopping app (concept app)

![CI](https://github.com/Taje-P-A-Thomas/cove-shop/actions/workflows/ci.yml/badge.svg)

A full shopping flow, from browsing a catalogue to tracking the parcel to the door: product pages with colours and sizes, a bag with promo codes, checkout with delivery options, and live order tracking with notifications. One React Native codebase for **Android, iPhone and web**.
Concept project by **Taje Thomas**. Every product, brand and order is made up, and checkout is simulated: no card details are collected and no money moves (the optional PayPal payment runs on PayPal's test sandbox only).

| Shop | Product | Search | Bag | Checkout | Tracking | Orders |
|---|---|---|---|---|---|---|
| ![Shop](docs/screenshots/01-shop.png) | ![Product](docs/screenshots/02-product.png) | ![Search](docs/screenshots/04-search.png) | ![Bag](docs/screenshots/05-bag.png) | ![Checkout](docs/screenshots/06-checkout.png) | ![Tracking](docs/screenshots/08-packed.png) | ![Orders](docs/screenshots/09-orders.png) |

## Features
- **Design:** Rounded coastal style with a new wave logo. New app icon, splash screen and web icon to match (Dec 2026).
- **Motion:** screens slide in, lists and cards ease in one after another, and buttons spring under your finger.
- **Accessibility:** every text colour meets WCAG AA contrast, every input, switch and photo has a label a screen reader can read, tap targets are at least 32 points, and no text is smaller than 11 points. Checked with axe-core during development.
- **Catalogue**: 16 products in six categories, sale and "new" badges, sale banner, rails for deals, new in, most loved, wishlist and recently viewed
- **Search and filters**: free-text search across names, brands, descriptions and colours, category, on-sale and price filters, four sort orders
- **Product pages**: colour swatches that recolour the product art, size picker with a friendly "pick a size first" check, quantity, low-stock warnings, reviews, related items
- **Bag**: quantity steppers capped by stock, free-delivery progress bar, promo codes (COVE10, FREESHIP) with validation, savings summary, tab badge with the item count
- **Checkout**: standard, express or in-store pickup with live delivery prices, editable delivery address, demo cards or cash on delivery, processing state, and an optional PayPal test-sandbox payment (see below)
- **Order tracking**: a timeline that moves on its own (Placed, Packed, Shipped, Out for delivery, Delivered; or Ready to collect for pickup), with a local notification at each step on the phone
- **After the order**: cancel while it's still being packed (with a demo refund), buy again, order history with progress bars
- Haptics, safe areas, deep-link-safe navigation, everything saved on the device

## Pay with PayPal (test sandbox)

Checkout can also offer **Pay with PayPal (test sandbox)** beside the demo cards and cash on delivery. It is a **test only**: it runs on PayPal's sandbox, where no real money moves, and every PayPal screen says so. The demo cards stay the default, and when no PayPal client ID is set the app works exactly as before.

- **Prices:** the shop prices in J$, but PayPal takes US dollars, so the PayPal charge is worked out at a fixed demo rate (US$1 = J$160) and both amounts are shown at checkout.
- **On the web preview:** PayPal's own buttons appear in the checkout page. After PayPal captures the test payment, the preview's server checks it with PayPal, then the order is placed.
- **On a phone:** tapping **Pay with PayPal (test)** opens the web preview's PayPal page (`/paypal-checkout`) in the browser. After paying, the page sends you back into the app through its link scheme (`cove://paypal-return`), and the app checks the payment and places the order. The web preview's address is one constant, `WEB_PREVIEW_URL` in `src/lib/paypal.ts`. The phone shows the PayPal option when the build has the client ID or when the web preview's `/api/paypal-config` says PayPal is on.
- **Server check:** `api/paypal-verify.ts` is a Vercel function that sits next to the static web export. It asks PayPal's sandbox API whether the order is COMPLETED, in US dollars, for the exact amount and for this checkout's reference. Without `PAYPAL_CLIENT_SECRET`, or if PayPal can't be reached, the payment is kept but marked **test, not server-checked** on the order. Each PayPal order id pays for one order only.

| Variable | Where | What it does |
|---|---|---|
| `NEXT_PUBLIC_PAYPAL_CLIENT_ID` | Vercel (build time) | Public client ID of a PayPal sandbox app. `npm run build:web` passes it to Expo as `EXPO_PUBLIC_PAYPAL_CLIENT_ID`. Empty means no PayPal option. |
| `EXPO_PUBLIC_PAYPAL_CLIENT_ID` | local builds | The same client ID, set directly. |
| `PAYPAL_CLIENT_SECRET` | Vercel (server only) | Lets `api/paypal-verify` ask PayPal about a payment. Never put it in the app. |
| `PAYPAL_ENV` | Vercel | Leave unset for the sandbox. |

See `.env.example`. After changing a variable on Vercel, redeploy so the web build picks it up.

**To test it:** at [developer.paypal.com](https://developer.paypal.com) open **Testing Tools > Sandbox Accounts**, use the sandbox **Personal** (buyer) account's email and password (or create one), and pay with that on the PayPal screen. Never use a real PayPal account.

## How it fits together
```
products (data.ts) ──► Shop / Search / Product
                              │ add(productId, colour, size, qty)
                              ▼
                     bag (store.tsx) ── priceCart(): subtotal, promo, delivery, free-delivery threshold
                              │
                              ▼
                     Checkout ── placeOrder(): snapshot lines and prices, schedule status notifications
                              │
                              ▼
                     Order ── stageOf(order, now): which tracking step it's on, from the time it was placed
```
In a real build, `placeOrder` would call a payment provider and an orders API, and tracking would come from the courier's webhooks pushed as notifications. The screens wouldn't change.

## Tech
| Layer | Choice |
|---|---|
| App | React Native 0.88, Expo SDK 58, TypeScript (strict) |
| Navigation | Expo Router (tabs with badges, product stack, checkout, order tracking) |
| State | React context store persisted with AsyncStorage |
| Native APIs | expo-notifications (order updates, Android channel), expo-haptics, expo-linear-gradient |
| Builds | GitHub Actions APK workflow, EAS profiles, static web export |

## Run it
```bash
npm install
npx expo start          # Expo Go on Android or iPhone
npx expo start --web
```

## Installable builds
- **Android APK**: `.github/workflows/android-apk.yml` builds one on every push to `main` (see the `latest-apk` release).
- EAS: `npx eas-cli@latest build -p android --profile preview`, or `-p ios` with an Apple Developer account.
- Web preview: `npm run build:web` (runs `npx expo export -p web`; a `vercel.json` is included, with the PayPal functions in `api/`).

## Try it on any phone

Anyone can use the web version on an iPhone or Android phone, with nothing to install: open https://cove-shop-phi.vercel.app in Safari or Chrome, then tap **Share > Add to Home Screen** (iPhone) or **Install app** (Android). It then opens full screen from its own icon, like an installed app.

On Android you can also install the real app: download it from https://taje-app-downloads.vercel.app, open the file and tap **Install**.

## Expo Go on your own phones, with no computer running

`.github/workflows/expo-go.yml` publishes the app to your Expo account on every push to `main`, for Android and iPhone. It needs one repository secret, `EXPO_TOKEN`, an access token made at expo.dev under **Account settings > Access tokens**. Until that secret exists, the workflow does nothing.

After a run, open its summary on the **Actions** tab and scan the code for your phone with Expo Go (Android) or the Camera app (iPhone). Expo Go has to be signed in to the same Expo account, because since May 2026 it only opens your own projects.

## On an iPhone

The app is built for iOS as well as Android (bundle id in `app.json`). There is no Mac needed for either route.

**1. Free, for trying it out: Expo Go**

1. Install **Expo Go** from the App Store on the iPhone.
2. On a computer with Node.js, on the same Wi-Fi as the phone:
   ```bash
   npm ci
   npx expo start
   ```
3. On a physical iPhone, Expo Go only opens projects from the Expo account it is signed in to. So sign in to Expo Go with your Expo account, and run `npx expo login` with the same account on the computer before `npx expo start`.
4. Scan the QR code with the iPhone camera. The app opens in Expo Go and runs while the computer is on.

Expo Go is for the developer's own testing: it can't share the app with other people.

**2. A real installable iPhone app: EAS Build**

This needs a free Expo account and an Apple Developer Program membership (US$99 a year). Expo's free plan includes 15 iOS builds a month, built in Expo's cloud.

```bash
npm install -g eas-cli
eas login
eas init
eas device:create        # register the iPhone for test installs
eas build -p ios --profile preview
```

`eas build` asks you to sign in to your Apple developer account and creates the certificates. When the build finishes, open its link on the iPhone to install. For TestFlight or the App Store, use `--profile production` and then `eas submit -p ios`.

## Checks
`npm test` runs the unit tests, `npm run lint` and `npm run format:check` run ESLint and Prettier, and `npm run typecheck` runs TypeScript.
GitHub Actions runs all four on every push to main (the CI badge above).

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](LICENSE).
