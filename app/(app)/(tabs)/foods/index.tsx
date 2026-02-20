import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/src/features/auth/auth-context';
import { listFoods } from '@/src/features/foods/api';
import type { Food } from '@/src/features/foods/types';
import { listRecipes } from '@/src/features/recipes/api';
import type { Recipe } from '@/src/features/recipes/types';
import { APIError } from '@/src/shared/api/types';

type Filter = 'all' | 'foods' | 'recipes' | 'mine';
type CatalogItem =
  | { id: number; kind: 'food'; name: string; kcal: number; ownerID: number; subtitle: string }
  | { id: number; kind: 'recipe'; name: string; kcal: number; ownerID: number; subtitle: string };

export default function FoodCatalogScreen() {
  const MIN_SEARCH_CHARS = 3;
  const SEARCH_DEBOUNCE_MS = 350;
  const router = useRouter();
  const { authedRequest, user } = useAuth();

  const [foods, setFoods] = useState<Food[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(
    async (queryOverride?: string) => {
      setLoading(true);
      setError(null);
      try {
        const q = queryOverride ?? '';
        const [nextFoods, nextRecipes] = await Promise.all([
          listFoods(authedRequest, 100, 0, q),
          listRecipes(authedRequest, 100, 0, q),
        ]);
        setFoods(nextFoods);
        setRecipes(nextRecipes);
      } catch (err) {
        setError(err instanceof APIError ? err.message : 'Failed to load catalog');
      } finally {
        setLoading(false);
      }
    },
    [authedRequest],
  );

  useFocusEffect(
    useCallback(() => {
      void load('');
    }, [load]),
  );

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      void load('');
      return;
    }
    if (trimmed.length < MIN_SEARCH_CHARS) {
      return;
    }
    const timer = setTimeout(() => {
      void load(trimmed);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [MIN_SEARCH_CHARS, SEARCH_DEBOUNCE_MS, load, query]);

  const items = useMemo<CatalogItem[]>(() => {
    const merged: CatalogItem[] = [
      ...foods.map((item) => ({
        id: item.id,
        kind: 'food' as const,
        name: item.name,
        kcal: item.kcal_per_100g,
        ownerID: item.user_id,
        subtitle: `${Math.round(item.kcal_per_100g)} kcal / 100g`,
      })),
      ...recipes.map((item) => ({
        id: item.id,
        kind: 'recipe' as const,
        name: item.name,
        kcal: item.kcal_per_100g,
        ownerID: item.user_id,
        subtitle: `${Math.round(item.kcal_per_100g)} kcal / 100g`,
      })),
    ];

    return merged
      .filter((item) => {
        if (filter === 'foods') {
          return item.kind === 'food';
        }
        if (filter === 'recipes') {
          return item.kind === 'recipe';
        }
        if (filter === 'mine') {
          return item.ownerID === user?.id;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [filter, foods, recipes, user?.id]);

  const empty = !loading && items.length === 0;

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.topBar}>
        <Text style={styles.title}>Food Catalog</Text>
      </View>
      <Pressable onPress={() => router.push('/(app)/(tabs)/foods/scan')} style={styles.scanRowBtn}>
        <MaterialIcons color="#4cae4f" name="qr-code-scanner" size={19} />
        <Text style={styles.scanRowLabel}>Scan Barcode</Text>
      </Pressable>

      <View style={styles.searchWrap}>
        <MaterialIcons color="#4cae4f" name="search" size={20} />
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setQuery}
          onSubmitEditing={() => void load(query.trim())}
          placeholder="Search food or recipes..."
          style={styles.searchInput}
          value={query}
        />
      </View>

      <View style={styles.chipsContainer}>
        <View style={styles.chipsRow}>
          {[
            { key: 'all', label: 'All' },
            { key: 'foods', label: 'Foods' },
            { key: 'recipes', label: 'Recipes' },
            { key: 'mine', label: 'Mine' },
          ].map((chip) => {
            const active = filter === chip.key;
            return (
              <Pressable key={chip.key} onPress={() => setFilter(chip.key as Filter)} style={[styles.chip, active ? styles.chipActive : null]}>
                <Text style={[styles.chipLabel, active ? styles.chipLabelActive : null]}>{chip.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.resultsWrap}>
        {loading ? <ActivityIndicator style={{ marginTop: 16 }} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {empty ? <Text style={styles.empty}>No results. Try another query.</Text> : null}

        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {items.map((item) => {
            const owner = item.ownerID === user?.id;
            return (
              <Pressable
                key={`${item.kind}-${item.id}`}
                onPress={() => {
                  if (!owner) {
                    return;
                  }
                  if (item.kind === 'food') {
                    router.push({ pathname: '/(app)/(tabs)/foods/[foodId]', params: { foodId: String(item.id) } });
                    return;
                  }
                  router.push({ pathname: '/(app)/(tabs)/recipes/[recipeId]', params: { recipeId: String(item.id) } });
                }}
                style={styles.itemCard}
              >
                <View style={styles.thumb}>
                  <MaterialIcons color={item.kind === 'recipe' ? '#ca8a04' : '#4cae4f'} name={item.kind === 'recipe' ? 'menu-book' : 'lunch-dining'} size={22} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.itemTitleRow}>
                    <Text style={styles.itemTitle}>{item.name}</Text>
                    {item.kind === 'recipe' ? <Text style={styles.badge}>RECIPE</Text> : null}
                  </View>
                  <Text style={styles.itemMeta}>{item.subtitle}</Text>
                  {!owner ? <Text style={styles.ownerHint}>Created by another user</Text> : null}
                </View>
                <Pressable
                  onPress={(event) => {
                    event.stopPropagation();
                    router.push({
                      pathname: '/(app)/(tabs)/meals/create',
                      params: {
                        prefill_kind: item.kind,
                        prefill_id: String(item.id),
                        prefill_name: item.name,
                        prefill_kcal: String(item.kcal),
                      },
                    });
                  }}
                  style={[styles.addBtn, { backgroundColor: '#4cae4f22' }]}
                >
                  <MaterialIcons color="#4cae4f" name="add" size={20} />
                </Pressable>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <Pressable onPress={() => router.push('/(app)/(tabs)/foods/create')} style={styles.cta}>
        <MaterialIcons color="#fff" name="add-circle" size={20} />
        <Text style={styles.ctaLabel}>Create New Food</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/(app)/(tabs)/recipes/create')} style={styles.ctaSecondary}>
        <MaterialIcons color="#4cae4f" name="menu-book" size={20} />
        <Text style={styles.ctaSecondaryLabel}>Create New Recipe</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f7f6', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', marginBottom: 12 },
  title: { color: '#122114', fontSize: 22, fontWeight: '800' },
  searchWrap: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#edf2ed',
    borderRadius: 14,
    height: 48,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, color: '#122114' },
  scanRowBtn: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dce5dc',
    backgroundColor: '#fff',
    marginTop: 2,
    marginBottom: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scanRowLabel: { color: '#3f9d45', fontWeight: '800' },
  chipsContainer: { paddingBottom: 10, paddingTop: 4 },
  chipsRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  resultsWrap: { flex: 1 },
  chip: {
    minWidth: 88,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#dce5dc',
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: '#4cae4f', borderColor: '#4cae4f' },
  chipLabel: { color: '#6f7e72', fontWeight: '700', fontSize: 13, lineHeight: 18 },
  chipLabelActive: { color: '#fff' },
  list: { gap: 10, paddingBottom: 96 },
  itemCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#edf2ed',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: { width: 52, height: 52, borderRadius: 10, backgroundColor: '#ebf8eb', alignItems: 'center', justifyContent: 'center' },
  itemTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemTitle: { color: '#122114', fontWeight: '800', fontSize: 15, flexShrink: 1 },
  badge: { fontSize: 10, fontWeight: '800', color: '#ca8a04', backgroundColor: '#fef3c7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  itemMeta: { marginTop: 2, color: '#6f7e72', fontWeight: '600', fontSize: 12 },
  ownerHint: { marginTop: 4, color: '#94a394', fontSize: 11, fontWeight: '700' },
  addBtn: { width: 38, height: 38, borderRadius: 999, backgroundColor: '#fee2e2', alignItems: 'center', justifyContent: 'center' },
  cta: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 76,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#4cae4f',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  ctaLabel: { color: '#fff', fontWeight: '800', fontSize: 15 },
  ctaSecondary: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    height: 52,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#4cae4f',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  ctaSecondaryLabel: { color: '#4cae4f', fontWeight: '800', fontSize: 15 },
  error: { marginTop: 12, color: '#b91c1c', fontWeight: '600' },
  empty: { marginTop: 12, color: '#6f7e72', fontWeight: '600' },
});
