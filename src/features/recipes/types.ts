export type RecipeIngredient = {
  id: number;
  recipe_id: number;
  food_id: number;
  raw_weight_g: number;
  position?: number;
  created_at: string;
  updated_at: string;
};

export type Recipe = {
  id: number;
  user_id: number;
  name: string;
  kcal_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  yield_weight_g: number;
  ingredients?: RecipeIngredient[];
  created_at: string;
  updated_at: string;
};

export type CreateRecipeIngredientPayload = {
  food_id: number;
  raw_weight_g: number;
  position?: number;
};

export type CreateRecipePayload = {
  name: string;
  yield_weight_g: number;
  ingredients: CreateRecipeIngredientPayload[];
};

export type UpdateRecipePayload = {
  name?: string;
  yield_weight_g?: number;
  ingredients?: CreateRecipeIngredientPayload[];
};
