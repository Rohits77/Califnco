# Califnco integration setup and current limits

## Firebase (Spark)

Create a Firebase project, enable Email/Password Authentication and Firestore, then set these values in `mobile-app/.env.local` using the Firebase web app configuration:

- `EXPO_PUBLIC_FIREBASE_API_KEY`
- `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
- `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `EXPO_PUBLIC_FIREBASE_APP_ID`

Restart Expo after adding these. Deploy `firestore.rules` from `mobile-app/`. React Native auth uses AsyncStorage persistence. No Firebase project credentials were supplied, so remote Auth/Firestore calls have not been exercised. Admin authority uses a custom claim set through a trusted Admin SDK only. The client never grants itself an admin role.

The app can register and authenticate customers and dealers, maintain own profile documents, manage own saved addresses, submit service requests and read own Firestore order records. Dealer accounts remain pending until a trusted admin updates `dealerApplications/{uid}` and `users/{uid}.dealerStatus`. Only approved dealers can read `dealerPrices`. The 114-record catalogue can be exported and seeded into public Firestore `products` documents from `functions/src/catalog.json`.

## Razorpay test checkout

The app has a delivery-details flow and calls the `createCheckout` HTTPS callable. It recalculates amounts from Firestore `products` (and approved dealer prices), creates a Razorpay Payment Link and writes a pending order. The app never treats a browser return or button tap as payment success. `razorpayWebhook` verifies the raw request HMAC in constant time, checks amount and order/link IDs, deduplicates webhook event IDs, and confirms orders only on a valid `payment_link.paid` event. Expired/canceled links cancel pending orders. Order History listens for server changes.

**Plan constraint:** Firebase Cloud Functions deployment requires the Blaze plan, which links a Cloud Billing account. The app's Auth/Firestore setup can remain on Spark, but the secure payment backend cannot be deployed on Spark. Review budget alerts and billing before changing plans; no plan change has been made. Firebase documents the Functions billing requirement [here](https://firebase.google.com/docs/functions/faq-and-troubleshooting).

Before deployment, export the catalogue, install/build Functions, and seed product documents. Never put a Razorpay secret in the Expo app.

```powershell
npm run catalog:export
npm --prefix functions install
npm --prefix functions run build
npm --prefix functions run seed:catalog
firebase functions:secrets:set RAZORPAY_KEY_ID
firebase functions:secrets:set RAZORPAY_KEY_SECRET
firebase functions:secrets:set RAZORPAY_WEBHOOK_SECRET
firebase deploy --only firestore:rules,functions
```

These deployment steps require Blaze for Cloud Functions. If staying on Spark, use a separately hosted trusted HTTPS backend and adapt the callable contract; the app cannot safely call Razorpay directly with a secret.

Run the seed command in a trusted environment authenticated to the Firebase project with Application Default Credentials. In Razorpay Test Mode, configure the webhook to the deployed `razorpayWebhook` URL for `payment_link.paid`, `payment_link.expired`, and `payment_link.cancelled`; use the same webhook secret configured in Functions. Required manual values are the Razorpay test key ID, key secret and webhook secret. Test with Razorpay test instruments and verify Firestore order state before accepting live payments. No Firebase project or Razorpay secrets were supplied, so remote deployment and checkout have not been exercised.

## Admin panel and Vercel

The workspace now contains a React/TypeScript/Vite admin dashboard in `../admin-panel`. It uses the same Firebase project and Firestore collections as the mobile application, and protects routes with the trusted Firebase `admin` custom claim. Provision that claim only from the Admin SDK script documented in the admin README. The panel build is local; no Vercel deployment was attempted because project credentials/access were not supplied. Required Vercel environment values are the same Firebase web config fields (without the `EXPO_PUBLIC_` prefix); never embed service-account JSON in Vercel client variables.

## Push, email and SMS

- **FCM:** No push token registration or server send function is implemented. For Android, configure Firebase Cloud Messaging, Expo notifications credentials and a trusted server sender; Expo Go support/behavior varies by SDK. Store device tokens under the authenticated user and remove stale tokens.
- **EmailJS:** Not connected. To add email notifications, provide an EmailJS service ID, template ID and public key, and restrict allowed origins/templates. Order emails should be triggered only from verified server-side order changes.
- **TextBee:** Not connected. Provide API token, device ID and gateway URL through server-side secrets; do not store these in app variables.
- **Address/location:** Address entry and per-user Firestore address CRUD are implemented. Device GPS, geocoding and OpenStreetMap place selection are not implemented and need location permission plus a geocoding service/rate-limit policy.

## n8n daily Instagram workflow

Import `automation/califnco-instagram-daily.json` into n8n. It is inactive by default. Configure:

- A Google Sheets credential and a sheet ID with columns `productId`, `name`, `brand`, `price`, `productUrl`, `active`, and result columns `publishedAt`, `instagramMediaId`, `status`, `error`.
- A Gemini API key for promotional image generation and caption creation.
- Cloudinary cloud name, upload preset (unsigned restricted preset) or API credentials. Keep the preset restricted to the needed folder and formats.
- Meta Instagram Professional account linked to a Facebook Page; an access token with `instagram_basic`, `instagram_content_publish`, and required Page permissions; the numeric IG user ID.
- n8n timezone set to `Asia/Kolkata`, review a manual execution, then activate.

The workflow template includes credential placeholders and must be validated against the installed n8n version and actual Google Sheet schema before activation. No Instagram publishing, API access, image generation or credentialed execution has been performed.

## Product sources and pricing

The product records link to manufacturer/authorized listings, including AO Smith, Eureka Forbes/Aquaguard, KENT, V-Guard, Pureit, Livpure, and Croma/Havells. Listings are mutable and some accessory prices are from the KENT genuine spare-parts catalogue. Confirm model compatibility, current price, warranty and stock before making the catalogue transactional. `dealerPrice` is intentionally `null`; no wholesale prices were verifiably provided.
