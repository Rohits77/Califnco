# Califnco Admin Dashboard

Responsive React + TypeScript + Vite admin panel connected to the same Firebase project and Firestore schema as `mobile-app`.

## Local setup

```powershell
cd admin-panel
npm install
Copy-Item .env.example .env.local
npm run dev
```

Populate `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` and `VITE_FIREBASE_APP_ID` in `.env.local` from the same Firebase Web app config used by `mobile-app/.env.local` (the mobile names are prefixed `EXPO_PUBLIC_`). These client config values are public in the browser bundle; never put Firebase Admin credentials or payment secrets here. After changes, stop and restart Vite (`npm run dev`).

## Admin authorization

The panel signs in with Firebase Email/Password and requires the Firebase Authentication custom claim `admin: true`. A Firestore `users/{uid}.role` value or a user-editable profile field does not grant admin access. For the first admin, enable Email/Password in Firebase Console, then create the account from Firebase Console > Authentication > Users > Add user. This avoids providing an administrator registration route to the public app. Copy that user's UID and use a trusted workstation with Google Cloud CLI installed and permission to administer Firebase Authentication:

```powershell
cd mobile-app/functions
npm install
npm run build
gcloud auth application-default login
npm run admin:claim -- <firebase-auth-uid> --project <firebase-project-id>
```

The operator's Google identity needs Firebase Authentication Admin privileges in that project. To revoke the claim, append `--revoke`. The user must sign out and sign in again to refresh the token. Never call `setCustomUserClaims` from the dashboard or a public client function. Admin reads and writes are additionally enforced by the shared rules in `mobile-app/firestore.rules`.

## Firestore collections and schema

- `orders/{orderId}`: `userId`, `items[]` (`productId`, `name`, `brand`, `quantity`, `unitPrice`), `subtotal`, `total`, `deliveryAddress` (`name`, `phone`, `line`, `city`, `postalCode`), `paymentStatus`, `status`, `createdAt`, plus Razorpay metadata. Created by the existing trusted mobile checkout function and observed here with a live snapshot.
- `users/{uid}`: `displayName`, `email`, `role`, optional `dealerStatus`, `createdAt`.
- `dealerApplications/{uid}`: `uid`, `email`, `displayName`, `status`, `createdAt`; review writes status/reviewer metadata and the linked user dealer status atomically.
- `products/{productId}`: same public `Product` shape as `mobile-app/src/types/product.ts` and the local catalogue (`name`, `brand`, `category`, `detail`, `description`, `price`, `dealerPrice: null`, `rating`, `ratingCount`, `stockStatus`, `specifications`, `imageUrl`, `sourceUrl`).
- `dealerPrices/{productId}`: private `price`, `updatedAt`; separate from the publicly readable product document.
- `serviceBookings/{bookingId}`: `userId`, `phone`, `address`, `product`, `issue`, `status`, `createdAt`.

The dashboard subscribes to these collections with `onSnapshot`, so orders placed by the mobile checkout function appear automatically. Product edits update the public product and separate dealer price in one batch. Dealer approval updates its application and `users/{uid}` record in one batch.

After authenticating to Firebase CLI with the Califnco project selected, deploy the shared rules from the mobile app directory:

```powershell
cd mobile-app
firebase deploy --only firestore:rules
```

## Production build and Vercel

```powershell
cd admin-panel
npm run typecheck
npm run build
npm run preview
```

For Vercel, import the repository and set **Root Directory** to `admin-panel`. Use the Vite preset, `npm install` for install, `npm run build` for build, and `dist` for output. Add all six `VITE_FIREBASE_*` values in Vercel's Production (and Preview if needed) environment settings. `vercel.json` rewrites SPA routes to `index.html`. No deployment was made because no Vercel project or credentials were supplied.

## Operational notes


Vercel deployment configuration updated.

- Statistics use the live Firestore documents and roles/statuses defined above.
- Order status actions only change `status` and `updatedAt`. Client-side admin actions cannot change `paymentStatus` or delete order records.
- Dealer price is written to `dealerPrices`; it is not added to the public catalogue.
- Firebase credentials were not supplied, so login, Firestore permissions and live data were not exercised against a remote project. Use the deployed rules and a trusted admin claim before production use.
