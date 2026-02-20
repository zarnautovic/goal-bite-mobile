# User Flows

## 1. Register / Login

1. User opens app.
2. User registers or logs in.
3. App stores `access_token` and `refresh_token`.
4. App lands on Home/Dashboard.

## 2. Barcode Food Flow (Found)

1. User taps `Scan Food`.
2. Camera scans barcode.
3. App calls `GET /foods/by-barcode/{barcode}`.
4. If found, app shows food details and action `Add to meal`.

## 3. Barcode Food Flow (Not Found)

1. Barcode lookup returns not found.
2. App opens `Create Food` form with barcode prefilled and locked/editable.
3. User enters nutrition values and saves.
4. App creates food via `POST /foods`.
5. App offers `Add to meal`.

## 4. Manual Food Entry (No Barcode)

1. User taps `Add Food Manually`.
2. User enters name + nutrition fields.
3. App calls `POST /foods` with no barcode.
4. Food is saved and reusable later.

## 5. Create Meal

1. User picks date/time + meal type.
2. User adds one or more items (food/recipe + grams).
3. App submits `POST /meals`.
4. User sees saved meal and updated daily totals.
