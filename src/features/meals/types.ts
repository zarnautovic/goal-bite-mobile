export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type MealItem = {
  id: number;
  meal_id: number;
  food_id?: number | null;
  recipe_id?: number | null;
  weight_g: number;
  kcal_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  created_at: string;
  updated_at: string;
};

export type Meal = {
  id: number;
  user_id: number;
  meal_type: MealType;
  eaten_at: string;
  items: MealItem[];
  total_kcal: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  created_at: string;
  updated_at: string;
};

export type DailyTotals = {
  date: string;
  total_kcal: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
};

export type CreateMealPayload = {
  meal_type: MealType;
  eaten_at: string;
  items?: AddMealItemPayload[];
};

export type AddMealItemPayload = {
  food_id?: number;
  recipe_id?: number;
  weight_g: number;
};

export type UpdateMealItemPayload = {
  food_id?: number;
  recipe_id?: number;
  weight_g?: number;
};
