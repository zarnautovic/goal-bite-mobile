# Nutrition Mobile

Mobile app for the Nutrition API.

## Goal

Build a clean, modern mobile app that supports:

- auth (register/login)
- food lookup by barcode
- manual food creation (without barcode)
- meal logging with food/recipe items
- basic progress views

## Planned Stack

- React Native + Expo
- TanStack Query
- React Hook Form + Zod
- Expo SecureStore for tokens

## Project Docs

- `docs/app-scope.md`
- `docs/user-flows.md`
- `docs/api-integration.md`
- `docs/ui-plan.md`
- `docs/backlog.md`

## API Project

Backend lives in sibling folder:

- `../goal-bite-api`

## Get Started

1. Install dependencies:

```bash
npm install
```

2. Configure env:

```bash
cp .env.example .env
```

Set `EXPO_PUBLIC_API_BASE_URL`:

- iOS simulator: `http://localhost:8080`
- Android emulator: `http://10.0.2.2:8080`
- real phone: `http://<your-lan-ip>:8080`

3. Start app:

```bash
npx expo start
```

4. Open on:

- iOS simulator
- Android emulator
- Expo Go on real device
