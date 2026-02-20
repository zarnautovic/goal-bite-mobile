import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/src/features/auth/auth-context';
import { APIError } from '@/src/shared/api/types';

type UserGoal = {
  id: number;
  user_id: number;
  target_kcal: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  weight_goal_kg?: number;
  activity_level?: string;
};

export default function ProfileScreen() {
  const { user, authedRequest, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [targetKcal, setTargetKcal] = useState('2200');
  const [targetProtein, setTargetProtein] = useState('160');
  const [targetCarbs, setTargetCarbs] = useState('220');
  const [targetFat, setTargetFat] = useState('70');

  const loadGoals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const goals = await authedRequest<UserGoal>('/api/v1/user-goals');
      setTargetKcal(String(Math.round(goals.target_kcal)));
      setTargetProtein(String(Math.round(goals.target_protein_g)));
      setTargetCarbs(String(Math.round(goals.target_carbs_g)));
      setTargetFat(String(Math.round(goals.target_fat_g)));
    } catch (err) {
      if (!(err instanceof APIError) || err.status !== 404) {
        setError(err instanceof APIError ? err.message : 'Failed to load goals');
      }
    } finally {
      setLoading(false);
    }
  }, [authedRequest]);

  useFocusEffect(
    useCallback(() => {
      void loadGoals();
    }, [loadGoals]),
  );

  useEffect(() => {
    if (!user) {
      setLoading(false);
    }
  }, [user]);

  const canSave = useMemo(() => {
    return [targetKcal, targetProtein, targetCarbs, targetFat].every((value) => {
      const n = Number(value);
      return Number.isFinite(n) && n > 0;
    });
  }, [targetCarbs, targetFat, targetKcal, targetProtein]);

  const onSave = async () => {
    if (!canSave) {
      setError('Enter valid goal values');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await authedRequest('/api/v1/user-goals', {
        method: 'PUT',
        body: {
          target_kcal: Number(targetKcal),
          target_protein_g: Number(targetProtein),
          target_carbs_g: Number(targetCarbs),
          target_fat_g: Number(targetFat),
        },
      });
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to save goals');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.page}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile & Goals</Text>
        <Pressable onPress={logout} style={styles.settingsBtn}>
          <MaterialIcons color="#4cae4f" name="logout" size={20} />
        </Pressable>
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 20 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!loading ? (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarLabel}>{user?.name?.charAt(0).toUpperCase() ?? 'U'}</Text>
            </View>
            <Text style={styles.name}>{user?.name ?? 'User'}</Text>
            <Text style={styles.email}>{user?.email ?? 'No email'}</Text>
          </View>

          <Text style={styles.sectionTitle}>Daily Nutrition Goals</Text>

          <View style={styles.goalCard}>
            <View style={styles.goalHead}>
              <View style={styles.goalIconWrap}>
                <MaterialIcons color="#4cae4f" name="local-fire-department" size={16} />
              </View>
              <Text style={styles.goalTitle}>Total Calories</Text>
              <Text style={styles.goalValue}>{targetKcal} kcal</Text>
            </View>
            <TextInput keyboardType="decimal-pad" onChangeText={setTargetKcal} style={styles.rangeInput} value={targetKcal} />
          </View>

          {[
            { key: 'Protein', value: targetProtein, setter: setTargetProtein, icon: 'restaurant' as const, tint: '#dc2626' },
            { key: 'Carbohydrates', value: targetCarbs, setter: setTargetCarbs, icon: 'bakery-dining' as const, tint: '#2563eb' },
            { key: 'Fats', value: targetFat, setter: setTargetFat, icon: 'opacity' as const, tint: '#ca8a04' },
          ].map((macro) => (
            <View key={macro.key} style={styles.macroRow}>
              <View style={styles.macroLeft}>
                <View style={[styles.macroIconWrap, { backgroundColor: `${macro.tint}1a` }]}>
                  <MaterialIcons color={macro.tint} name={macro.icon} size={16} />
                </View>
                <Text style={styles.macroLabel}>{macro.key}</Text>
              </View>
              <View style={styles.macroInputRow}>
                <TextInput keyboardType="decimal-pad" onChangeText={macro.setter} style={styles.macroInput} value={macro.value} />
                <Text style={styles.macroUnit}>g</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.footer}>
        <Pressable disabled={!canSave || saving} onPress={onSave} style={styles.saveBtn}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveLabel}>Save Changes</Text>}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f6f7f6' },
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
  headerTitle: { color: '#122114', fontSize: 22, fontWeight: '800' },
  settingsBtn: {
    width: 38,
    height: 38,
    borderRadius: 999,
    backgroundColor: '#e9f7e9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 96, gap: 10 },
  profileCard: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#edf2ed',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  avatar: { width: 84, height: 84, borderRadius: 999, backgroundColor: '#4cae4f22', borderWidth: 3, borderColor: '#4cae4f55', alignItems: 'center', justifyContent: 'center' },
  avatarLabel: { color: '#3f9d45', fontSize: 30, fontWeight: '800' },
  name: { marginTop: 10, color: '#122114', fontSize: 22, fontWeight: '800' },
  email: { marginTop: 3, color: '#6f7e72', fontWeight: '600' },
  sectionTitle: { marginTop: 6, color: '#122114', fontSize: 20, fontWeight: '800' },
  goalCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#edf2ed', borderRadius: 14, padding: 12 },
  goalHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalIconWrap: { width: 22, height: 22, borderRadius: 8, backgroundColor: '#e9f7e9', alignItems: 'center', justifyContent: 'center' },
  goalTitle: { color: '#122114', fontWeight: '700' },
  goalValue: { marginLeft: 'auto', color: '#4cae4f', fontWeight: '800' },
  rangeInput: { marginTop: 10, height: 42, borderRadius: 10, backgroundColor: '#f3f6f3', paddingHorizontal: 10, color: '#122114', fontWeight: '700' },
  macroRow: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#edf2ed',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  macroLeft: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  macroIconWrap: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  macroLabel: { color: '#122114', fontWeight: '700' },
  macroInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  macroInput: {
    width: 66,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f3f6f3',
    textAlign: 'center',
    fontWeight: '800',
    color: '#122114',
  },
  macroUnit: { color: '#9aa79d', fontWeight: '700' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 16, borderTopWidth: 1, borderTopColor: '#edf2ed', backgroundColor: '#fff' },
  saveBtn: { height: 50, borderRadius: 14, backgroundColor: '#4cae4f', alignItems: 'center', justifyContent: 'center' },
  saveLabel: { color: '#fff', fontSize: 16, fontWeight: '800' },
  error: { marginTop: 10, marginHorizontal: 16, color: '#b91c1c', fontWeight: '600' },
});
