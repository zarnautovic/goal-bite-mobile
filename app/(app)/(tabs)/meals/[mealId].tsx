import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/src/features/auth/auth-context';
import { listFoods } from '@/src/features/foods/api';
import { deleteMealItem, getMealByID, updateMealItem } from '@/src/features/meals/api';
import type { Meal, MealItem } from '@/src/features/meals/types';
import { listRecipes } from '@/src/features/recipes/api';
import { APIError } from '@/src/shared/api/types';

function cap(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function prettyDateTime(iso: string) {
  return new Date(iso).toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function itemTotals(item: MealItem) {
  const factor = item.weight_g / 100;
  return {
    kcal: item.kcal_per_100g * factor,
    protein: item.protein_per_100g * factor,
    carbs: item.carbs_per_100g * factor,
    fat: item.fat_per_100g * factor,
  };
}

function itemSourceLabel(item: MealItem, foodNames: Record<number, string>, recipeNames: Record<number, string>) {
  if (item.food_id) {
    return foodNames[item.food_id] ?? `Food #${item.food_id}`;
  }
  if (item.recipe_id) {
    return recipeNames[item.recipe_id] ?? `Recipe #${item.recipe_id}`;
  }
  return 'Unknown Source';
}

function safeNumber(value: unknown, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export default function MealDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mealId?: string }>();
  const { authedRequest } = useAuth();

  const mealID = Number(params.mealId);
  const [meal, setMeal] = useState<Meal | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingItemID, setEditingItemID] = useState<number | null>(null);
  const [editingWeight, setEditingWeight] = useState('');
  const [itemActionLoadingID, setItemActionLoadingID] = useState<number | null>(null);
  const [foodNames, setFoodNames] = useState<Record<number, string>>({});
  const [recipeNames, setRecipeNames] = useState<Record<number, string>>({});

  const load = useCallback(
    async (opts?: { refresh?: boolean }) => {
      if (!mealID || Number.isNaN(mealID)) {
        setError('Invalid meal id');
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (opts?.refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const mealPromise = getMealByID(authedRequest, mealID);
        const lookupPromise = Promise.allSettled([listFoods(authedRequest, 100, 0), listRecipes(authedRequest, 100, 0)]);

        const data = await mealPromise;
        setMeal(data);

        const lookupResults = await lookupPromise;
        const foodsResult = lookupResults[0];
        const recipesResult = lookupResults[1];

        if (foodsResult.status === 'fulfilled') {
          const foodMap: Record<number, string> = {};
          for (const food of foodsResult.value) {
            foodMap[food.id] = food.name;
          }
          setFoodNames(foodMap);
        }

        if (recipesResult.status === 'fulfilled') {
          const recipeMap: Record<number, string> = {};
          for (const recipe of recipesResult.value) {
            recipeMap[recipe.id] = recipe.name;
          }
          setRecipeNames(recipeMap);
        }
      } catch (err) {
        setError(err instanceof APIError ? err.message : 'Failed to load meal');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authedRequest, mealID],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const startEdit = (item: MealItem) => {
    setEditingItemID(item.id);
    setEditingWeight(String(item.weight_g));
    setError(null);
  };

  const cancelEdit = () => {
    setEditingItemID(null);
    setEditingWeight('');
  };

  const saveEdit = async (item: MealItem) => {
    if (!mealID || Number.isNaN(mealID)) {
      setError('Invalid meal id');
      return;
    }

    const grams = Number(editingWeight);
    if (!grams || Number.isNaN(grams) || grams <= 0) {
      setError('Weight must be a positive number');
      return;
    }

    setItemActionLoadingID(item.id);
    setError(null);
    try {
      await updateMealItem(authedRequest, mealID, item.id, { weight_g: grams });
      cancelEdit();
      await load({ refresh: true });
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update meal item');
    } finally {
      setItemActionLoadingID(null);
    }
  };

  const confirmDelete = (item: MealItem) => {
    Alert.alert('Delete Item', 'Are you sure you want to remove this item from the meal?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void removeItem(item);
        },
      },
    ]);
  };

  const removeItem = async (item: MealItem) => {
    if (!mealID || Number.isNaN(mealID)) {
      setError('Invalid meal id');
      return;
    }

    setItemActionLoadingID(item.id);
    setError(null);
    try {
      await deleteMealItem(authedRequest, mealID, item.id);
      if (editingItemID === item.id) {
        cancelEdit();
      }
      await load({ refresh: true });
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to delete meal item');
    } finally {
      setItemActionLoadingID(null);
    }
  };

  const mealItems = meal?.items ?? [];
  const empty = useMemo(() => !loading && Boolean(meal) && mealItems.length === 0, [loading, meal, mealItems.length]);

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      {meal ? (
        <>
          <View style={styles.headerCard}>
            <Text style={styles.headerTitle}>{cap(meal.meal_type)}</Text>
            <Text style={styles.headerMeta}>{prettyDateTime(meal.eaten_at)}</Text>
            <Text style={styles.headerTotals}>
              {safeNumber(meal.total_kcal)} kcal | P {safeNumber(meal.total_protein_g).toFixed(1)}g | C{' '}
              {safeNumber(meal.total_carbs_g).toFixed(1)}g | F {safeNumber(meal.total_fat_g).toFixed(1)}g
            </Text>
          </View>

          <Pressable
            onPress={() =>
              router.push({ pathname: '/(app)/(tabs)/meals/add-item', params: { mealId: String(meal.id) } })
            }
            style={styles.addItemBtn}
          >
            <Text style={styles.addItemLabel}>Add Item</Text>
          </Pressable>
        </>
      ) : null}

      {loading ? <ActivityIndicator style={styles.loader} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {empty ? <Text style={styles.empty}>No items yet for this meal.</Text> : null}

      <ScrollView
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load({ refresh: true })} />}
      >
        {mealItems.map((item) => {
          const totals = itemTotals(item);
          const editing = editingItemID === item.id;
          const actionLoading = itemActionLoadingID === item.id;

          return (
            <View key={item.id} style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.cardTitle}>{itemSourceLabel(item, foodNames, recipeNames)}</Text>
                {editing ? (
                  <View style={styles.editWeightWrap}>
                    <TextInput
                      keyboardType="decimal-pad"
                      onChangeText={setEditingWeight}
                      style={styles.editWeightInput}
                      value={editingWeight}
                    />
                    <Text style={styles.gramsSuffix}>g</Text>
                  </View>
                ) : (
                  <Text style={styles.cardWeight}>{item.weight_g}g</Text>
                )}
              </View>

              <Text style={styles.cardMeta}>
                {totals.kcal.toFixed(1)} kcal | P {totals.protein.toFixed(1)}g | C {totals.carbs.toFixed(1)}g | F{' '}
                {totals.fat.toFixed(1)}g
              </Text>

              <View style={styles.actionsRow}>
                {editing ? (
                  <>
                    <Pressable
                      disabled={actionLoading}
                      onPress={() => {
                        void saveEdit(item);
                      }}
                      style={[styles.actionBtn, styles.saveBtn]}
                    >
                      {actionLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveLabel}>Save</Text>}
                    </Pressable>
                    <Pressable disabled={actionLoading} onPress={cancelEdit} style={[styles.actionBtn, styles.cancelBtn]}>
                      <Text style={styles.cancelLabel}>Cancel</Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Pressable disabled={actionLoading} onPress={() => startEdit(item)} style={[styles.actionBtn, styles.editBtn]}>
                      <Text style={styles.editLabel}>Edit</Text>
                    </Pressable>
                    <Pressable
                      disabled={actionLoading}
                      onPress={() => confirmDelete(item)}
                      style={[styles.actionBtn, styles.deleteBtn]}
                    >
                      {actionLoading ? (
                        <ActivityIndicator color="#fff" size="small" />
                      ) : (
                        <Text style={styles.deleteLabel}>Delete</Text>
                      )}
                    </Pressable>
                  </>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f7f6', padding: 16 },
  headerCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#edf2ed',
    backgroundColor: '#fff',
    padding: 12,
    marginBottom: 10,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#122114' },
  headerMeta: { marginTop: 4, color: '#6b7280', fontSize: 13 },
  headerTotals: { marginTop: 8, color: '#374151', fontSize: 13 },
  addItemBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#4cae4f',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  addItemLabel: { color: '#fff', fontWeight: '700' },
  loader: { marginTop: 20 },
  error: { color: '#b91c1c', marginBottom: 10 },
  empty: { color: '#4b5563', marginBottom: 10 },
  list: { gap: 10, paddingBottom: 20 },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#edf2ed',
    backgroundColor: '#fff',
    padding: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: '#122114', fontSize: 15, fontWeight: '700' },
  cardWeight: { color: '#374151', fontSize: 13, fontWeight: '600' },
  cardMeta: { marginTop: 6, color: '#4b5563', fontSize: 13 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  actionBtn: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: {
    borderWidth: 1,
    borderColor: '#4cae4f',
    backgroundColor: '#fff',
  },
  editLabel: { color: '#4cae4f', fontWeight: '700' },
  deleteBtn: {
    backgroundColor: '#dc2626',
  },
  deleteLabel: { color: '#fff', fontWeight: '700' },
  saveBtn: {
    backgroundColor: '#4cae4f',
  },
  saveLabel: { color: '#fff', fontWeight: '700' },
  cancelBtn: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#fff',
  },
  cancelLabel: { color: '#374151', fontWeight: '700' },
  editWeightWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editWeightInput: {
    width: 72,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
    paddingHorizontal: 8,
    backgroundColor: '#fff',
    color: '#122114',
    fontWeight: '600',
  },
  gramsSuffix: { color: '#4b5563', fontWeight: '600' },
});
