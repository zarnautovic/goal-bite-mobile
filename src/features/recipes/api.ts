import type { CreateRecipePayload, Recipe, UpdateRecipePayload } from './types';

type AuthedRequest = <T>(
  path: string,
  options?: { method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown },
) => Promise<T>;

export function listRecipes(authedRequest: AuthedRequest, limit = 50, offset = 0, query = '') {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  const q = query.trim();
  if (q) {
    params.set('q', q);
  }
  return authedRequest<Recipe[]>(`/api/v1/recipes?${params.toString()}`);
}

export function getRecipeByID(authedRequest: AuthedRequest, recipeID: number) {
  return authedRequest<Recipe>(`/api/v1/recipes/${recipeID}`);
}

export function createRecipe(authedRequest: AuthedRequest, payload: CreateRecipePayload) {
  return authedRequest<Recipe>('/api/v1/recipes', {
    method: 'POST',
    body: payload,
  });
}

export function updateRecipe(authedRequest: AuthedRequest, recipeID: number, payload: UpdateRecipePayload) {
  return authedRequest<Recipe>(`/api/v1/recipes/${recipeID}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteRecipe(authedRequest: AuthedRequest, recipeID: number) {
  return authedRequest<void>(`/api/v1/recipes/${recipeID}`, {
    method: 'DELETE',
  });
}
