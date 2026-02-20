export type Food = {
  id: number;
  user_id: number;
  name: string;
  brand_name?: string | null;
  barcode?: string | null;
  kcal_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  created_at: string;
  updated_at: string;
};

export type CreateFoodPayload = {
  name: string;
  brand_name?: string;
  barcode?: string;
  kcal_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
};

export type UpdateFoodPayload = {
  name?: string;
  brand_name?: string;
  barcode?: string;
  kcal_per_100g?: number;
  protein_per_100g?: number;
  carbs_per_100g?: number;
  fat_per_100g?: number;
};
