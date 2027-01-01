# Cove · shopping app (concept app)

![CI](https://github.com/Taje-P-A-Thomas/cove-shop/actions/workflows/ci.yml/badge.svg)

A full-stack shopping app, from browsing a catalogue to tracking the parcel to the door: product pages with colours and sizes, a bag with promo codes, checkout with delivery options, accounts, order history and live order tracking, plus a shop owner view for packing and sending orders. One React Native codebase for **Android, iPhone and web**, backed by Vercel serverless functions and Postgres.
Concept project. Designed and Developed by Tajé Pierre André Thomas. Every product, brand and order is made up, and checkout is simulated: no card details are collected and no money moves (the optional PayPal payment runs on PayPal's test sandbox only).

## Screenshots

From the live web version, December 2026.

| Home | Product |
|---|---|
| ![Shop home with the sale banner, categories and live catalogue](docs/screenshots/home.jpg) | ![Product page with colour, size and the add-to-bag bar](docs/screenshots/product.jpg) |
| Shop home with the sale banner, categories and live catalogue | Product page with colour, size and the add-to-bag bar |

| Owner view | Account |
|---|---|
| ![Shop owner view (demo): orders to pack, on the way, delivered and low stock](docs/screenshots/owner-view.jpg) | ![Account after the one-tap demo sign-in](docs/screenshots/account.jpg) |
| Shop owner view (demo): orders to pack, on the way, delivered and low stock | Account after the one-tap demo sign-in |

On a phone:

| Shop | Product | Search | Bag | Checkout | Tracking | Orders |
|---|---|---|---|---|---|---|
| ![Shop](docs/screenshots/01-shop.png) | ![Product](docs/screenshots/02-product.png) | ![Search](docs/screenshots/04-search.png) | ![Bag](docs/screenshots/05-bag.png) | ![Checkout](docs/screenshots/06-checkout.png) | ![Tracking](docs/screenshots/08-packed.png) | ![Orders](docs/screenshots/09-orders.png) |

## Features
- **Accounts:** sign up and sign in with email and password, or tap **Try the demo account** (no password). Orders are kept in the account, so they show on any device.
- **Server catalogue:** prices and stock live in Postgres. The bag and checkout are priced by the server (subtotal, promo, delivery fee, PayPal amount), and sold-out or short lines show before you pay.
- **Real orders:** placing an order takes the stock in the same database transaction, and is refused if there isn't enough left or the price changed since checkout opened. Cancelling while the order is still in the shop puts the stock back.
- **Order timeline:** placed → packed → out for delivery → delivered (or ready to collect → collected), with the time of each step. The shop moves orders along; a demo courier moves untouched ones every two minutes so the timeline is never stuck.
- **Shop owner view:** orders to pack (oldest first) and on the way, one tap to move each to its next step, counts, and a low-stock list with restock. The demo account opens a sandboxed copy that only holds its own orders.
- **Works offline:** if the server can't be reached the app says so ("Offline: saved on this phone") and keeps working with orders saved on the phone, as before. Signed-out shoppers can browse and check out on the phone too.
- **Design:** Rounded coastal style with a new wave logo. New app icon, splash screen and web icon to match (Dec 2026).
- **Motion:** screens slide in, lists and cards ease in one after another, and buttons spring under your finger.
- **Accessibility:** every text colour meets WCAG AA contrast, every input, switch and photo has a label a screen reader can read, tap targets are at least 32 points, and no text is smaller than 11 points. Checked with axe-core during development.
- **Catalogue**: 16 products in six categories, sale and "new" badges, sale banner, rails for deals, new in, most loved, wishlist and recently viewed
- **Search and filters**: free-text search across names, brands, descriptions and colours, category, on-sale and price filters, four sort orders
- **Product pages**: colour swatches that recolour the product art, size picker with a friendly "pick a size first" check, quantity, low-stock warnings, reviews, related items
- **Bag**: quantity steppers capped by stock, free-delivery progress bar, promo codes (COVE10, FREESHIP) with validation, savings summary, tab badge with the item count
- **Checkout**: standard, express or in-store pickup with live delivery prices, editable delivery address, demo cards or cash on delivery, processing state, and an optional PayPal test-sandbox payment (see below)
- **Order tracking**: a timeline (Placed, Packed, Out for delivery, Delivered; or Being packed, Ready to collect, Collected for pickup). Orders saved on the phone move on their own, with a local notification at each step
- **After the order**: cancel while it's still being packed (with a demo refund), buy again, order history with progress bars
- **Colour by meaning:** one teal for every main action, calm neutral for secondary buttons, green for confirmed and delivered, amber for waiting and low stock, red only for errors and cancelling (all at least 4.5:1 contrast)
- Haptics, safe areas, deep-link-safe navigation, 44-point tap targets on new controls

## Pay with PayPal (test sandbox)

Checkout can also offer **Pay with PayPal (test sandbox)** beside the demo cards and cash on delivery. It is a **test only**: it runs on PayPal's sandbox, where no real money moves, and every PayPal screen says so. The demo cards stay the default, and when no PayPal client ID is set the app works exactly as before.

- **Prices:** the shop prices in J$, but PayPal takes US dollars, so the PayPal charge is worked out at a fixed demo rate (US$1 = J$160) and both amounts are shown at checkout.
- **On the web preview:** PayPal's own buttons appear in the checkout page. After PayPal captures the test payment, the preview's server checks it with PayPal, then the order is placed.
- **On a phone:** tapping **Pay with PayPal (test)** opens the web preview's PayPal page (`/paypal-checkout`) in the browser. After paying, the page sends you back into the app through its link scheme (`cove://paypal-return`), and the app checks the payment and places the order. The web preview's address is one constant, `WEB_PREVIEW_URL` in `src/lib/paypal.ts`. The phone shows the PayPal option when the build has the client ID or when the web preview's `/api/paypal-config` says PayPal is on.
- **Signed in:** the server creates the order first, marked *waiting for payment*, with its own reference and US-dollar amount, and holds the stock. PayPal is asked to charge exactly that. The order only counts as paid after the server has checked the payment with PayPal (`POST /api/orders` with `action: "pay"`). Orders left unpaid for 30 minutes are let go and their stock goes back on the shelf.
- **Server check:** `api/paypal-verify.ts` is a Vercel function that sits next to the static web export. It asks PayPal's sandbox API whether the order is COMPLETED, in US dollars, for the exact amount and for this checkout's reference. Without `PAYPAL_CLIENT_SECRET`, or if PayPal can't be reached, the payment is kept but marked **test, not server-checked** on the order. Each PayPal order id pays for one order only (a unique column in Postgres when signed in).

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
 Android / iPhone / web app (Expo Router)
   │  src/lib/api.ts: same site on the web, the web preview's address on a phone, 10 s timeout
   ▼
 Vercel functions (api/*.ts)  ──►  server/*.ts (rules)  ──►  Postgres (Neon, DATABASE_URL)
   auth · products · quote · orders · admin · paypal-verify · paypal-config
```
- `src/lib/account.tsx` holds the session, the live catalogue and the account's orders. `src/lib/store.tsx` holds the bag, wishlist and the orders saved on the phone. Screens show both kinds of order through `src/lib/orderView.ts`.
- Pricing (`src/lib/pricing.ts`), order steps (`src/lib/stages.ts`), checks (`src/lib/validation.ts`) and the API shapes (`src/lib/apiTypes.ts`) are shared by the app and the server, so they can't drift apart.
- If a request can't reach the server, times out, or the server answers 503 (no database), the app switches to its on-phone mode and says so.

### Data model (Postgres, created on first use)
| Table | What it holds |
|---|---|
| `users` | email (unique), name, scrypt password hash with its own salt, role `customer`, `owner` or `demo` |
| `sessions` | SHA-256 hash of each 32-byte session token (never the token), user, 30-day expiry |
| `rate_limits` | hashed action + IP buckets: 10 sign-in tries per IP every 10 minutes, 20 orders per account every 10 minutes |
| `products` | price, sale price and stock, seeded from `src/lib/data.ts` (`CHECK stock >= 0`) |
| `orders` | status, delivery option, payment method and status, totals worked out by the server, address, PayPal reference, amount and order id (unique) |
| `order_lines` | product, colour, size, quantity and the price paid |
| `order_events` | the status timeline: each step with its time and a note |

### API
All replies are JSON with `ok`. Signed-in routes take `Authorization: Bearer <token>`.

| Route | What it does |
|---|---|
| `GET /api/auth` | who is signed in |
| `POST /api/auth` | `{action: "signup", name, email, password}`, `{action: "signin", email, password}`, `{action: "demo"}`, `{action: "signout"}` |
| `GET /api/products` | live prices and stock |
| `POST /api/quote` | prices a bag: `{lines, promo?, deliveryId}` → totals, PayPal US$ and stock problems |
| `GET /api/orders` | the account's orders, newest first, 20 at a time (`?before=<id>` for more); `?id=<id>` for one |
| `POST /api/orders` | place an order `{lines, promo?, deliveryId, method, address?, expectedTotal?}`; `{action: "cancel", id}`; `{action: "pay", id, paypalOrderId}` |
| `GET /api/admin` | owner view: open orders, counts by status, low stock (owner: every order; demo: its own) |
| `POST /api/admin` | `{action: "status", id, status}` moves an order forward; `{action: "restock", productId, qty}` |
| `POST /api/paypal-verify`, `GET /api/paypal-config` | the PayPal sandbox check for orders saved on the phone, and whether PayPal is on |

Every order query is scoped to the signed-in account (another account's order reads as "not found"), the owner view to its role, and all SQL is parameterised.

### Server settings
| Variable | Where | What it does |
|---|---|---|
| `DATABASE_URL` | Vercel (server only) | Postgres connection string. Without it the API answers 503 and the app runs in its on-phone mode. |
| `OWNER_EMAILS` | Vercel (server only, optional) | Comma-separated emails that get the shop owner role (every order in the owner view). |
| `TEST_DATABASE_URL` | local / CI | Postgres for the server tests; they skip without it. |

### Run the server locally
```bash
createdb cove_shop                                   # or any Postgres you have
DATABASE_URL=postgres://localhost:5432/cove_shop npx vercel dev   # app and api/ together
TEST_DATABASE_URL=postgres://postgres:pg@localhost:5432/cove_shop_test npm test
```
The tables and catalogue are created on the first request. `npx expo start` on its own runs the app in its on-phone mode.

## Tech
| Layer | Choice |
|---|---|
| App | React Native 0.88, Expo SDK 58, TypeScript (strict) |
| Navigation | Expo Router (tabs with badges, product stack, checkout, order tracking) |
| State | React context stores: account and server orders (`account.tsx`), bag and on-phone orders persisted with AsyncStorage (`store.tsx`) |
| Server | Vercel serverless functions (TypeScript), `pg` with a small pool, node:crypto scrypt passwords and hashed session tokens |
| Database | Postgres (Neon), schema created and seeded on first use |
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
- Web preview: `npm run build:web` (runs `npx expo export -p web`; a `vercel.json` is included, with the server functions in `api/`).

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
`npm test` runs the unit tests and, with `TEST_DATABASE_URL` set, the server tests against a real Postgres (accounts, sessions, rate limits, stock, prices, ownership, PayPal payments, the owner view). `npm run lint` and `npm run format:check` run ESLint and Prettier, and `npm run typecheck` runs TypeScript.
GitHub Actions runs all four on every push to main with a Postgres service, so the server tests run there too (the CI badge above).

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](LICENSE).
