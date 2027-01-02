<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/app-icon-leaves-dark.png" />
    <img src="assets/app-icon-leaves-light.png" alt="Wellora app icon" width="96" />
  </picture>
</p>

<h1 align="center">Wellora</h1>

<p align="center">
  <b>Fast, accurate food logging for the way India eats.</b><br />
  Type it, say it, search it or scan it. iPhone, Android and web.
</p>

<p align="center">
  <img src="assets/screens/home.jpg" alt="Home: the day's calories, macros and calendar" width="24%" />
  <img src="assets/screens/companion.jpg" alt="Companion: logging a meal by typing it" width="24%" />
  <img src="assets/screens/drink.jpg" alt="Drink sheet: powder, milk, milk brand and sugar" width="24%" />
  <img src="assets/screens/arena.jpg" alt="Arena: your level, with five worlds around the body" width="24%" />
</p>

<p align="center"><sub>Screenshots use demo data.</sub></p>

## Why Wellora

Most calorie apps make you guess the grams in a katori of dal. Wellora starts from how people really eat here: idlis by the piece, sabzi by the katori, chai by the cup, biryani by the plate.

- **Quick to log.** "2 chicken keema paratha for dinner" is a complete entry.
- **Portions that fit the dish.** Pieces, katoris, slices, spoons, glasses, grams or ml, whichever makes sense for that food.
- **Honest numbers.** Every food shows whether its values are verified, estimated or from the community. If a label can't be read, Wellora asks you instead of guessing.
- **Works offline.** Everyday logging happens on the phone, with no AI model behind it. Cloud sync catches up later.

## What it does

### Log a meal

| Way in | How it works |
| :--- | :--- |
| **Companion** | Type or speak a meal in plain words. It also answers questions such as "how much protein is left today?" and "how was my week?" |
| **Search** | Over 4,100 dishes, snacks, drinks and restaurant items built into the app, plus packaged foods from the online directory |
| **Barcode** | Looks up a pack from built-in products, foods shared by other users and Open Food Facts. Not listed? Photograph the nutrition label and check the values |
| **Order screenshot** | Pick a Swiggy or Zomato order screenshot, or paste the text, and log the dishes in it |
| **Usual meals** | A meal you keep having can be logged again in one tap |

**Drinks are built, not guessed.** For tea, hot chocolate, Horlicks and similar drinks, set the powder and sugar in teaspoons or tablespoons, the amount of milk and the type of milk. Nandini, Aavin and Akshayakalpa milks use the dairies' own published figures.

<p align="center">
  <img src="assets/screens/search.jpg" alt="Search results for dosa with calories and macros" width="24%" />
  <img src="assets/screens/timeline.jpg" alt="Nutrition timeline grouped by meal" width="24%" />
  <img src="assets/screens/water.jpg" alt="Water tracking" width="24%" />
  <img src="assets/screens/home-light.jpg" alt="Home in the light theme" width="24%" />
</p>

### See your day

- **Home** shows calories left, protein, carbs, fat and fibre, a calendar of past days, and a timeline you can edit or delete from.
- **Water** tracks different drinks against your daily goal.
- **Your plan** works out calorie, macro and water targets from your body details, activity and goal: lose fat, maintain, build muscle or gain weight.
- **Light and dark themes.**

### Arena, a side of fun

Logging comes first. Arena is an optional extra, and it never rewards eating less.

- **Gym:** plan your gym days, start with ten minutes when you don't feel like it, and log everything you trained, several workouts a day if you like. Watch workouts are picked up automatically.
- **Muscle metals:** every muscle starts as stone and turns to iron, bronze, silver, gold, platinum and diamond as you train it. Your body is worth the metal every muscle has reached.
- **Seasons:** metals start again every three months. Every 30 days there is a check-in with one optional goal, and each season keeps a replay of the body changing.
- **All time:** one ring per season with a notch for every gym day, plus milestones and best moments. It never resets.
- **Family Circle:** small invite-only groups with a shared weekly goal and ready-made cheers. Each person chooses whether to share meals logged, water and steps.
- **Treats, Walk and Trails:** see when a treat fits, track walks and follow city trails.

### Connected to your phone

| | iPhone | Android |
| :--- | :--- | :--- |
| Health data | Apple Health, including Apple Watch | Health Connect, or the phone's own step counter |
| Home screen widgets | Meals and steps | Meals and steps |
| Meal reminders | Yes | Yes |
| Siri and Shortcuts | "Log food in Wellora" | – |

