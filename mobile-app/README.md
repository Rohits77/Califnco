# Califnco Mobile Storefront

React Native customer and dealer storefront built with Expo SDK 58, Expo Router, TypeScript and Firebase JS SDK 12.19.

## Run

```powershell
cd mobile-app
npm install
Copy-Item .env.example .env.local
npx expo start
```

Use `npx expo start --android` to open the Android emulator. Expo public environment variables are embedded in the app bundle; Firebase web configuration is public project identification, never a server secret.

## Architecture

- `src/app`: Expo Router routes and tab screens.
- `src/components`: shared account forms, product cards and product image fallbacks.
- `src/context`: shared cart and Firebase auth state.
- `src/data/products.ts`: typed local catalogue snapshot, intended to be synchronized to Firestore.
- `src/lib/firebase.ts`: optional Firebase initialization, safe when no env file exists.
- `firestore.rules`: starter rules for users, public products, private dealer prices, orders, addresses and service requests.
- `functions/src`: callable checkout, signed Razorpay webhook and trusted catalogue seeding.
- `automation/`: n8n Instagram workflow template; see `docs/INTEGRATIONS.md`.

The workspace also contains a separate React/Vite administration app in `../admin-panel`. See its README for setup and shared collection names.

## Firebase setup

1. In Firebase Console, create/select the Califnco project, register a Web app under Project settings > General, enable Authentication > Sign-in method > Email/Password, and create the Firestore database.
2. Copy `mobile-app/.env.example` to `mobile-app/.env.local`. Fill in `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`, `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` and `EXPO_PUBLIC_FIREBASE_APP_ID` from that Web app's Firebase config object. These six values identify the client project and are bundled into the app; never put a service-account key or payment secret in this file.
3. From `mobile-app`, run `npx expo start --clear` after creating or changing `.env.local`, then reload the Android app. Expo reads `EXPO_PUBLIC_*` values at bundle time, so an already-running Metro server/app will continue using the old values.
4. Deploy rules with Firebase CLI from this folder: `firebase deploy --only firestore:rules`. Without the rules, profile and dealer application writes are denied.
5. Customer accounts use the customer registration screen. Dealer registrations create a pending application and cannot read dealer pricing until approved. Enable Email/Password before attempting either flow.
6. Admins are never created through public app registration. Create the initial Auth user in Firebase Console, then grant its custom claim from a trusted Admin SDK environment as described in `../admin-panel/README.md`.

Dealer registrations are stored as `dealer` with `dealerStatus: pending`. An admin with a trusted backend must approve both the application document and `users/{uid}` before dealer access is granted. Dealer prices belong in `dealerPrices/{productId}` and are deliberately absent from the public client catalogue. Do not write them into `products` documents.

The public product collection must be seeded before checkout can find product records. Checkout and signed-webhook order confirmation are implemented in `functions/src`. Firebase Cloud Functions deployment requires Blaze billing (not available on Spark); Razorpay test credentials and a Firebase project are also required. Review the integration notes before enabling billing.

## Product catalogue

The local catalogue has 114 distinct records across purifiers, dispensers, pumps, filters and spare parts. Product source URLs are attached to every record. Direct manufacturer/authorized product images are set only for confirmed source matches; remaining products use the native category fallback image. Prices reflect the linked listing snapshot and may change; stock is marked `check-availability` unless sourced otherwise. Dealer prices and unverified ratings are left unset rather than invented.

## Integrations and assessment notes

See [`docs/INTEGRATIONS.md`](docs/INTEGRATIONS.md) for Razorpay, Firebase, Vercel/admin, location, notification and n8n setup, including the exact missing secrets. The imported Instagram workflow is inactive by default; configure credentials, validate Meta app permissions, then activate it in n8n.

## Verification

```powershell
npx tsc --noEmit
npx expo export --platform android
npm run catalog:export
npm --prefix functions install
npm --prefix functions run build
```

There is no configured test script in this project. The Android export and emulator should be checked after Firebase env values are supplied; authenticated Firestore flows cannot be exercised without a Firebase project.
