# ShopVira

A starter multi-vendor shopping marketplace demo.

## Files
- `index.html` — customer storefront, cart/checkout demo, seller product form, admin order dashboard
- `manifest.json` — installable web app metadata
- `sw.js` — basic offline cache

## Publish with GitHub Pages
1. Upload all three files to the root of your `shopvira` repository.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Choose branch **main** and folder **/(root)**, then Save.
5. Wait for the Pages URL to appear.

## Important limitations
This is a front-end prototype. Data is stored only in the current browser using localStorage. It does not yet provide real customer/seller accounts, shared product inventory, real order processing, secure admin access, payment gateway, notifications, or delivery tracking. Do not use it to collect real customer personal/payment data until a secure backend is implemented.
