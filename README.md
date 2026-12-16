# FoodLens

**Know what's inside.** A native Android food-product scanner: point the camera at a barcode, see real product data from Open Food Facts, compare products, and keep a personal pantry.

## Stack

- Expo SDK 58 · React Native 0.88 · TypeScript · Expo Router
- `expo-camera` (live barcode scanning), `expo-sqlite` (product cache), `expo-image-picker` (barcode photo), `expo-speech` (read-aloud), `expo-haptics`, Reanimated, Zustand, AsyncStorage
- Product data: Open Food Facts API v2 (product lookup + search), normalized and cached locally

## Project layout

```
src/
  app/                  Expo Router routes (tabs + stack screens)
  components/           UI kit, brand, navigation
  features/             home, explore, scanner, products, comparison, profile, history, saved, pantry, ingredients
  services/products/    Open Food Facts provider, search, SQLite cache, repository
  store/                Zustand app store (guest data, persisted to AsyncStorage)
  theme/  i18n/  types/  utils/  data/
```

## Commands

Run everything from this directory (`foodscaner/`):

```bash
npm install
npx expo start --go --tunnel ngrok   # Expo Go on a physical Android phone
npx tsc --noEmit                     # typecheck
npx expo lint                        # lint
```

If LAN fails, the `--tunnel ngrok` flag exposes Metro through a tunnel (requires `@expo/ngrok`, installed on demand).

## Physical Android testing

1. Phone and laptop on the same network (or use tunnel mode).
2. `npx expo start --go --tunnel ngrok`
3. Scan the QR code with Expo Go, or open the `exp://` link.
4. Scan tab → allow camera permission → point at any EAN/UPC barcode.

Manual entry works without a camera. Product details, compare, pantry, history and saved lists all persist on-device for guests.

## Backend (Phase 3)

`backend/` is a modular Express + TypeScript API backed by Supabase Postgres.

```bash
cd backend
cp .env.example .env   # set DATABASE_URL to your Supabase Postgres URI
npm install
psql "$DATABASE_URL" -f supabase/schema.sql   # or paste schema.sql into the Supabase SQL editor
npm run dev            # http://localhost:5000
```

Endpoints: `GET /api/health`, `GET /api/products/barcode/:code` (catalog → OFF provider → cache),
`GET /api/products/search`, `GET /api/products/:id`, `POST /api/products/compare`,
`GET /api/ingredients/:name`.

Point the app at it during device testing — the Expo tunnel does **not** expose the backend,
so use your laptop's LAN IP:

```bash
# find IPv4 with `ipconfig`, then create foodscaner/.env:
EXPO_PUBLIC_API_URL=http://192.168.1.5:5000
```

Without `EXPO_PUBLIC_API_URL` the app queries Open Food Facts directly — everything still works.

### Optional cloud sync (Supabase Auth, free tier)

Add to `foodscaner/.env` (values from Supabase → Project Settings → API):

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Then enable Email auth in Supabase → Authentication → Providers, and run
`backend/supabase/schema.sql` so the personal tables exist. Profile → Account
shows sign-in; guest data (history, saved, pantry, preferences) syncs on sign-in.

## Notes

- Product data and images come from Open Food Facts (ODbL). Attribution is shown on product pages.
- Ingredient explanations are pending a verified dictionary; FoodLens does not invent them.
- Backend catalog (Supabase/Postgres), packaging OCR, auth sync and receipts are planned for later phases.
