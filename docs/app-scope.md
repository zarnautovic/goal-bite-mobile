# App Scope (MVP)

## In Scope

1. Authentication
- Register
- Login
- Keep session with refresh token flow

2. Foods
- Scan barcode and lookup food
- If not found, create food with barcode
- Manual food creation without barcode
- List foods

3. Meals
- Create meal
- Add one or more items (food/recipe + grams)
- List meals by date
- View meal details

4. Basic progress
- Daily totals
- Daily goal progress

## Out of Scope (for now)

- Advanced charts
- Push notifications
- Offline-first sync
- Multi-language UI
- Admin features

## Success Criteria

- User can log real meals daily in under 60 seconds for common cases.
- Barcode flow and manual entry both work reliably.
- Auth/session handling is stable and transparent to user.
