# API Integration

## Base

- API base URL from environment config.
- Use Bearer token for protected routes.

## Auth

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

## Foods

- `POST /api/v1/foods`
- `GET /api/v1/foods`
- `GET /api/v1/foods/{id}`
- `PATCH /api/v1/foods/{id}`
- `GET /api/v1/foods/by-barcode/{barcode}`

## Meals / Progress

- `POST /api/v1/meals`
- `GET /api/v1/meals?date=YYYY-MM-DD&limit=20&offset=0`
- `GET /api/v1/meals/{id}`
- `GET /api/v1/daily-totals?date=YYYY-MM-DD`
- `GET /api/v1/progress/daily?date=YYYY-MM-DD`

## Error Handling Rules

1. Always parse envelope:
- `error.code`
- `error.message`
- `error.request_id`

2. UX behavior:
- `unauthorized`: trigger refresh flow, then redirect login if refresh fails.
- `invalid_*`: show form validation message.
- `*_not_found`: show empty state or create option.
- `rate_limited`: show retry message.

## Token Strategy

1. Store tokens in SecureStore.
2. Attach access token on requests.
3. On 401, try one refresh.
4. Retry original request once.
5. If refresh fails, clear session and go login.
