import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/src/features/auth/auth-context';
import { getDailyTotals, listMeals } from '@/src/features/meals/api';
import type { Meal } from '@/src/features/meals/types';
import { APIError } from '@/src/shared/api/types';

type DailyProgress = {
  date: string;
  total_kcal: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  target_kcal: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  remaining_kcal: number;
  remaining_protein_g: number;
  remaining_carbs_g: number;
  remaining_fat_g: number;
};

function toLocalDateString(date: Date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function pct(total: number, target: number) {
  if (!target || target <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, (total / target) * 100));
}

function mealIcon(type: string) {
  switch (type) {
    case 'breakfast':
      return 'free-breakfast';
    case 'lunch':
      return 'restaurant';
    case 'dinner':
      return 'dinner-dining';
    default:
      return 'icecream';
  }
}

function prettyTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function cap(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function HomeScreen() {
  const router = useRouter();
  const { authedRequest, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<DailyProgress | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [missingGoals, setMissingGoals] = useState(false);

  const date = useMemo(() => toLocalDateString(new Date()), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dailyProgress, recentMeals] = await Promise.all([
        (async () => {
          try {
            setMissingGoals(false);
            return await authedRequest<DailyProgress>(`/api/v1/progress/daily?date=${date}`);
          } catch (err) {
            if (err instanceof APIError && err.status === 404) {
              const totals = await getDailyTotals(authedRequest, date);
              setMissingGoals(true);
              return {
                date,
                total_kcal: totals.total_kcal,
                total_protein_g: totals.total_protein_g,
                total_carbs_g: totals.total_carbs_g,
                total_fat_g: totals.total_fat_g,
                target_kcal: 2200,
                target_protein_g: 160,
                target_carbs_g: 220,
                target_fat_g: 70,
                remaining_kcal: 2200 - totals.total_kcal,
                remaining_protein_g: 160 - totals.total_protein_g,
                remaining_carbs_g: 220 - totals.total_carbs_g,
                remaining_fat_g: 70 - totals.total_fat_g,
              };
            }
            throw err;
          }
        })(),
        listMeals(authedRequest, date, 10, 0),
      ]);
      setProgress(dailyProgress);
      setMeals(recentMeals.slice(0, 3));
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [authedRequest, date]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const caloriePct = pct(progress?.total_kcal ?? 0, progress?.target_kcal ?? 0);

  return (
    <SafeAreaView edges={['top']} style={styles.page}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Today</Text>
          <Text style={styles.headerSubtitle}>{new Date().toLocaleDateString(undefined, { weekday: 'long' })}</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarLabel}>{user?.name?.charAt(0).toUpperCase() ?? 'U'}</Text>
        </View>
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 22 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!loading && !error ? (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Daily Progress</Text>
            {missingGoals ? (
              <Pressable onPress={() => router.push('/(app)/(tabs)/profile')} style={styles.goalHint}>
                <Text style={styles.goalHintLabel}>Set your goals in Profile for accurate targets</Text>
              </Pressable>
            ) : null}
            <View style={styles.ringWrap}>
              <View style={styles.progressCircle}>
                <Text style={styles.kcalValue}>{Math.round(progress?.total_kcal ?? 0)}</Text>
                <Text style={styles.kcalTarget}>/ {Math.round(progress?.target_kcal ?? 0)} kcal</Text>
              </View>
            </View>
            <View style={styles.bigTrack}>
              <View style={[styles.bigFill, { width: `${caloriePct}%` }]} />
            </View>
            <Text style={styles.leftBadge}>{Math.max(0, Math.round(progress?.remaining_kcal ?? 0))} kcal left</Text>
          </View>

          <View style={styles.macroRow}>
            {[
              { name: 'Protein', total: progress?.total_protein_g ?? 0, target: progress?.target_protein_g ?? 0 },
              { name: 'Carbs', total: progress?.total_carbs_g ?? 0, target: progress?.target_carbs_g ?? 0 },
              { name: 'Fat', total: progress?.total_fat_g ?? 0, target: progress?.target_fat_g ?? 0 },
            ].map((macro) => {
              const percentage = pct(macro.total, macro.target);
              return (
                <View key={macro.name} style={styles.macroCard}>
                  <Text style={styles.macroTitle}>{macro.name}</Text>
                  <Text style={styles.macroValue}>{Math.round(macro.total)}g</Text>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${percentage}%` }]} />
                  </View>
                  <Text style={styles.macroPct}>{Math.round(percentage)}%</Text>
                </View>
              );
            })}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Meals</Text>
            <Pressable onPress={() => router.push('/(app)/(tabs)/meals')}>
              <Text style={styles.linkLabel}>See All</Text>
            </Pressable>
          </View>

          {meals.length === 0 ? (
            <Text style={styles.emptyLabel}>No meals logged yet.</Text>
          ) : (
            meals.map((meal) => (
              <Pressable
                key={meal.id}
                onPress={() => router.push({ pathname: '/(app)/(tabs)/meals/[mealId]', params: { mealId: String(meal.id) } })}
                style={styles.mealCard}
              >
                <View style={styles.mealLeft}>
                  <View style={styles.mealIconWrap}>
                    <MaterialIcons color="#4cae4f" name={mealIcon(meal.meal_type)} size={20} />
                  </View>
                  <View>
                    <Text style={styles.mealType}>{cap(meal.meal_type)}</Text>
                    <Text style={styles.mealName}>{meal.items?.length ?? 0} item(s)</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.mealKcal}>{Math.round(meal.total_kcal)} kcal</Text>
                  <Text style={styles.mealTime}>{prettyTime(meal.eaten_at)}</Text>
                </View>
              </Pressable>
            ))
          )}
        </ScrollView>
      ) : null}

      <Pressable onPress={() => router.push('/(app)/(tabs)/meals/create')} style={styles.fab}>
        <MaterialIcons color="#fff" name="add" size={32} />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f6f7f6', paddingHorizontal: 16, paddingTop: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#122114' },
  headerSubtitle: { marginTop: 2, color: '#6f7e72', fontWeight: '600' },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: '#4cae4f22',
    borderWidth: 2,
    borderColor: '#4cae4f66',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLabel: { color: '#3f9d45', fontWeight: '800' },
  content: { paddingTop: 14, paddingBottom: 112, gap: 14 },
  card: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#edf2ed', padding: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#122114' },
  goalHint: {
    marginTop: 8,
    borderRadius: 10,
    backgroundColor: '#eef4ee',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  goalHintLabel: { color: '#5c6a5e', fontSize: 12, fontWeight: '700' },
  ringWrap: { marginTop: 14, alignItems: 'center', justifyContent: 'center' },
  progressCircle: {
    width: 132,
    height: 132,
    borderRadius: 999,
    borderWidth: 10,
    borderColor: '#deefde',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigTrack: { marginTop: 12, height: 8, borderRadius: 999, backgroundColor: '#e7eee7', overflow: 'hidden' },
  bigFill: { height: 8, borderRadius: 999, backgroundColor: '#4cae4f' },
  kcalValue: { fontSize: 30, fontWeight: '800', color: '#122114' },
  kcalTarget: { marginTop: 2, color: '#6f7e72', fontSize: 12, fontWeight: '700' },
  leftBadge: {
    marginTop: 10,
    alignSelf: 'center',
    paddingHorizontal: 12,
    height: 30,
    borderRadius: 999,
    backgroundColor: '#e9f7e9',
    color: '#3f9d45',
    textAlignVertical: 'center',
    fontWeight: '800',
  },
  macroRow: { flexDirection: 'row', gap: 10 },
  macroCard: { flex: 1, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#edf2ed', padding: 10 },
  macroTitle: { color: '#6f7e72', fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  macroValue: { marginTop: 4, color: '#122114', fontSize: 19, fontWeight: '800' },
  progressTrack: { marginTop: 8, height: 6, borderRadius: 999, backgroundColor: '#edf2ed', overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 999, backgroundColor: '#4cae4f' },
  macroPct: { marginTop: 7, color: '#4cae4f', fontSize: 11, fontWeight: '800' },
  sectionHeader: { marginTop: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  linkLabel: { color: '#4cae4f', fontWeight: '800' },
  mealCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#edf2ed',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  mealLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mealIconWrap: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#e9f7e9', alignItems: 'center', justifyContent: 'center' },
  mealType: { color: '#6f7e72', fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  mealName: { color: '#122114', fontSize: 15, fontWeight: '800' },
  mealKcal: { color: '#122114', fontSize: 15, fontWeight: '800' },
  mealTime: { marginTop: 2, color: '#6f7e72', fontSize: 12, fontWeight: '600' },
  emptyLabel: { color: '#6f7e72' },
  fab: {
    position: 'absolute',
    right: 22,
    bottom: 22,
    width: 62,
    height: 62,
    borderRadius: 999,
    backgroundColor: '#4cae4f',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#4cae4f',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  error: { marginTop: 18, color: '#b91c1c', fontWeight: '600' },
});
