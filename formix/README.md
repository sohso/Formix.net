# Formix: bilingual 3D printing order platform

Next.js 15 (App Router) + TypeScript + Tailwind + Three.js + Supabase (Postgres, Auth, private Storage).
English (default) and Arabic (full RTL), selected language persists in a cookie.

Customer flow: upload STL/3MF/OBJ, preview in 3D, pick material/color/settings, see weight and EGP price,
enter details (no account), review, place order. Owner flow: Telegram/email alert, then manage everything in `/admin`.

## 1. Install

```bash
npm install
cp .env.example .env.local     # then fill it in (section 3)
npm run dev                    # http://localhost:3000
```
Requires Node 18.18+ (Node 20+ recommended).

## 2. Supabase setup (about 10 minutes)

1. Create a project at supabase.com.
2. **SQL Editor > New query**: paste the whole of `supabase/schema.sql` and run. This creates the tables,
   turns on row-level security (no public policies: only the server can touch data), creates the **private**
   `models` storage bucket (50 MB limit), and seeds PLA/PETG/TPU, 8 colors and example prices.
3. **Project Settings > API**: copy `Project URL`, `anon public` key and `service_role` key into `.env.local`.
   The service role key is server-only. Never put it in a `NEXT_PUBLIC_` variable.
4. If you change the upload limit, change both `NEXT_PUBLIC_MAX_UPLOAD_MB` and the bucket limit (Storage > models > Edit).

## 3. Environment variables

See `.env.example`; every variable is commented. Minimum to run: the three Supabase values, `ADMIN_EMAILS`,
`NEXT_PUBLIC_SITE_URL`. Add Telegram and/or Resend to receive order alerts.

**Telegram (recommended):** message @BotFather, send `/newbot`, copy the token to `TELEGRAM_BOT_TOKEN`.
Send any message to your new bot, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy
`message.chat.id` into `TELEGRAM_CHAT_ID`.
**Email:** create a free account at resend.com, set `RESEND_API_KEY`, `RESEND_FROM` (a verified domain) and `OWNER_EMAIL`.
**WhatsApp button / social links / map:** `NEXT_PUBLIC_WHATSAPP_NUMBER` (digits with country code, e.g. `201001234567`),
`NEXT_PUBLIC_INSTAGRAM_URL`, etc. For the map, Google Maps > Share > Embed a map > copy the `src="..."` URL into `NEXT_PUBLIC_MAPS_EMBED_URL`.

## 4. Admin account

1. Supabase > **Authentication > Users > Add user > Create new user**: your email + a strong password, tick "Auto Confirm User".
2. Put the same email in `ADMIN_EMAILS` (comma-separate for several admins).
3. Open `/admin`, sign in. Anyone who signs in with an email not in `ADMIN_EMAILS` is refused.
   Also, in Authentication > Providers > Email, **disable "Allow new users to sign up"** so strangers cannot create accounts.

## 5. Changing prices, materials and colors (no code)

* **/admin/pricing**: base fee, processing fee, support fee, minimum order, delivery fee, higher-quality surcharge,
  discounts (global and bulk), layer-height price multipliers, and the weight-estimator parameters.
* **/admin/catalog > Materials**: price per gram, density, descriptions (EN/AR), properties, enable/disable,
  and which colors each material offers. Add a new material (e.g. ABS) with "Add material".
* **/admin/catalog > Colors**: English and Arabic names, HEX picker, enable/disable.

Prices appear nowhere in frontend code. The server reads them from the database on every quote and order.
Price formula: `(grams x quantity x price/gram x layer multiplier x quality multiplier) + base + processing + support fee`,
minus discounts, raised to the minimum order if lower, plus delivery fee.

## 6. How the weight estimate works (read this)

The browser never sends a weight or price. On upload the **server** downloads the file, parses it, and measures the real
mesh: volume (signed tetrahedra), surface area, footprint and overhang area. At quote time and again at order time the
server computes weight with `lib/estimator.ts`:

* perimeters: surface area x wall count x line width
* top/bottom skin: footprint x 2 x layers x layer height
* interior: remaining volume x infill %
* supports (if selected): overhang area x height factor x support density
* x material density x waste factor

