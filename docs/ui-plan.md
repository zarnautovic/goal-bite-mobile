# UI Plan

## Design Direction

Clean and modern:

- bright neutral background
- strong typography hierarchy
- large touch targets
- minimal clutter
- clear primary actions

## Visual Tokens (Initial)

- Radius: 12-16
- Spacing scale: 4, 8, 12, 16, 24, 32
- Font weights: 400, 500, 600, 700
- Primary action color: blue/teal family
- Error color: red
- Success color: green

## Navigation

1. Auth stack
- Welcome
- Login
- Register

2. Main tabs
- Home
- Meals
- Foods
- Profile

3. Modal/stack screens
- Scan Food
- Create/Edit Food
- Create/Edit Meal
- Food Details
- Meal Details

## Core Screens

1. Login / Register
- simple forms
- clear error states

2. Home
- today totals
- quick actions:
  - `Scan food`
  - `Add food manually`
  - `Log meal`

3. Foods
- search/list
- CTA for scan
- CTA for manual add

4. Scan Food
- camera view
- scan feedback
- fallback button to manual entry

5. Create Food
- barcode optional
- required: name, kcal/protein/carbs/fat

6. Meals
- date filter
- daily list
- add meal CTA

## Component Baseline

- `AppButton`
- `AppInput`
- `MacroRow`
- `FoodCard`
- `MealCard`
- `EmptyState`
