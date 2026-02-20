import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/src/features/auth/auth-context';
import { listFoods } from '@/src/features/foods/api';
import type { Food } from '@/src/features/foods/types';
import { deleteRecipe, getRecipeByID, updateRecipe } from '@/src/features/recipes/api';
import { APIError } from '@/src/shared/api/types';

type IngredientDraft = {
  id: number;
  food_id: number;
  label: string;
  raw_weight_g: string;
};

function format(value: number) {
  return Number.isFinite(value) ? value.toFixed(1) : '0.0';
}

export default function EditRecipeScreen() {
  const MIN_SEARCH_CHARS = 3;
  const SEARCH_DEBOUNCE_MS = 300;
  const router = useRouter();
  const params = useLocalSearchParams<{ recipeId?: string }>();
  const { authedRequest, user } = useAuth();
  const nextID = useRef(1);
  const searchInputRef = useRef<TextInput>(null);

  const recipeID = Number(params.recipeId);
  const [recipeOwnerID, setRecipeOwnerID] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [yieldWeight, setYieldWeight] = useState('');
  const [ingredients, setIngredients] = useState<IngredientDraft[]>([]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pickerLoading, setPickerLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!recipeID || Number.isNaN(recipeID)) {
        setError('Invalid recipe id');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const recipe = await getRecipeByID(authedRequest, recipeID);
        setRecipeOwnerID(recipe.user_id);
        setName(recipe.name);
        setYieldWeight(String(recipe.yield_weight_g));
        const mapped = (recipe.ingredients ?? []).map((item, idx) => ({
          id: idx + 1,
          food_id: item.food_id,
          label: `Food #${item.food_id}`,
          raw_weight_g: String(item.raw_weight_g),
        }));
        nextID.current = Math.max(mapped.length + 1, 1);
        setIngredients(mapped);
      } catch (err) {
        setError(err instanceof APIError ? err.message : 'Failed to load recipe');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [authedRequest, recipeID]);

  useEffect(() => {
    const hydrateNames = async () => {
      if (ingredients.length === 0) return;
      try {
        const list = await listFoods(authedRequest, 200, 0);
        const names = new Map(list.map((f) => [f.id, f.name]));
        setIngredients((prev) => prev.map((item) => ({ ...item, label: names.get(item.food_id) ?? item.label })));
      } catch {
        // best effort
      }
    };
    void hydrateNames();
  }, [authedRequest, ingredients.length]);

  const foodMap = useMemo(() => {
    const m: Record<number, Food> = {};
    for (const f of foods) m[f.id] = f;
    return m;
  }, [foods]);

  const loadFoods = useCallback(
    async (q = '') => {
      const trimmed = q.trim();
      if (trimmed.length < MIN_SEARCH_CHARS) {
        setFoods([]);
        return;
      }
      setPickerLoading(true);
      try {
        const list = await listFoods(authedRequest, 80, 0, trimmed);
        setFoods(list);
      } catch (err) {
        setError(err instanceof APIError ? err.message : 'Failed to load foods');
      } finally {
        setPickerLoading(false);
      }
    },
    [MIN_SEARCH_CHARS, authedRequest],
  );

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setFoods([]);
      return;
    }
    if (trimmed.length < MIN_SEARCH_CHARS) {
      setFoods([]);
      return;
    }
    const timer = setTimeout(() => {
      void loadFoods(trimmed);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [MIN_SEARCH_CHARS, SEARCH_DEBOUNCE_MS, loadFoods, query]);

  const totals = useMemo(() => {
    let kcal = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;
    for (const item of ingredients) {
      const food = foodMap[item.food_id];
      const grams = Number(item.raw_weight_g);
      if (!food || !grams || Number.isNaN(grams) || grams <= 0) continue;
      const ratio = grams / 100;
      kcal += food.kcal_per_100g * ratio;
      protein += food.protein_per_100g * ratio;
      carbs += food.carbs_per_100g * ratio;
      fat += food.fat_per_100g * ratio;
    }
    return { kcal, protein, carbs, fat };
  }, [foodMap, ingredients]);

  const per100 = useMemo(() => {
    const finalWeight = Number(yieldWeight);
    if (!finalWeight || Number.isNaN(finalWeight) || finalWeight <= 0) {
      return { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    }
    const factor = finalWeight / 100;
    return {
      kcal: totals.kcal / factor,
      protein: totals.protein / factor,
      carbs: totals.carbs / factor,
      fat: totals.fat / factor,
    };
  }, [totals, yieldWeight]);

  const canSubmit = useMemo(() => {
    if (!name.trim()) return false;
    const y = Number(yieldWeight);
    if (!y || Number.isNaN(y) || y <= 0) return false;
    if (ingredients.length === 0) return false;
    for (const row of ingredients) {
      const grams = Number(row.raw_weight_g);
      if (!row.food_id || !grams || Number.isNaN(grams) || grams <= 0) return false;
    }
    return true;
  }, [ingredients, name, yieldWeight]);

  const owner = recipeOwnerID === user?.id;

  const onSave = async () => {
    setSubmitAttempted(true);
    if (!owner) {
      setError('Only the creator can edit this recipe');
      return;
    }
    if (!recipeID || Number.isNaN(recipeID)) {
      setError('Invalid recipe id');
      return;
    }
    if (!canSubmit) {
      setError('Fill recipe name, yield weight and ingredient values');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateRecipe(authedRequest, recipeID, {
        name: name.trim(),
        yield_weight_g: Number(yieldWeight),
        ingredients: ingredients.map((item, index) => ({
          food_id: item.food_id,
          raw_weight_g: Number(item.raw_weight_g),
          position: index + 1,
        })),
      });
      router.replace('/(app)/(tabs)/foods');
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update recipe');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!owner) {
      setError('Only the creator can delete this recipe');
      return;
    }
    if (!recipeID || Number.isNaN(recipeID)) {
      setError('Invalid recipe id');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await deleteRecipe(authedRequest, recipeID);
      router.replace('/(app)/(tabs)/foods');
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to delete recipe');
    } finally {
      setSaving(false);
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
            router.replace('/(app)/(tabs)/foods');
          }}
          style={styles.iconBtn}
        >
          <MaterialIcons color="#122114" name="arrow-back" size={22} />
        </Pressable>
        <Text style={styles.title}>Edit Recipe</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 24 }} /> : null}

      {!loading ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <Text style={styles.label}>Recipe Name</Text>
            <TextInput onChangeText={setName} placeholder="e.g. Grandma's Chicken Stew" style={styles.input} value={name} />
            {submitAttempted && !name.trim() ? <Text style={styles.fieldError}>Recipe name is required.</Text> : null}
          </View>

          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Ingredients</Text>
            <Text style={styles.badge}>{ingredients.length} Items</Text>
          </View>

          <Pressable
            onPress={() => {
              setSearchOpen(true);
              setTimeout(() => searchInputRef.current?.focus(), 60);
            }}
            style={styles.addIngredientBtn}
          >
            <MaterialIcons color="#4cae4f" name="add-circle" size={20} />
            <Text style={styles.addIngredientLabel}>Add Ingredient</Text>
          </Pressable>

          {searchOpen ? (
            <View style={styles.pickerCard}>
              <View style={styles.searchWrap}>
                <MaterialIcons color="#4cae4f" name="search" size={18} />
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={setQuery}
                  placeholder="Search ingredient food (min 3 chars)"
                  ref={searchInputRef}
                  style={styles.searchInput}
                  value={query}
                />
              </View>
              {pickerLoading ? <ActivityIndicator style={{ marginBottom: 8 }} /> : null}
              {query.trim().length > 0 && query.trim().length < MIN_SEARCH_CHARS ? (
                <Text style={styles.searchHint}>Type at least 3 characters to search.</Text>
              ) : null}
              <View style={{ gap: 8 }}>
                {foods.slice(0, 12).map((food) => (
                  <Pressable
                    key={food.id}
                    onPress={() => {
                      const id = nextID.current;
                      nextID.current += 1;
                      setIngredients((prev) => [
                        {
                          id,
                          food_id: food.id,
                          label: food.name,
                          raw_weight_g: '100',
                        },
                        ...prev,
                      ]);
                      setQuery('');
                      setFoods([]);
                    setSearchOpen(false);
                    Keyboard.dismiss();
                    }}
                    style={styles.pickerItem}
                  >
                    <Text style={styles.pickerName}>{food.name}</Text>
                    <Text style={styles.pickerMeta}>{Math.round(food.kcal_per_100g)} kcal / 100g</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          <View style={{ gap: 8 }}>
            {ingredients.map((item) => (
              <View key={item.id} style={styles.ingredientCard}>
                <View style={styles.ingredientIcon}>
                  <MaterialIcons color="#4cae4f" name="lunch-dining" size={20} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ingredientName}>{item.label}</Text>
                  <View style={styles.ingredientInputRow}>
                    <TextInput
                      keyboardType="decimal-pad"
                      onChangeText={(value) =>
                        setIngredients((prev) => prev.map((row) => (row.id === item.id ? { ...row, raw_weight_g: value } : row)))
                      }
                      placeholder="e.g. 200"
                      style={styles.ingredientInput}
                      value={item.raw_weight_g}
                    />
                    <Text style={styles.gramSuffix}>g</Text>
                  </View>
                </View>
                <Pressable onPress={() => setIngredients((prev) => prev.filter((row) => row.id !== item.id))}>
                  <MaterialIcons color="#9ca3af" name="close" size={20} />
                </Pressable>
              </View>
            ))}
          </View>

          <View style={styles.weightCard}>
            <View style={styles.weightHead}>
              <MaterialIcons color="#4cae4f" name="scale" size={18} />
              <Text style={styles.weightTitle}>Final Dish Weight</Text>
            </View>
            <Text style={styles.label}>Total Cooked Weight (g)</Text>
            <TextInput keyboardType="decimal-pad" onChangeText={setYieldWeight} style={styles.input} value={yieldWeight} />
          </View>
          {!owner ? <Text style={styles.error}>Only the creator can edit/delete this recipe.</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.footerHead}>
          <Text style={styles.footerTitle}>Nutrition Per 100g</Text>
          <Text style={styles.footerLive}>Live Calculation</Text>
        </View>
        <View style={styles.grid}>
          <View style={styles.metric}>
            <Text style={styles.metricValue}>{Math.round(per100.kcal)}</Text>
            <Text style={styles.metricLabel}>kcal</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricValue}>{format(per100.protein)}</Text>
            <Text style={styles.metricLabel}>Protein</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricValue}>{format(per100.carbs)}</Text>
            <Text style={styles.metricLabel}>Carbs</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricValue}>{format(per100.fat)}</Text>
            <Text style={styles.metricLabel}>Fat</Text>
          </View>
        </View>
        <Pressable disabled={saving || !owner} onPress={onSave} style={styles.finishBtn}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.finishLabel}>Save Changes</Text>}
        </Pressable>
        {owner ? (
          <Pressable disabled={saving} onPress={onDelete} style={styles.deleteBtn}>
            <Text style={styles.deleteLabel}>Delete Recipe</Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f7f6' },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#edf2ed',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBtn: { width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#122114', fontSize: 20, fontWeight: '800' },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 220, gap: 10 },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#edf2ed', padding: 12 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: '#122114', fontSize: 20, fontWeight: '800' },
  badge: { color: '#4cae4f', backgroundColor: '#ebf8eb', fontSize: 11, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  ingredientCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#f8faf8', borderRadius: 12, borderWidth: 1, borderColor: '#edf2ed', padding: 10 },
  ingredientIcon: { width: 42, height: 42, borderRadius: 10, backgroundColor: '#e9f7e9', alignItems: 'center', justifyContent: 'center' },
  ingredientName: { color: '#122114', fontWeight: '700', marginBottom: 4 },
  ingredientInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ingredientInput: { flex: 1, height: 38, borderRadius: 8, borderWidth: 1, borderColor: '#dce5dc', backgroundColor: '#fff', paddingHorizontal: 10, color: '#122114' },
  gramSuffix: { color: '#6f7e72', fontWeight: '700', fontSize: 12 },
  addIngredientBtn: { height: 50, borderRadius: 12, borderWidth: 2, borderColor: '#bde2be', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, backgroundColor: '#fff' },
  addIngredientLabel: { color: '#4cae4f', fontWeight: '800' },
  pickerCard: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#edf2ed', padding: 10 },
  searchWrap: {
    height: 46,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#dce5dc',
    backgroundColor: '#fff',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  searchInput: { flex: 1, color: '#122114' },
  searchHint: { color: '#6f7e72', fontSize: 12, fontWeight: '600', marginBottom: 8 },
  pickerItem: { borderRadius: 10, borderWidth: 1, borderColor: '#edf2ed', paddingHorizontal: 10, paddingVertical: 8 },
  pickerName: { color: '#122114', fontWeight: '700' },
  pickerMeta: { marginTop: 2, color: '#6f7e72', fontSize: 12 },
  weightCard: { backgroundColor: '#f0f9f0', borderRadius: 14, borderWidth: 1, borderColor: '#dcefdc', padding: 12 },
  weightHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  weightTitle: { color: '#4cae4f', fontWeight: '800', fontSize: 16 },
  label: { color: '#6f7e72', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 },
  input: { height: 46, borderRadius: 11, borderWidth: 1, borderColor: '#dce5dc', backgroundColor: '#fff', paddingHorizontal: 12, color: '#122114' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#edf2ed', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 16 },
  footerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  footerTitle: { color: '#6f7e72', fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  footerLive: { color: '#4cae4f', fontSize: 11, fontWeight: '800' },
  grid: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  metric: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: '#edf2ed', backgroundColor: '#f9faf9', alignItems: 'center', paddingVertical: 7 },
  metricValue: { color: '#122114', fontWeight: '800' },
  metricLabel: { color: '#9aa79d', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  finishBtn: { height: 50, borderRadius: 14, backgroundColor: '#4cae4f', alignItems: 'center', justifyContent: 'center' },
  finishLabel: { color: '#fff', fontWeight: '800', fontSize: 16 },
  fieldError: { color: '#b91c1c', fontWeight: '600', marginTop: 4 },
  deleteBtn: { marginTop: 8, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#dc2626', alignItems: 'center', justifyContent: 'center' },
  deleteLabel: { color: '#dc2626', fontWeight: '800' },
  error: { color: '#b91c1c', fontWeight: '600' },
});
