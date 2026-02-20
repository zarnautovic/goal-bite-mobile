import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/src/features/auth/auth-context';
import { deleteFood, getFoodByID, updateFood } from '@/src/features/foods/api';
import { APIError } from '@/src/shared/api/types';

export default function EditFoodScreen() {
  const params = useLocalSearchParams<{ foodId?: string; barcode?: string }>();
  const router = useRouter();
  const { authedRequest } = useAuth();

  const foodID = Number(params.foodId);
  const [name, setName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof params.barcode === 'string' && params.barcode.trim()) {
      setBarcode(params.barcode.trim());
    }
  }, [params.barcode]);

  useEffect(() => {
    const load = async () => {
      if (!foodID || Number.isNaN(foodID)) {
        setError('Invalid food id');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const food = await getFoodByID(authedRequest, foodID);
        setName(food.name);
        setBrandName(food.brand_name ?? '');
        setBarcode(food.barcode ?? '');
        setKcal(String(food.kcal_per_100g));
        setProtein(String(food.protein_per_100g));
        setCarbs(String(food.carbs_per_100g));
        setFat(String(food.fat_per_100g));
      } catch (err) {
        setError(err instanceof APIError ? err.message : 'Failed to load food');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [authedRequest, foodID]);

  const canSubmit = useMemo(() => Boolean(name.trim() && kcal && protein && carbs && fat), [carbs, fat, kcal, name, protein]);

  const onSubmit = async () => {
    if (!foodID || Number.isNaN(foodID)) {
      setError('Invalid food id');
      return;
    }
    if (!canSubmit) {
      setError('Fill all required fields');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateFood(authedRequest, foodID, {
        name: name.trim(),
        brand_name: brandName.trim() || undefined,
        barcode: barcode.trim() || undefined,
        kcal_per_100g: Number(kcal),
        protein_per_100g: Number(protein),
        carbs_per_100g: Number(carbs),
        fat_per_100g: Number(fat),
      });
      router.replace('/(app)/(tabs)/foods');
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update food');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!foodID || Number.isNaN(foodID)) {
      setError('Invalid food id');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await deleteFood(authedRequest, foodID);
      router.replace('/(app)/(tabs)/foods');
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to delete food');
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
        <Text style={styles.title}>Edit Food</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 20 }} /> : null}

      {!loading ? (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.scanCard}>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(app)/(tabs)/foods/scan',
                  params: { return_to_food_id: String(foodID) },
                })
              }
              style={styles.scanBtn}
            >
              <MaterialIcons color="#fff" name="qr-code-scanner" size={20} />
              <Text style={styles.scanBtnLabel}>Scan Barcode</Text>
            </Pressable>
            <Text style={styles.scanHint}>Scan to update this food barcode.</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Food Name</Text>
            <TextInput onChangeText={setName} placeholder="e.g. Greek Yogurt 2%" style={styles.input} value={name} />

            <Text style={styles.label}>Brand Name (Optional)</Text>
            <TextInput onChangeText={setBrandName} placeholder="e.g. Fage" style={styles.input} value={brandName} />
          </View>

          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Text style={styles.sectionTitle}>Nutritional Values</Text>
              <Text style={styles.per100}>Per 100g</Text>
            </View>

            <Text style={styles.label}>Barcode (Optional)</Text>
            <TextInput keyboardType="number-pad" onChangeText={setBarcode} placeholder="5901234123457" style={styles.input} value={barcode} />

            <View style={styles.grid}>
              <View style={styles.metricCard}>
                <Text style={styles.metricTitle}>Calories</Text>
                <TextInput keyboardType="decimal-pad" onChangeText={setKcal} placeholder="0" style={styles.metricInput} value={kcal} />
                <Text style={styles.metricUnit}>kcal</Text>
              </View>
              <View style={styles.metricCard}>
                <Text style={styles.metricTitle}>Protein</Text>
                <TextInput keyboardType="decimal-pad" onChangeText={setProtein} placeholder="0.0" style={styles.metricInput} value={protein} />
                <Text style={styles.metricUnit}>g</Text>
              </View>
              <View style={styles.metricCard}>
                <Text style={styles.metricTitle}>Carbs</Text>
                <TextInput keyboardType="decimal-pad" onChangeText={setCarbs} placeholder="0.0" style={styles.metricInput} value={carbs} />
                <Text style={styles.metricUnit}>g</Text>
              </View>
              <View style={styles.metricCard}>
                <Text style={styles.metricTitle}>Fats</Text>
                <TextInput keyboardType="decimal-pad" onChangeText={setFat} placeholder="0.0" style={styles.metricInput} value={fat} />
                <Text style={styles.metricUnit}>g</Text>
              </View>
            </View>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>
      ) : null}

      <View style={styles.footer}>
        <Pressable disabled={saving || !canSubmit} onPress={onSubmit} style={styles.button}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonLabel}>Save Food</Text>}
        </Pressable>
        <Pressable disabled={saving} onPress={onDelete} style={styles.deleteBtn}>
          <Text style={styles.deleteLabel}>Delete Food</Text>
        </Pressable>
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
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconBtn: { width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#122114', fontSize: 20, fontWeight: '800' },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 120, gap: 10 },
  scanCard: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#dce5dc', padding: 12 },
  scanBtn: { height: 54, borderRadius: 12, backgroundColor: '#4cae4f', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  scanBtnLabel: { color: '#fff', fontWeight: '800', fontSize: 16 },
  scanHint: { marginTop: 8, textAlign: 'center', color: '#6f7e72', fontSize: 12, fontWeight: '600' },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#edf2ed', padding: 12 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  sectionTitle: { color: '#122114', fontWeight: '800', fontSize: 17 },
  per100: { color: '#4cae4f', fontSize: 11, fontWeight: '800', textTransform: 'uppercase', backgroundColor: '#ebf8eb', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  label: { color: '#6f7e72', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 },
  input: { height: 46, borderRadius: 11, borderWidth: 1, borderColor: '#dce5dc', backgroundColor: '#fff', paddingHorizontal: 12, marginBottom: 9 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  metricCard: { width: '48.8%', borderRadius: 12, borderWidth: 1, borderColor: '#edf2ed', backgroundColor: '#f9faf9', padding: 10 },
  metricTitle: { color: '#6f7e72', fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  metricInput: { marginTop: 6, fontSize: 20, fontWeight: '800', color: '#122114', paddingVertical: 0 },
  metricUnit: { color: '#9aa79d', fontSize: 11, fontWeight: '700' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 16, borderTopWidth: 1, borderTopColor: '#edf2ed', backgroundColor: '#fff' },
  button: { height: 52, borderRadius: 14, backgroundColor: '#4cae4f', alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { color: '#fff', fontWeight: '800', fontSize: 18 },
  deleteBtn: { marginTop: 8, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#dc2626', alignItems: 'center', justifyContent: 'center' },
  deleteLabel: { color: '#dc2626', fontWeight: '800' },
  error: { color: '#b91c1c', fontWeight: '600' },
});
