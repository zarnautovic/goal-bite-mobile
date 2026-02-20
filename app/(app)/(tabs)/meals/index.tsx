import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/src/features/auth/auth-context';
import { getDailyTotals, listMeals } from '@/src/features/meals/api';
import type { DailyTotals, Meal } from '@/src/features/meals/types';
import { APIError } from '@/src/shared/api/types';

function toLocalDateString(date: Date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDate(date: string, days: number) {
  const dt = new Date(`${date}T00:00:00`);
  dt.setDate(dt.getDate() + days);
  return toLocalDateString(dt);
}

function prettyDate(date: string) {
  const dt = new Date(`${date}T00:00:00`);
  return dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function prettyTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function cap(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function MealsScreen() {
  const router = useRouter();
  const { authedRequest } = useAuth();
  const [date, setDate] = useState(() => toLocalDateString(new Date()));
  const [meals, setMeals] = useState<Meal[]>([]);
  const [totals, setTotals] = useState<DailyTotals | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (opts?: { refresh?: boolean }) => {
      if (opts?.refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const [nextMeals, nextTotals] = await Promise.all([
          listMeals(authedRequest, date, 100, 0),
          getDailyTotals(authedRequest, date),
        ]);
        setMeals(nextMeals);
        setTotals(nextTotals);
      } catch (err) {
        setError(err instanceof APIError ? err.message : 'Failed to load meals');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authedRequest, date],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const empty = useMemo(() => !loading && meals.length === 0, [loading, meals.length]);
  const today = useMemo(() => toLocalDateString(new Date()), []);

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Log Meals</Text>
        <Pressable onPress={() => router.push('/(app)/(tabs)/meals/create')} style={styles.addBtn}>
          <MaterialIcons color="#fff" name="add" size={18} />
          <Text style={styles.addBtnLabel}>Add</Text>
        </Pressable>
      </View>

      <View style={styles.dateRow}>
        <Pressable onPress={() => setDate((d) => shiftDate(d, -1))} style={styles.navBtn}>
          <MaterialIcons color="#6f7e72" name="chevron-left" size={20} />
        </Pressable>
        <View style={styles.dateCenter}>
          <Text style={styles.dateLabel}>{prettyDate(date)}</Text>
          {date !== today ? (
            <Pressable onPress={() => setDate(today)}>
              <Text style={styles.todayLink}>Go to Today</Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable onPress={() => setDate((d) => shiftDate(d, 1))} style={styles.navBtn}>
          <MaterialIcons color="#6f7e72" name="chevron-right" size={20} />
        </Pressable>
      </View>

      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>Total Meal Nutrition</Text>
        <View style={styles.summaryGrid}>
          <View style={[styles.summaryCell, { backgroundColor: '#e9f7e9' }]}>
            <Text style={styles.summaryValue}>{Math.round(totals?.total_kcal ?? 0)}</Text>
            <Text style={styles.summaryKey}>kcal</Text>
          </View>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryValue}>{Math.round(totals?.total_protein_g ?? 0)}g</Text>
            <Text style={styles.summaryKey}>Prot</Text>
          </View>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryValue}>{Math.round(totals?.total_carbs_g ?? 0)}g</Text>
            <Text style={styles.summaryKey}>Carbs</Text>
          </View>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryValue}>{Math.round(totals?.total_fat_g ?? 0)}g</Text>
            <Text style={styles.summaryKey}>Fat</Text>
          </View>
        </View>
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 20 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {empty ? <Text style={styles.empty}>No meals logged for this day yet.</Text> : null}

      <ScrollView
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load({ refresh: true })} />}
      >
        {meals.map((meal) => (
          <Pressable
            key={meal.id}
            onPress={() => router.push({ pathname: '/(app)/(tabs)/meals/[mealId]', params: { mealId: String(meal.id) } })}
            style={styles.card}
          >
            <View style={styles.cardHeader}>
              <View style={styles.cardLeft}>
                <View style={styles.iconWrap}>
                  <MaterialIcons color="#4cae4f" name="restaurant" size={18} />
                </View>
                <View>
                  <Text style={styles.cardTitle}>{cap(meal.meal_type)}</Text>
                  <Text style={styles.cardSub}>{meal.items?.length ?? 0} items</Text>
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.cardKcal}>{Math.round(meal.total_kcal)} kcal</Text>
                <Text style={styles.cardTime}>{prettyTime(meal.eaten_at)}</Text>
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f7f6', paddingHorizontal: 16 },
  header: { paddingTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#122114', fontSize: 23, fontWeight: '800' },
  addBtn: { height: 36, borderRadius: 999, backgroundColor: '#4cae4f', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 4 },
  addBtnLabel: { color: '#fff', fontWeight: '800' },
  dateRow: { marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { width: 34, height: 34, borderRadius: 999, borderWidth: 1, borderColor: '#dce5dc', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  dateCenter: { alignItems: 'center' },
  dateLabel: { color: '#122114', fontWeight: '800', fontSize: 15 },
  todayLink: { marginTop: 2, color: '#4cae4f', fontWeight: '700', fontSize: 12 },
  summary: { marginTop: 12, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#edf2ed', padding: 12 },
  summaryTitle: { color: '#9aa79d', fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8 },
  summaryGrid: { flexDirection: 'row', gap: 8 },
  summaryCell: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: '#edf2ed', backgroundColor: '#f9faf9', alignItems: 'center', paddingVertical: 7 },
  summaryValue: { color: '#122114', fontWeight: '800', fontSize: 14 },
  summaryKey: { color: '#6f7e72', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  list: { gap: 10, paddingVertical: 12, paddingBottom: 22 },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#edf2ed', paddingHorizontal: 12, paddingVertical: 11 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#e9f7e9', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: '#122114', fontWeight: '800', fontSize: 14 },
  cardSub: { color: '#6f7e72', fontWeight: '600', fontSize: 12 },
  cardKcal: { color: '#122114', fontWeight: '800', fontSize: 14 },
  cardTime: { color: '#6f7e72', fontWeight: '600', fontSize: 12 },
  error: { color: '#b91c1c', marginTop: 10, fontWeight: '600' },
  empty: { color: '#6f7e72', marginTop: 10, fontWeight: '600' },
});
