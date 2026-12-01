# Califnco checkout API (Render)

Deploy this directory as a Node 22 web service. Configure:

- Root directory: `mobile-app/functions/render-backend`
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Health check path: `/health`

Set these Render environment variables in the service dashboard:

- `FIREBASE_PROJECT_ID`: `califnco-70bc5`
- `FIREBASE_SERVICE_ACCOUNT_JSON`: JSON for a dedicated service account in this project. Grant the Firebase Authentication Admin and Cloud Datastore User permissions needed by this service. Keep it server-side and out of source control.
- `RAZORPAY_KEY_ID`: Razorpay **Test Mode** key ID.
- `RAZORPAY_KEY_SECRET`: the matching Test Mode secret.
- `RAZORPAY_WEBHOOK_SECRET`: a webhook secret configured in Razorpay.
- `PORT`: supplied by Render automatically.

Configure the Razorpay Test Mode webhook URL as
`https://<your-render-service>.onrender.com/api/razorpay/webhook` and subscribe to
`payment_link.paid`, `payment_link.expired`, and `payment_link.cancelled`.

Set `EXPO_PUBLIC_CHECKOUT_API_URL` in `mobile-app/.env.local` to the base Render
URL with no trailing path, then restart Expo. This is a public URL; do not put
Razorpay credentials in the mobile app or Admin Panel.

The API verifies Firebase ID tokens, checks customer/dealer status and product
prices/stock in Firestore, creates Razorpay payment links server-side, and writes
the existing `orders/{requestId}` schema. Only a valid signed webhook whose
link, user, and paid amount match the order marks it paid and confirmed.

No Firebase Functions deployment or billing-plan change is required. Do not
deploy until Firebase and Razorpay Test Mode credentials are configured in Render.