Gym workouts can also be imported from [Hevy](https://www.hevyapp.com/) with your own Hevy Pro API key.

<details>
<summary><b>Built, but switched off</b></summary>

- **Photo of a plate or label read by an AI model:** the server functions are in [`supabase/functions`](supabase/functions) but not deployed. The switch is `PHOTO_AI` in [`features.js`](frontend/src/utils/features.js).
- **Phone number sign-in:** needs an SMS provider. The switch is `PHONE_AUTH` in the same file.

</details>

## Privacy

- **Saved on the device first.** With an account or guest session, meals, water, weight, profile and activity also sync to Supabase, where row-level security limits each person to their own rows.
- **Family Circle** shares only the counts you switch on. Foods, calories and weight are never sent to it.
- **Order screenshots and label photos are read on the device.** The images are not uploaded.
- **What goes out while logging:** online food searches, barcode lookups (including to Open Food Facts), the names of dishes that couldn't be found, and label values you choose to share.
- **Voice** uses the speech recognition built into the phone or browser, which may process audio on its maker's servers.
- **Crash reports and analytics** are off unless you add keys. Events carry names and counts, never meal text or health values.
- **You can delete your account** and its synced data from Settings.

Wellora is a food diary, not medical advice.

## How it works

```mermaid
flowchart LR
    subgraph Device["On the device"]
        Input["Type, voice, search, barcode, screenshot"] --> Parser["Meal parser and portion rules"]
        Foods[("Built-in foods: 4,100+")] --> Parser
        Parser --> Diary[("Local diary")]
        Diary --> Screens["Home, Companion, Arena, widgets"]
        Health["Apple Health / Health Connect"] <--> Screens
    end
    Diary <-->|"sync when online"| Cloud[("Supabase")]
    Directory[("Online food directory")] --> Input
    OFF["Open Food Facts"] -->|"barcodes"| Input
```

| Part | Built with |
| :--- | :--- |
| App | React 19, Vite, Tailwind CSS, Zustand, Framer Motion, Three.js |
| Phone apps | Capacitor, with a native plugin in Swift and Java/Kotlin for health data, scanning, widgets and native sheets |
| Reading text from images | On-device text recognition, with Tesseract.js in the browser |
| Cloud | Supabase: Postgres, sign-in and edge functions |
| Development server (optional) | FastAPI, SQLAlchemy, LangGraph and a local Ollama model |

The app doesn't need the development server. It is used only when a server address is set in the developer settings or with `VITE_API_BASE`.

### Project layout

```text
frontend/
  src/pages/             Home, Companion, Search, Arena, Settings
  src/components/        Cards, sheets and onboarding
  src/utils/             Meal parser, portions, drinks, search, sync, plan
  src/data/              The food database that ships with the app
  local-plugins/wellora/ Native plugin for iOS and Android
  ios/  android/         Phone projects
  tests/                 Regression tests
scripts/                 Build and check the food database
supabase/                Database updates and edge functions
supabase_schema.sql      Main tables and access rules
backend/                 Optional development server
```

## Run it

You need **Node.js 22.12 or newer**.

```bash
git clone https://github.com/itsgoksz/wellora.git
cd wellora/frontend
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

**Use your own Supabase project for development.** The example settings point at Wellora's own. Create a project, run [`supabase_schema.sql`](supabase_schema.sql), [`supabase/food_items_search.sql`](supabase/food_items_search.sql) and [`supabase_seed_foods.sql`](supabase_seed_foods.sql) in its SQL editor, then put its URL and publishable key in `frontend/.env`. The other files in [`supabase/`](supabase) add single features or food updates, and each says what it does at the top.

### Phone apps

Run these from `frontend` after any change to the web code:

```bash
npx vite build
npx cap sync
```

- **iPhone:** open `frontend/ios/App/App.xcodeproj` in Xcode 26 or newer. Runs on iOS 18 and later.
- **Android:** open `frontend/android` in Android Studio with JDK 21. Runs on Android 7 and later. Health Connect needs a newer version.

### Development server (optional)

Needs Python and [Ollama](https://ollama.com/).

```bash
ollama pull gemma3:4b
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

To use it, add `VITE_API_BASE=http://localhost:8000` to `frontend/.env` and restart the app.

## Tests and food data

```bash
cd frontend && npm test
```

```bash
python3 scripts/validate_food_db.py
```

The first command runs the regression tests, which cover the parser, portions, search, scanning and sync. The second, run from the project folder, checks every built-in food for impossible or inconsistent values.

Food values come from published nutrition data, restaurants' and dairies' own figures, and recipes worked out from their ingredients. Anything estimated is marked as an estimate in the app. Packaged food data includes [Open Food Facts](https://world.openfoodfacts.org), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

---

<p align="center">Made by <a href="https://github.com/itsgoksz">itsgoksz</a></p>