This is labelled **"Preliminary estimate"** in the UI and stored as `estimate_method = geometry-v1`. It is not a slicer
result: expect typically within roughly 10 to 25% of a real slice for ordinary parts and worse for very thin, hollow or
heavily-supported models. Model orientation is assumed as uploaded (Z up). Tune the parameters on `/admin/pricing`
after comparing against a few real prints: that calibration is the single best accuracy improvement.
The "Final price" field on each order exists precisely so you can correct after reviewing the model.

### Upgrading to real slicing (integration point is built, the slicer service is not)

`lib/estimator.ts` calls `POST {SLICER_API_URL}/estimate` when `SLICER_API_URL` is set, and falls back to the geometry
estimator if it fails. You need to host a small service (Docker + PrusaSlicer or OrcaSlicer CLI, on a VPS or Fly.io/Railway;
it cannot run on Vercel). Contract:

```
POST /estimate   (Authorization: Bearer SLICER_API_KEY)
{ "file_url": "<5-minute signed URL>", "layer_height": 0.2, "infill_percent": 20, "supports": false,
  "high_quality": false, "filament_density": 1.24 }
->  { "weight_g": 12.4, "print_time_min": 95 }
```
The service downloads the file, runs e.g. `prusa-slicer --export-gcode --layer-height 0.2 --fill-density 20% --support-material ...`,
reads `filament used [g]` from the G-code footer (or `[mm3]` x density) and returns it. Orders are then stored as `estimate_method = slicer`.
**This contract is implemented on the Formix side but untested against a live slicer**, as I could not run one here.

## 7. Deploy (Vercel + Supabase)

1. Push to GitHub, import the repo in Vercel (framework: Next.js, no extra settings).
2. Add every variable from `.env.local` in Vercel > Settings > Environment Variables; set `NEXT_PUBLIC_SITE_URL` to your real domain.
3. Deploy, attach your domain, and use it in `NEXT_PUBLIC_SITE_URL` and in Supabase > Authentication > URL Configuration.
4. Large models go browser to Supabase Storage directly (signed URL), so Vercel's 4.5 MB request limit does not affect uploads.
5. A VPS works too: `npm run build && npm start` behind Nginx/Caddy.

## 8. Security notes

* Uploads: extension allowlist, size limit (client, server, bucket), content must actually parse as the claimed format,
  executables rejected, stored under random UUID names in a private bucket. Admin downloads use 2-minute signed URLs.
* All tables have RLS on with no policies; only the server (service role) accesses them. Admin routes check the session and `ADMIN_EMAILS`.
* Rate limiting is in-memory (per server instance), which is best-effort on serverless. For real protection add Vercel Firewall / Cloudflare rules.
* Order tracking requires order number + the phone number on the order.
* Abandoned uploads (files never attached to an order) stay in storage. Add a periodic cleanup (Supabase scheduled function) that deletes `uploads` rows older than 7 days with no order.

## 9. Known limitations

* Weight is a calibrated geometric estimate until you connect a slicer (section 6).
* 3MF: all mesh objects in the file are summed; build-item transforms and component placement are not applied.
  Multi-part plates exported from slicers may therefore be mis-measured. Ask customers for single-part STL when in doubt.
* OBJ/STL carry no units: millimetres are assumed.
* Admin Telegram/email alerts are fire-and-forget: if they fail the order is still saved (check server logs) and appears in the dashboard.
* Not built: online payments, customer accounts/order history, WhatsApp Business API (use the Telegram alert and the wa.me links), email to the customer.
* Admin UI strings and all customer strings are bilingual; model/material descriptions are bilingual because you enter both languages.
* I could not render the UI in a browser in my environment: type-checking, a production build, and unit checks of the parsers/estimator/pricing passed, but please click through every page, especially Arabic/RTL and mobile, before launch.

## Project map

```
supabase/schema.sql         tables, RLS, private bucket, seed data
lib/mesh.ts                 STL/OBJ/3MF parsers + geometry metrics (browser and server)
lib/estimator.ts            weight estimation (geometry-v1 + slicer hook)
lib/pricing.ts, quote.ts    pure price formula; server-side quote used for quotes AND orders
lib/i18n/{en,ar}.ts         every UI string
app/api/**                  uploads, quote, orders, track, contact, admin
components/order/           upload + configure + checkout wizard
components/Viewer3D.tsx     Three.js viewer (rotate/zoom/pan/reset)
components/admin/**         dashboard, order editor, catalog, pricing
```
