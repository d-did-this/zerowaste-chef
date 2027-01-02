# ZeroWaste Chef Architecture Document

## System Overview
ZeroWaste Chef is a pure soft neumorphic smart AI pantry, kitchen scanner, and meal generation application built with Next.js (App Router), Tailwind CSS, TypeScript, and TensorFlow.js.

## Core Invariants
1. **Design System**: Monochromatic cool clay surface (`#E0E5EC`), primary deep emerald (`#004730`), accent green (`#006948`), zero harsh black borders, pure neumorphic raised and sunken shadow hierarchy.
2. **Device Geometry**: Fixed 390px x 844px mobile canvas with 44px outer border radius on desktop screens, 100vw/100vh on mobile screens.
3. **Pantry Inventory Contract**: Real-time hydration from `localStorage` (`zero_waste_pantry_v1`) with item name, Malay name, category, quantity, unit, timestamp, and photo URL.
4. **Meal Generation & Cooking Flow**:
   - Initiated via "Generate Meals" in Pantry or "Cook" tab in bottom navigation.
   - Smooth neumorphic transition loading screen simulating culinary profile alignment.
   - Step 1: Cuisine Preference selection (`CuisinePreferenceView`).
   - Step 2: Kitchen Setup & Appliance hotspot selection (`KitchenSetupView`).
   - Step 3: Curated recipe matching based on available ingredients, selected cuisines, and available appliances.

## Module Map
- `src/app/official_v3.0/page.tsx`: Flagship entry point.
- `src/components/OfficialV3Client.tsx`: Primary controller coordinating Pantry, Scanner HUD, Meal Generation, Smart Grocery Restock, and Modals.
- `src/components/MealTransitionModal.tsx`: Soft neumorphic loading screen with animated progress during culinary matching.
- `src/components/CuisinePreferenceView.tsx`: Step 1 cuisine preference selector with live recipe estimate.
- `src/components/KitchenSetupView.tsx`: Step 2 interactive kitchen appliance canvas with SVG hotspots.
- `src/components/RecipeMatchesView.tsx`: Step 3 Module 2 Bidirectional Recipe Engine (`Pantry to Meals` & `Craving Lookup` modes) with live pantry match scoring, collection/quick filters, and search.
- `src/components/RecipeDetailModal.tsx`: Interactive recipe sheet with bilingual pantry cross-reference, zero-waste substitution hints, missing-item grocery sync, and step-by-step interactive cooking mode with automatic pantry stock deduction.
- `src/components/GroceryRestockView.tsx`: View 6 Smart Grocery Restock queue synced with Module 2 missing ingredients and one-tap restock to Digital Pantry.
- `src/data/recipesCatalog.json`: 250 curated recipes across 5 categories (50 Malay + 50 Chinese + 50 Indian + 50 Borneo + 50 Others), filtered strictly to the 8 canonical ZeroWaste Chef appliances plus basic manual utensils.
- `src/utils/recipesDb.ts`: Rule-based appliance group constraint filter (`applianceGroups`) and bidirectional pantry-to-recipe matching engine.
- `src/utils/ingredientMatcher.ts`: Bilingual English/Malay synonym cluster matcher, staple detector, and local substitution recommender.
- `src/utils/groceryStorage.ts`: `localStorage` persistence (`zerowaste_chef_grocery_v1`) bridging missing recipe ingredients with Digital Pantry restock.
- `src/utils/pantryStorage.ts`: Local storage persistence (`zerowaste_chef_pantry_items_v1`) and state management.
- `src/utils/themeStorage.ts` & `src/components/ThemeSettingsModal.tsx`: Live theme selector (`pandan-hero`, `warm-clay`, `fresh-accents`, `classic-clay`) persisted in `localStorage` (`zerowaste_chef_theme_v1`) via `[data-zw-theme]` CSS tokens in `globals.css`.
- `src/utils/foodSemantics.ts`: Food-category, cuisine, and grocery aisle badge helpers.
- `src/utils/flyToNavAnimation.ts`: Bezier fly-to-nav animations (`launchToNavTab`) and `zw-nav-dock` pulse events linking Scanner, Recipe Detail, and Smart Grocery batch restocks to the bottom navigation tabs.

## Meal Generation Interactive Engine (v3.0 Official — Module 2)
- **Routes & Views**: Integrated directly into `OfficialV3Client.tsx` under `activeTab === "cook-now"`.
- **Three-Stage Progression**:
  1. `mealFlowStep === "cuisines"`: Cuisine Preference View (`CuisinePreferenceView.tsx`).
  2. `mealFlowStep === "appliances"`: Interactive Illustrated Kitchen Canvas (`KitchenSetupView.tsx`).
  3. `mealFlowStep === "recipes"`: Bidirectional Recipe Engine (`RecipeMatchesView.tsx`) + Interactive Cooking Modal (`RecipeDetailModal.tsx`).
- **Bottom Navigation Constraint**: During `activeTab === "cook-now"`, the bottom 4-tab bar is conditionally hidden (`{activeTab !== "cook-now" && ...}`) so that the view's primary green action button sits cleanly at the bottom, matching the exact prototype height without squishing content.
- **Canonical Appliances Contract**: 8 appliances (`microwave`, `blender`, `rice_cooker`, `pot`, `air_fryer`, `stove`, `wok`, `oven`) mapped to `kitchen-appliances.jpg` (aspect ratio 928 / 1152) with exact SVG polygon coordinates, floating pill positions, and strict `applianceGroups` compatibility filtering.

## Published Deliverables & Links (UTeM BAXU3923 Workshop 2 — Group 23)
- **Live Web App (PWA)**: https://cincai.vercel.app
- **Launch Commercial (Landscape, 2:11, 60fps)**: https://youtu.be/KkVtkh2cWpI
- **YouTube Shorts (Vertical 9:16, 0:55, 60fps)**: https://youtube.com/shorts/vS5kk-kMlrg

## Security Hardening & Client-Side Security (Commit `7439130`)
- **Shared Per-IP Rate Limiter (`src/utils/rateLimit.ts`)**: Bounded sliding-window rate limiter with automatic bucket pruning (`x-forwarded-for` / `x-real-ip`).
- **Cloud Vision Proxy Hardening (`src/app/api/classify/route.ts`)**:
  - Per-IP rate limit: 15 requests/minute (`429 Too Many Requests` + `Retry-After`).
  - Base64 payload cap: 2,000,000 chars (~1.5 MB, returns `413 Payload Too Large`).
  - Strict MIME allowlist: `image/jpeg`, `image/png`, `image/webp` (rejects SVG/other types with `400`).
  - Gemini API key moved from URL query string to `x-goog-api-key` HTTP header.
  - Raw upstream error details removed from client JSON responses (logged server-side only).
- **Visitor Counter Anti-Spam (`src/app/api/visitors/route.ts`)**: Per-IP rate limit of 5 increments per 10 minutes on `POST /api/visitors` (excess calls return current count without incrementing).
- **HTTP Security Headers & CSP (`next.config.ts`)**:
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`.
  - Enforcing `Content-Security-Policy` tailored for Next.js, TensorFlow.js (`'wasm-unsafe-eval'`), camera/media (`media-src 'self' blob:`), Google Fonts, Open Food Facts / Unsplash images, TFHub / GCS / jsDelivr model weights, and `'self'` for Vercel Analytics & Speed Insights.
- **Static Audit Verification**: Zero XSS sinks (`dangerouslySetInnerHTML`, `innerHTML`, `eval`), zero `NEXT_PUBLIC_` secret leaks, and strict regex + `encodeURIComponent` validation on `/api/barcode`.
