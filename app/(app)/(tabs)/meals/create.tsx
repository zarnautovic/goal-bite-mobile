import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/src/features/auth/auth-context';
import { getFoodByID, listFoods } from '@/src/features/foods/api';
import type { Food } from '@/src/features/foods/types';
import { createMeal } from '@/src/features/meals/api';
import type { MealType } from '@/src/features/meals/types';
import { getRecipeByID, listRecipes } from '@/src/features/recipes/api';
import type { Recipe } from '@/src/features/recipes/types';
import { APIError } from '@/src/shared/api/types';

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

type PickerTab = 'foods' | 'recipes';
type DraftItem = {
  id: number;
  label: string;
  kind: PickerTab;
  food_id?: number;
  recipe_id?: number;
  weight_g: string;
  kcal_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
};

function toHHMM(date: Date) {
  const hh = `${date.getHours()}`.padStart(2, '0');
  const mm = `${date.getMinutes()}`.padStart(2, '0');
  return `${hh}:${mm}`;
}

function toLocalDateString(date: Date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function cap(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function CreateMealScreen() {
  const MIN_SEARCH_CHARS = 3;
  const SEARCH_DEBOUNCE_MS = 350;
  const router = useRouter();
  const params = useLocalSearchParams<{
    prefill_kind?: string;
    prefill_id?: string;
    prefill_name?: string;
    prefill_kcal?: string;
    add_food_id?: string;
    add_food_name?: string;
    add_food_kcal?: string;
  }>();
  const { authedRequest } = useAuth();
  const nextID = useRef(1);
  const prefilledRef = useRef(false);
  const addedFoodRef = useRef<string | null>(null);

  const now = useMemo(() => new Date(), []);
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [date, setDate] = useState(toLocalDateString(now));
  const [time, setTime] = useState(toHHMM(now));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<PickerTab>('foods');
  const [query, setQuery] = useState('');
  const [pickerLoading, setPickerLoading] = useState(false);
  const [foods, setFoods] = useState<Food[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [items, setItems] = useState<DraftItem[]>([]);

  useEffect(() => {
    const run = async () => {
      if (prefilledRef.current) return;
      const kind = params.prefill_kind;
      const id = Number(params.prefill_id);
      if (!kind || !id || Number.isNaN(id)) return;
      prefilledRef.current = true;
      const prefillName = typeof params.prefill_name === 'string' ? params.prefill_name.trim() : '';
      const prefillKcal = Number(params.prefill_kcal);
      if (prefillName && !Number.isNaN(prefillKcal) && prefillKcal >= 0) {
        const draft: DraftItem = {
          id: nextID.current,
          label: prefillName,
          kind: kind === 'recipe' ? 'recipes' : 'foods',
          weight_g: '100',
          kcal_per_100g: prefillKcal,
          protein_per_100g: 0,
          carbs_per_100g: 0,
          fat_per_100g: 0,
          ...(kind === 'recipe' ? { recipe_id: id } : { food_id: id }),
        };
        nextID.current += 1;
        setItems([draft]);
      }
      try {
        if (kind === 'food') {
          const food = await getFoodByID(authedRequest, id);
          setItems((prev) => {
            const withoutStale = prev.filter((item) => item.food_id !== food.id);
            return [
              ...withoutStale,
              {
                id: nextID.current++,
                label: food.name,
                kind: 'foods',
                food_id: food.id,
                weight_g: '100',
                kcal_per_100g: food.kcal_per_100g,
                protein_per_100g: food.protein_per_100g,
                carbs_per_100g: food.carbs_per_100g,
                fat_per_100g: food.fat_per_100g,
              },
            ];
          });
          return;
        }
        if (kind === 'recipe') {
          const recipe = await getRecipeByID(authedRequest, id);
          setItems((prev) => {
            const withoutStale = prev.filter((item) => item.recipe_id !== recipe.id);
            return [
              ...withoutStale,
              {
                id: nextID.current++,
                label: recipe.name,
                kind: 'recipes',
                recipe_id: recipe.id,
                weight_g: '100',
                kcal_per_100g: recipe.kcal_per_100g,
                protein_per_100g: recipe.protein_per_100g,
                carbs_per_100g: recipe.carbs_per_100g,
                fat_per_100g: recipe.fat_per_100g,
              },
            ];
          });
        }
      } catch (err) {
        setError(err instanceof APIError ? err.message : 'Failed to prefill meal item');
      }
    };
    void run();
  }, [authedRequest, params.prefill_id, params.prefill_kind, params.prefill_kcal, params.prefill_name]);

  const loadPicker = useCallback(
    async (queryOverride?: string) => {
      setPickerLoading(true);
      try {
        const q = queryOverride ?? query;
        const [nextFoods, nextRecipes] = await Promise.all([
          listFoods(authedRequest, 40, 0, q),
          listRecipes(authedRequest, 40, 0, q),
        ]);
        setFoods(nextFoods);
        setRecipes(nextRecipes);
      } catch (err) {
        setError(err instanceof APIError ? err.message : 'Failed to load foods/recipes');
      } finally {
        setPickerLoading(false);
      }
    },
    [authedRequest, query],
  );

  useEffect(() => {
    if (!pickerOpen) {
      return;
    }
    const trimmed = query.trim();
    if (!trimmed) {
      void loadPicker('');
      return;
    }
    if (trimmed.length < MIN_SEARCH_CHARS) {
      return;
    }
    const timer = setTimeout(() => {
      void loadPicker(trimmed);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [MIN_SEARCH_CHARS, SEARCH_DEBOUNCE_MS, loadPicker, pickerOpen, query]);

  const totals = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        const grams = Number(item.weight_g);
        if (!grams || Number.isNaN(grams) || grams <= 0) {
          return acc;
        }
        const ratio = grams / 100;
        acc.kcal += item.kcal_per_100g * ratio;
        acc.protein += item.protein_per_100g * ratio;
        acc.carbs += item.carbs_per_100g * ratio;
        acc.fat += item.fat_per_100g * ratio;
        return acc;
      },
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    );
  }, [items]);

  const canSubmit = useMemo(() => {
    if (!date.trim() || !time.trim() || !mealType) {
      return false;
    }
    for (const item of items) {
      const grams = Number(item.weight_g);
      if (!grams || Number.isNaN(grams) || grams <= 0) {
        return false;
      }
      if (!item.food_id && !item.recipe_id) {
        return false;
      }
    }
    return true;
  }, [date, items, mealType, time]);

  const addFood = (food: Food) => {
    const id = nextID.current;
    nextID.current += 1;
    setItems((prev) => [
      ...prev,
      {
        id,
        label: food.name,
        kind: 'foods',
        food_id: food.id,
        weight_g: '100',
        kcal_per_100g: food.kcal_per_100g,
        protein_per_100g: food.protein_per_100g,
        carbs_per_100g: food.carbs_per_100g,
        fat_per_100g: food.fat_per_100g,
      },
    ]);
  };

  useEffect(() => {
    const run = async () => {
      const addFoodID = Number(params.add_food_id);
      if (!addFoodID || Number.isNaN(addFoodID)) {
        return;
      }
      if (addedFoodRef.current === String(addFoodID)) {
        return;
      }
      addedFoodRef.current = String(addFoodID);
      const addFoodName = typeof params.add_food_name === 'string' ? params.add_food_name.trim() : '';
      const addFoodKcal = Number(params.add_food_kcal);
      if (addFoodName && !Number.isNaN(addFoodKcal) && addFoodKcal >= 0) {
        setItems((prev) => {
          if (prev.some((item) => item.food_id === addFoodID)) {
            return prev;
          }
          return [
            ...prev,
            {
              id: nextID.current++,
              label: addFoodName,
              kind: 'foods',
              food_id: addFoodID,
              weight_g: '100',
              kcal_per_100g: addFoodKcal,
              protein_per_100g: 0,
              carbs_per_100g: 0,
              fat_per_100g: 0,
            },
          ];
        });
      }
      try {
        const food = await getFoodByID(authedRequest, addFoodID);
        setItems((prev) => {
          const filtered = prev.filter((item) => item.food_id !== food.id);
          return [
            ...filtered,
            {
              id: nextID.current++,
              label: food.name,
              kind: 'foods',
              food_id: food.id,
              weight_g: '100',
              kcal_per_100g: food.kcal_per_100g,
              protein_per_100g: food.protein_per_100g,
              carbs_per_100g: food.carbs_per_100g,
              fat_per_100g: food.fat_per_100g,
            },
          ];
        });
      } catch (err) {
        setError(err instanceof APIError ? err.message : 'Failed to add scanned food');
      }
    };
    void run();
  }, [authedRequest, params.add_food_id, params.add_food_kcal, params.add_food_name]);

  const addRecipe = (recipe: Recipe) => {
    const id = nextID.current;
    nextID.current += 1;
    setItems((prev) => [
      ...prev,
      {
        id,
        label: recipe.name,
        kind: 'recipes',
        recipe_id: recipe.id,
        weight_g: '100',
        kcal_per_100g: recipe.kcal_per_100g,
        protein_per_100g: recipe.protein_per_100g,
        carbs_per_100g: recipe.carbs_per_100g,
        fat_per_100g: recipe.fat_per_100g,
      },
    ]);
  };

  const onSubmit = async () => {
    if (!canSubmit) {
      setError('Fill meal info and valid item weights');
      return;
    }

    const eatenAt = new Date(`${date}T${time}:00`);
    if (Number.isNaN(eatenAt.getTime())) {
      setError('Invalid date/time');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await createMeal(authedRequest, {
        meal_type: mealType,
        eaten_at: eatenAt.toISOString(),
        items: items.map((item) => ({
          food_id: item.food_id,
          recipe_id: item.recipe_id,
          weight_g: Number(item.weight_g),
        })),
      });
      router.replace('/(app)/(tabs)/meals');
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to create meal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
              return;
            }
            router.replace('/(app)/(tabs)/meals');
          }}
          style={styles.iconBtn}
        >
          <MaterialIcons color="#122114" name="arrow-back" size={22} />
        </Pressable>
        <Text style={styles.headerTitle}>Log Meal</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.segmentWrap}>
          {MEAL_TYPES.map((type) => {
            const active = mealType === type;
            return (
              <Pressable key={type} onPress={() => setMealType(type)} style={[styles.segmentChip, active ? styles.segmentChipActive : null]}>
                <Text style={[styles.segmentLabel, active ? styles.segmentLabelActive : null]}>{cap(type)}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Meal Time</Text>
        <View style={styles.timeRow}>
          <TextInput onChangeText={setDate} placeholder="YYYY-MM-DD" style={[styles.input, { flex: 1 }]} value={date} />
          <TextInput onChangeText={setTime} placeholder="HH:MM" style={[styles.input, { width: 100 }]} value={time} />
        </View>

        <View style={styles.itemsHeader}>
          <Text style={styles.sectionTitle}>Added Items</Text>
          <Text style={styles.itemsCount}>{items.length} Items</Text>
        </View>

        <View style={{ gap: 10 }}>
          {items.map((item) => (
            <View key={item.id} style={styles.itemCard}>
              <View style={styles.itemIcon}>
                <MaterialIcons color="#4cae4f" name={item.kind === 'foods' ? 'restaurant' : 'menu-book'} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{item.label}</Text>
                <Text style={styles.itemMeta}>
                  {Math.round(item.kcal_per_100g)} kcal / 100g {item.kind === 'recipes' ? '• Recipe' : '• Food'}
                </Text>
              </View>
              <View style={styles.weightRow}>
                <TextInput
                  keyboardType="decimal-pad"
                  onChangeText={(value) =>
                    setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, weight_g: value } : row)))
                  }
                  style={styles.weightInput}
                  value={item.weight_g}
                />
                <Text style={styles.weightLabel}>g</Text>
                <Pressable onPress={() => setItems((prev) => prev.filter((row) => row.id !== item.id))}>
                  <MaterialIcons color="#c1c7c2" name="delete" size={20} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        <Pressable
          onPress={() => {
            setPickerOpen((prev) => !prev);
            if (!pickerOpen) {
              void loadPicker('');
            }
          }}
          style={styles.searchAddBtn}
        >
          <MaterialIcons color="#6f7e72" name="search" size={18} />
          <Text style={styles.searchAddLabel}>Search to Add More</Text>
        </Pressable>

        {pickerOpen ? (
          <View style={styles.pickerCard}>
            <View style={styles.pickerTabs}>
              <Pressable onPress={() => setPickerTab('foods')} style={[styles.pickerTabBtn, pickerTab === 'foods' ? styles.pickerTabBtnActive : null]}>
                <Text style={[styles.pickerTabLabel, pickerTab === 'foods' ? styles.pickerTabLabelActive : null]}>Foods</Text>
              </Pressable>
              <Pressable onPress={() => setPickerTab('recipes')} style={[styles.pickerTabBtn, pickerTab === 'recipes' ? styles.pickerTabBtnActive : null]}>
                <Text style={[styles.pickerTabLabel, pickerTab === 'recipes' ? styles.pickerTabLabelActive : null]}>Recipes</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(app)/(tabs)/foods/scan',
                  params: { return_to_meal_create: '1' },
                })
              }
              style={styles.pickerScanBtn}
            >
              <MaterialIcons color="#4cae4f" name="qr-code-scanner" size={18} />
              <Text style={styles.pickerScanLabel}>Scan Barcode to Add Food</Text>
            </Pressable>

            <View style={styles.pickerSearchWrap}>
              <MaterialIcons color="#4cae4f" name="search" size={18} />
              <TextInput
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={setQuery}
                placeholder="Search foods or recipes..."
                style={styles.pickerSearch}
                value={query}
              />
            </View>

            {pickerLoading ? <ActivityIndicator style={{ marginVertical: 8 }} /> : null}
            <View style={{ gap: 8 }}>
              {(pickerTab === 'foods' ? foods : recipes).slice(0, 8).map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    if (pickerTab === 'foods') {
                      addFood(item as Food);
                    } else {
                      addRecipe(item as Recipe);
                    }
                  }}
                  style={styles.sourceItem}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sourceTitle}>{item.name}</Text>
                    <Text style={styles.sourceMeta}>{Math.round(item.kcal_per_100g)} kcal / 100g</Text>
                  </View>
                  <MaterialIcons color="#4cae4f" name="add-circle" size={20} />
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View style={styles.bottomBar}>
        <Text style={styles.summaryLabel}>Total Meal Nutrition</Text>
        <View style={styles.summaryGrid}>
          <View style={[styles.summaryCell, { backgroundColor: '#e9f7e9' }]}>
            <Text style={styles.summaryValue}>{Math.round(totals.kcal)}</Text>
            <Text style={styles.summaryKey}>kcal</Text>
          </View>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryValue}>{Math.round(totals.protein)}g</Text>
            <Text style={styles.summaryKey}>Prot</Text>
          </View>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryValue}>{Math.round(totals.carbs)}g</Text>
            <Text style={styles.summaryKey}>Carbs</Text>
          </View>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryValue}>{Math.round(totals.fat)}g</Text>
            <Text style={styles.summaryKey}>Fat</Text>
          </View>
        </View>

        <Pressable disabled={!canSubmit || loading} onPress={onSubmit} style={styles.submitBtn}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitLabel}>Save Meal</Text>}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f7f6' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#edf2ed',
  },
  iconBtn: { width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#122114', fontSize: 20, fontWeight: '800' },
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 210, gap: 10 },
  segmentWrap: {
    backgroundColor: '#eaf0ea',
    borderRadius: 14,
    padding: 5,
    flexDirection: 'row',
    gap: 4,
  },
  segmentChip: { flex: 1, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmentChipActive: { backgroundColor: '#fff' },
  segmentLabel: { color: '#6f7e72', fontSize: 12, fontWeight: '700' },
  segmentLabelActive: { color: '#4cae4f' },
  sectionLabel: { marginTop: 10, color: '#6f7e72', fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  timeRow: { marginTop: 6, flexDirection: 'row', gap: 8 },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dce5dc',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    color: '#122114',
    fontWeight: '600',
  },
  itemsHeader: { marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: '#122114', fontSize: 20, fontWeight: '800' },
  itemsCount: { color: '#9aa79d', fontWeight: '700', fontSize: 11, textTransform: 'uppercase' },
  itemCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#edf2ed',
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemIcon: { width: 42, height: 42, borderRadius: 10, backgroundColor: '#e9f7e9', alignItems: 'center', justifyContent: 'center' },
  itemTitle: { color: '#122114', fontSize: 15, fontWeight: '800' },
  itemMeta: { marginTop: 3, color: '#6f7e72', fontSize: 11, fontWeight: '700' },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  weightInput: {
    width: 58,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f2f5f2',
    textAlign: 'center',
    fontWeight: '800',
    color: '#122114',
  },
  weightLabel: { color: '#a3ada5', fontWeight: '700', fontSize: 12 },
  searchAddBtn: {
    marginTop: 4,
    borderWidth: 2,
    borderColor: '#dce5dc',
    borderStyle: 'dashed',
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    flexDirection: 'row',
  },
  searchAddLabel: { color: '#6f7e72', fontWeight: '700' },
  pickerCard: { marginTop: 8, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#edf2ed', padding: 10 },
  pickerTabs: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  pickerTabBtn: { flex: 1, height: 34, borderRadius: 10, borderWidth: 1, borderColor: '#dce5dc', alignItems: 'center', justifyContent: 'center' },
  pickerTabBtnActive: { borderColor: '#4cae4f', backgroundColor: '#e9f7e9' },
  pickerTabLabel: { color: '#6f7e72', fontWeight: '700', fontSize: 12 },
  pickerTabLabelActive: { color: '#3f9d45' },
  pickerScanBtn: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bde2be',
    backgroundColor: '#ecf8ec',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 8,
  },
  pickerScanLabel: { color: '#3f9d45', fontWeight: '800', fontSize: 12 },
  pickerSearchWrap: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dce5dc',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  pickerSearch: { flex: 1, color: '#122114' },
  sourceItem: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#edf2ed',
    paddingHorizontal: 10,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sourceTitle: { color: '#122114', fontWeight: '700' },
  sourceMeta: { marginTop: 2, color: '#6f7e72', fontSize: 11, fontWeight: '600' },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#edf2ed',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },
  summaryLabel: { color: '#9aa79d', fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8 },
  summaryGrid: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  summaryCell: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#edf2ed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f9faf9',
  },
  summaryValue: { color: '#122114', fontSize: 16, fontWeight: '800' },
  summaryKey: { marginTop: 2, color: '#6f7e72', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  submitBtn: { height: 50, borderRadius: 14, backgroundColor: '#4cae4f', alignItems: 'center', justifyContent: 'center' },
  submitLabel: { color: '#fff', fontSize: 17, fontWeight: '800' },
  error: { marginTop: 4, color: '#b91c1c', fontWeight: '600' },
});
