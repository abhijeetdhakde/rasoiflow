# RasoiFlow — Free Restaurant Management & Automation App

A complete, **₹0/month** restaurant operations web app backed by **Google Sheets** + **Gmail Automation** + **Telegram Kitchen Alerts**.

## Features Included
- **POS Billing**: Dine-in / Takeaway / Delivery, Veg filter, dish search, notes, discounts, GST calculation, zero-fee Merchant UPI QR settlement modal, printable 80mm GST bills & KOTs.
- **Tables & Floor Map**: Live occupancy status, reservations/hold toggle, direct "Take Order" & "Settle" launch.
- **Kitchen Display System (KDS)**: Station filtering (Main Kitchen, Tandoor & Grill, Bar & Drinks, Desserts), live elapsed timers (flags >15m late), status flow (`New → Preparing → Ready → Paid`), Web Audio new-order chime, printable KOT tickets.
- **QR Menu & Table Cards**: Customer-facing mobile ordering preview, offline vector SVG QR table card generator (print straight to tent cards), feedback collector with low-rating owner alert.
- **Menu & Recipes**: Dish editor, 86'd availability toggle, linked recipe ingredients showing real-time **Food Cost %** and auto-deducting inventory on every order.
- **Inventory & Supplier POs**: Stock alerts (`OK / Low / Critical`), restock & wastage ledger, auto-grouped supplier Purchase Order emails & Gmail Drafts.
- **Staff & Shifts**: Roster, role switcher (`Owner / Manager / Cashier / Waiter / Chef`), one-tap attendance check-in/out & daily wage estimate.
- **Analytics & EOD Report**: Today's KPIs, hourly revenue SVG bar chart, top dishes, food cost %, cash drawer reconciliation calculator, one-click nightly closing report email.
- **Email & Telegram Automations**: Free Gmail automation (100 emails/day free quota) for receipts, low-stock alerts, supplier PO drafts, nightly closing reports, feedback follow-ups, low-rating escalations, plus optional free Telegram Bot kitchen alerts.
- **Google Sheets Backend + Offline Resilience**: Works immediately in Local Demo Mode, queues updates if Wi-Fi drops during rush hour, and syncs all **9 tabs** to Google Sheets with zero servers to pay for.

## 5-Minute Free Setup

### Step 1: Create Your Free Google Sheet Database
1. Go to https://sheets.new and create a blank Google Sheet named **RasoiFlow DB**.
2. Open **Extensions → Apps Script**.
3. Copy everything from `google-apps-script/Code.gs` (or use the **Copy Code.gs** button inside the app under **Google Sheets Setup**).
4. Paste into Apps Script and save (`Ctrl+S`).
5. From the toolbar dropdown, select `setupDatabase` and click **Run** (approve Google permissions once). All 9 tabs will be created automatically.
6. *(Optional)* Select `installTriggers` and click **Run** to turn on automatic nightly closing report emails, 2-hour low-stock checks, and feedback follow-up emails.
7. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
8. Copy the generated Web App URL (`https://script.google.com/macros/s/.../exec`).

### Step 2: Connect the App
1. Open the app → go to **Google Sheets Setup**.
2. Paste your Web App URL → click **Test Ping** → click **Save & Connect**.
3. Click **Push All Data to Sheet** to seed your menu, tables, and inventory into Google Sheets.

### Step 3: Free Hosting (Optional, ₹0/month)
Upload the `rasoiflow/` folder to **Netlify Drop**, **Cloudflare Pages**, or **GitHub Pages** to access it from any tablet or phone on your Wi-Fi or mobile data. No build step required!
