import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/src/features/auth/auth-context';
import { listFoods } from '@/src/features/foods/api';
import type { Food } from '@/src/features/foods/types';
import { addMealItem } from '@/src/features/meals/api';
import { listRecipes } from '@/src/features/recipes/api';
import type { Recipe } from '@/src/features/recipes/types';
import { APIError } from '@/src/shared/api/types';

type SourceType = 'food' | 'recipe';

export default function AddMealItemScreen() {
  const MIN_SEARCH_CHARS = 3;
  const SEARCH_DEBOUNCE_MS = 350;
  const router = useRouter();
  const params = useLocalSearchParams<{ mealId?: string }>();
  const { authedRequest } = useAuth();

  const mealID = Number(params.mealId);
  const [sourceType, setSourceType] = useState<SourceType>('food');
  const [foods, setFoods] = useState<Food[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [selectedFoodID, setSelectedFoodID] = useState<number | null>(null);
  const [selectedRecipeID, setSelectedRecipeID] = useState<number | null>(null);
  const [weight, setWeight] = useState('');
  const [foodQuery, setFoodQuery] = useState('');
  const [recipeQuery, setRecipeQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOptions = useCallback(
    async (type: SourceType, query: string) => {
      setLoading(true);
      setError(null);
      try {
        if (type === 'food') {
          const f = await listFoods(authedRequest, 100, 0, query);
          setFoods(f);
        } else {
          const r = await listRecipes(authedRequest, 100, 0, query);
          setRecipes(r);
        }
      } catch (err) {
        setError(err instanceof APIError ? err.message : `Failed to load ${type}s`);
      } finally {
        setLoading(false);
      }
    },
    [authedRequest],
  );

  useEffect(() => {
    const bootstrap = async () => {
      setLoading(true);
      setError(null);
      try {
        const [f, r] = await Promise.all([listFoods(authedRequest, 100, 0), listRecipes(authedRequest, 100, 0)]);
        setFoods(f);
        setRecipes(r);
      } catch (err) {
        setError(err instanceof APIError ? err.message : 'Failed to load foods/recipes');
      } finally {
        setLoading(false);
      }
    };

    void bootstrap();
  }, [authedRequest]);

  useEffect(() => {
    if (sourceType !== 'food') {
      return;
    }
    const trimmed = foodQuery.trim();
    if (!trimmed) {
      void loadOptions('food', '');
      return;
    }
    if (trimmed.length < MIN_SEARCH_CHARS) {
      return;
    }
    const timer = setTimeout(() => {
      void loadOptions('food', trimmed);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [MIN_SEARCH_CHARS, SEARCH_DEBOUNCE_MS, foodQuery, loadOptions, sourceType]);

  useEffect(() => {
    if (sourceType !== 'recipe') {
      return;
    }
    const trimmed = recipeQuery.trim();
    if (!trimmed) {
      void loadOptions('recipe', '');
      return;
    }
    if (trimmed.length < MIN_SEARCH_CHARS) {
      return;
    }
    const timer = setTimeout(() => {
      void loadOptions('recipe', trimmed);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [MIN_SEARCH_CHARS, SEARCH_DEBOUNCE_MS, loadOptions, recipeQuery, sourceType]);

  const selectedCount = useMemo(() => {
    let count = 0;
    if (selectedFoodID) count += 1;
    if (selectedRecipeID) count += 1;
    return count;
  }, [selectedFoodID, selectedRecipeID]);

  const canSubmit = useMemo(() => {
    const grams = Number(weight);
    if (!grams || Number.isNaN(grams) || grams <= 0) {
      return false;
    }
    if (sourceType === 'food') {
      return selectedFoodID !== null && selectedRecipeID === null;
    }
    return selectedRecipeID !== null && selectedFoodID === null;
  }, [selectedFoodID, selectedRecipeID, sourceType, weight]);

  const onSubmit = async () => {
    if (!mealID || Number.isNaN(mealID)) {
      setError('Invalid meal id');
      return;
    }

    const grams = Number(weight);
    if (!canSubmit || !grams) {
      setError('Select one source and enter valid grams');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await addMealItem(authedRequest, mealID, {
        food_id: sourceType === 'food' ? (selectedFoodID ?? undefined) : undefined,
        recipe_id: sourceType === 'recipe' ? (selectedRecipeID ?? undefined) : undefined,
        weight_g: grams,
      });
      router.replace({ pathname: '/(app)/(tabs)/meals/[mealId]', params: { mealId: String(mealID) } });
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to add meal item');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flexOne}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.flexOne}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.sectionTitle}>Source Type</Text>
            <View style={styles.sourceRow}>
              <Pressable
                onPress={() => {
                  setSourceType('food');
                  setSelectedRecipeID(null);
                  if (foods.length === 0) {
                    void loadOptions('food', foodQuery);
                  }
                }}
                style={[styles.sourceBtn, sourceType === 'food' ? styles.sourceBtnActive : null]}
              >
                <Text style={[styles.sourceBtnLabel, sourceType === 'food' ? styles.sourceBtnLabelActive : null]}>Food</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setSourceType('recipe');
                  setSelectedFoodID(null);
                  if (recipes.length === 0) {
                    void loadOptions('recipe', recipeQuery);
                  }
                }}
                style={[styles.sourceBtn, sourceType === 'recipe' ? styles.sourceBtnActive : null]}
              >
                <Text style={[styles.sourceBtnLabel, sourceType === 'recipe' ? styles.sourceBtnLabelActive : null]}>Recipe</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Weight (g)</Text>
            <TextInput
              keyboardType="decimal-pad"
              onChangeText={setWeight}
              placeholder="e.g. 180"
              style={styles.input}
              value={weight}
            />

            <Text style={styles.sectionTitle}>Pick One {sourceType === 'food' ? 'Food' : 'Recipe'}</Text>

            <View style={styles.searchRow}>
              <TextInput
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={sourceType === 'food' ? setFoodQuery : setRecipeQuery}
                placeholder={`Search ${sourceType}s by name`}
                style={styles.searchInput}
                value={sourceType === 'food' ? foodQuery : recipeQuery}
              />
              <Pressable
                onPress={() => {
                  if (sourceType === 'food') {
                    setFoodQuery('');
                    void loadOptions('food', '');
                  } else {
                    setRecipeQuery('');
                    void loadOptions('recipe', '');
                  }
                }}
                style={styles.clearBtn}
              >
                <Text style={styles.clearBtnLabel}>Clear</Text>
              </Pressable>
            </View>

            {loading ? <ActivityIndicator style={{ marginTop: 12 }} /> : null}

            {!loading && sourceType === 'food'
              ? foods.map((item) => {
                  const selected = selectedFoodID === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        setSelectedFoodID(item.id);
                        setSelectedRecipeID(null);
                      }}
                      style={[styles.optionCard, selected ? styles.optionCardSelected : null]}
                    >
                      <Text style={[styles.optionTitle, selected ? styles.optionTitleSelected : null]}>{item.name}</Text>
                      <Text style={styles.optionMeta}>
                        {item.kcal_per_100g} kcal | P {item.protein_per_100g} | C {item.carbs_per_100g} | F {item.fat_per_100g}
                      </Text>
                    </Pressable>
                  );
                })
              : null}

            {!loading && sourceType === 'recipe'
              ? recipes.map((item) => {
                  const selected = selectedRecipeID === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        setSelectedRecipeID(item.id);
                        setSelectedFoodID(null);
                      }}
                      style={[styles.optionCard, selected ? styles.optionCardSelected : null]}
                    >
                      <Text style={[styles.optionTitle, selected ? styles.optionTitleSelected : null]}>{item.name}</Text>
                      <Text style={styles.optionMeta}>
                        {item.kcal_per_100g} kcal | P {item.protein_per_100g} | C {item.carbs_per_100g} | F {item.fat_per_100g}
                      </Text>
                    </Pressable>
                  );
                })
              : null}

            {!loading && sourceType === 'food' && foods.length === 0 ? <Text style={styles.empty}>No foods found.</Text> : null}
            {!loading && sourceType === 'recipe' && recipes.length === 0 ? <Text style={styles.empty}>No recipes found.</Text> : null}

            {selectedCount > 1 ? <Text style={styles.error}>Only one source can be selected.</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable disabled={!canSubmit || saving} onPress={onSubmit} style={styles.submitBtn}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitLabel}>Add Item</Text>}
            </Pressable>
          </View>
        </View>
      </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f7f6' },
  flexOne: { flex: 1 },
  content: { padding: 16, paddingBottom: 24 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#122114', marginBottom: 8 },
  sourceRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  sourceBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceBtnActive: {
    borderColor: '#4cae4f',
    backgroundColor: '#e6fffa',
  },
  sourceBtnLabel: { color: '#374151', fontWeight: '600' },
  sourceBtnLabelActive: { color: '#4cae4f' },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  searchInput: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#fff',
    paddingHorizontal: 10,
    fontSize: 13,
  },
  clearBtn: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnLabel: { color: '#374151', fontWeight: '700', fontSize: 12 },
  optionCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#edf2ed',
    backgroundColor: '#fff',
    padding: 12,
    marginBottom: 8,
  },
  optionCardSelected: {
    borderColor: '#4cae4f',
    backgroundColor: '#f0fdfa',
  },
  optionTitle: { color: '#122114', fontWeight: '700', fontSize: 15 },
  optionTitleSelected: { color: '#4cae4f' },
  optionMeta: { marginTop: 4, color: '#4b5563', fontSize: 12 },
  empty: { color: '#6b7280', marginTop: 8 },
  error: { color: '#b91c1c', marginTop: 8 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  submitBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#4cae4f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitLabel: { color: '#fff', fontWeight: '700' },
});
