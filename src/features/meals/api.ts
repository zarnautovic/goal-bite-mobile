import type { AddMealItemPayload, CreateMealPayload, DailyTotals, Meal, MealItem, UpdateMealItemPayload } from './types';

type AuthedRequest = <T>(
  path: string,
  options?: { method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown },
) => Promise<T>;

export function listMeals(authedRequest: AuthedRequest, date: string, limit = 50, offset = 0) {
  const params = new URLSearchParams({
    date,
    limit: String(limit),
    offset: String(offset),
  });
  return authedRequest<Meal[]>(`/api/v1/meals?${params.toString()}`);
}

export function getMealByID(authedRequest: AuthedRequest, mealID: number) {
  return authedRequest<Meal>(`/api/v1/meals/${mealID}`);
}

export function getDailyTotals(authedRequest: AuthedRequest, date: string) {
  const params = new URLSearchParams({ date });
  return authedRequest<DailyTotals>(`/api/v1/daily-totals?${params.toString()}`);
}

export function createMeal(authedRequest: AuthedRequest, payload: CreateMealPayload) {
  return authedRequest<Meal>('/api/v1/meals', {
    method: 'POST',
    body: payload,
  });
}

export function addMealItem(authedRequest: AuthedRequest, mealID: number, payload: AddMealItemPayload) {
  return authedRequest<MealItem>(`/api/v1/meals/${mealID}/items`, {
    method: 'POST',
    body: payload,
  });
}

export function updateMealItem(
  authedRequest: AuthedRequest,
  mealID: number,
  itemID: number,
  payload: UpdateMealItemPayload,
) {
  return authedRequest<MealItem>(`/api/v1/meals/${mealID}/items/${itemID}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteMealItem(authedRequest: AuthedRequest, mealID: number, itemID: number) {
  return authedRequest<void>(`/api/v1/meals/${mealID}/items/${itemID}`, {
    method: 'DELETE',
  });
}
