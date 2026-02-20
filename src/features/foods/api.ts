import type { CreateFoodPayload, Food, UpdateFoodPayload } from './types';

type AuthedRequest = <T>(
  path: string,
  options?: { method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown },
) => Promise<T>;

export function listFoods(authedRequest: AuthedRequest, limit = 50, offset = 0, query = '') {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  const q = query.trim();
  if (q) {
    params.set('q', q);
  }
  return authedRequest<Food[]>(`/api/v1/foods?${params.toString()}`);
}

export function getFoodByBarcode(authedRequest: AuthedRequest, barcode: string) {
  return authedRequest<Food>(`/api/v1/foods/by-barcode/${encodeURIComponent(barcode)}`);
}

export function getFoodByID(authedRequest: AuthedRequest, foodID: number) {
  return authedRequest<Food>(`/api/v1/foods/${foodID}`);
}

export function createFood(authedRequest: AuthedRequest, payload: CreateFoodPayload) {
  return authedRequest<Food>('/api/v1/foods', {
    method: 'POST',
    body: payload,
  });
}

export function deleteFood(authedRequest: AuthedRequest, foodID: number) {
  return authedRequest<void>(`/api/v1/foods/${foodID}`, {
    method: 'DELETE',
  });
}

export function updateFood(authedRequest: AuthedRequest, foodID: number, payload: UpdateFoodPayload) {
  return authedRequest<Food>(`/api/v1/foods/${foodID}`, {
    method: 'PATCH',
    body: payload,
  });
}
