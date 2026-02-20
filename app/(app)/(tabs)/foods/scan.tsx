import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/src/features/auth/auth-context';
import { getFoodByBarcode } from '@/src/features/foods/api';
import { APIError } from '@/src/shared/api/types';

export default function ScanFoodScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ return_to_food_id?: string; return_to_meal_create?: string }>();
  const { authedRequest } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [manualBarcode, setManualBarcode] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastCodeRef = useRef('');
  const returnToFoodID = Number(params.return_to_food_id);
  const returnToMealCreate = params.return_to_meal_create === '1';

  const lookupBarcode = async (value: string) => {
    const barcode = value.trim();
    if (!barcode) return;
    setLoading(true);
    setError(null);
    try {
      const food = await getFoodByBarcode(authedRequest, barcode);
      if (returnToFoodID && !Number.isNaN(returnToFoodID)) {
        if (food.id === returnToFoodID) {
          router.replace({
            pathname: '/(app)/(tabs)/foods/[foodId]',
            params: { foodId: String(returnToFoodID), barcode },
          });
          return;
        }
        setError('This barcode already belongs to another food');
        return;
      }
      if (returnToMealCreate) {
        router.replace({
          pathname: '/(app)/(tabs)/meals/create',
          params: {
            add_food_id: String(food.id),
            add_food_name: food.name,
            add_food_kcal: String(food.kcal_per_100g),
          },
        });
        return;
      }
      router.replace({ pathname: '/(app)/(tabs)/foods/[foodId]', params: { foodId: String(food.id) } });
    } catch (err) {
      if (err instanceof APIError && err.code === 'food_barcode_not_found') {
        if (returnToFoodID && !Number.isNaN(returnToFoodID)) {
          router.replace({
            pathname: '/(app)/(tabs)/foods/[foodId]',
            params: { foodId: String(returnToFoodID), barcode },
          });
          return;
        }
        if (returnToMealCreate) {
          router.replace({
            pathname: '/(app)/(tabs)/foods/create',
            params: { barcode, return_to_meal_create: '1' },
          });
          return;
        }
        router.replace({ pathname: '/(app)/(tabs)/foods/create', params: { barcode } });
        return;
      }
      setError(err instanceof APIError ? err.message : 'Lookup failed');
    } finally {
      setLoading(false);
    }
  };

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView edges={['top']} style={styles.permissionPage}>
        <Text style={styles.permissionTitle}>Camera access needed</Text>
        <Text style={styles.permissionBody}>Allow camera permission to scan barcodes.</Text>
        <Pressable onPress={requestPermission} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnLabel}>Grant Camera Access</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'] }}
        onBarcodeScanned={
          locked
            ? undefined
            : ({ data }) => {
                if (lastCodeRef.current === data) return;
                lastCodeRef.current = data;
                setLocked(true);
                void lookupBarcode(data);
              }
        }
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView edges={['top']} style={styles.overlay}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
                return;
              }
              if (returnToFoodID && !Number.isNaN(returnToFoodID)) {
                router.replace({ pathname: '/(app)/(tabs)/foods/[foodId]', params: { foodId: String(returnToFoodID) } });
                return;
              }
              if (returnToMealCreate) {
                router.replace('/(app)/(tabs)/meals/create');
                return;
              }
              router.replace('/(app)/(tabs)/foods');
            }}
            style={styles.iconBtn}
          >
            <MaterialIcons color="#fff" name="arrow-back" size={22} />
          </Pressable>
          <Text style={styles.title}>Scan Barcode</Text>
          <Pressable style={styles.iconBtn}>
            <MaterialIcons color="#fff" name="flashlight-on" size={22} />
          </Pressable>
        </View>

        <View style={styles.middle}>
          <Text style={styles.searching}>{loading ? 'Searching for barcode...' : 'Align barcode within the frame to scan'}</Text>
          <View style={styles.scanFrame}>
            <View style={styles.cornerTL} />
            <View style={styles.cornerTR} />
            <View style={styles.cornerBL} />
            <View style={styles.cornerBR} />
            <View style={styles.scanLine} />
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        <View style={styles.bottom}>
          <Pressable onPress={() => setShowManual((v) => !v)} style={styles.primaryAction}>
            <MaterialIcons color="#fff" name="keyboard" size={18} />
            <Text style={styles.primaryActionLabel}>Enter Barcode Manually</Text>
          </Pressable>
          {showManual ? (
            <View style={styles.manualCard}>
              <TextInput
                keyboardType="number-pad"
                onChangeText={setManualBarcode}
                placeholder="Type barcode"
                placeholderTextColor="#9ca3af"
                style={styles.manualInput}
                value={manualBarcode}
              />
              <Pressable
                onPress={() => {
                  setLocked(true);
                  void lookupBarcode(manualBarcode);
                }}
                style={styles.lookupBtn}
              >
                <Text style={styles.lookupLabel}>Lookup</Text>
              </Pressable>
            </View>
          ) : null}
          <View style={styles.bottomRow}>
            <Pressable style={styles.ghostBtn}>
              <MaterialIcons color="#fff" name="history" size={18} />
              <Text style={styles.ghostLabel}>History</Text>
            </Pressable>
            <Pressable style={styles.ghostBtn}>
              <MaterialIcons color="#fff" name="image" size={18} />
              <Text style={styles.ghostLabel}>Import</Text>
            </Pressable>
          </View>
          <Pressable
            onPress={() => {
              setLocked(false);
              setError(null);
              lastCodeRef.current = '';
            }}
            style={styles.resetBtn}
          >
            <Text style={styles.resetLabel}>Scan Again</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111827' },
  overlay: { flex: 1, justifyContent: 'space-between', backgroundColor: 'rgba(0,0,0,0.35)' },
  topRow: { paddingHorizontal: 16, paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconBtn: { width: 40, height: 40, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontWeight: '800', fontSize: 18 },
  middle: { alignItems: 'center', gap: 10 },
  searching: { color: '#fff', fontWeight: '700', fontSize: 14, backgroundColor: 'rgba(0,0,0,0.35)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  scanFrame: { width: 290, height: 210, borderRadius: 16, borderWidth: 2, borderColor: 'rgba(76,174,79,0.55)', position: 'relative' },
  cornerTL: { position: 'absolute', top: -2, left: -2, width: 28, height: 28, borderTopWidth: 4, borderLeftWidth: 4, borderColor: '#4cae4f', borderTopLeftRadius: 10 },
  cornerTR: { position: 'absolute', top: -2, right: -2, width: 28, height: 28, borderTopWidth: 4, borderRightWidth: 4, borderColor: '#4cae4f', borderTopRightRadius: 10 },
  cornerBL: { position: 'absolute', bottom: -2, left: -2, width: 28, height: 28, borderBottomWidth: 4, borderLeftWidth: 4, borderColor: '#4cae4f', borderBottomLeftRadius: 10 },
  cornerBR: { position: 'absolute', bottom: -2, right: -2, width: 28, height: 28, borderBottomWidth: 4, borderRightWidth: 4, borderColor: '#4cae4f', borderBottomRightRadius: 10 },
  scanLine: { position: 'absolute', left: 10, right: 10, top: '50%', height: 2, backgroundColor: '#4cae4f' },
  bottom: { paddingHorizontal: 16, paddingBottom: 20, gap: 10 },
  primaryAction: { height: 52, borderRadius: 14, backgroundColor: '#4cae4f', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryActionLabel: { color: '#fff', fontWeight: '800' },
  manualCard: { borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.12)', padding: 10, gap: 8 },
  manualInput: { height: 44, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 12, color: '#111827' },
  lookupBtn: { height: 40, borderRadius: 10, backgroundColor: '#4cae4f', alignItems: 'center', justifyContent: 'center' },
  lookupLabel: { color: '#fff', fontWeight: '800' },
  bottomRow: { flexDirection: 'row', gap: 10 },
  ghostBtn: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', gap: 6, flexDirection: 'row' },
  ghostLabel: { color: '#fff', fontWeight: '700', fontSize: 12 },
  resetBtn: { alignSelf: 'center', paddingHorizontal: 10, paddingVertical: 6 },
  resetLabel: { color: '#d1fae5', fontWeight: '700' },
  error: { color: '#fecaca', fontWeight: '700', marginTop: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#111827' },
  permissionPage: { flex: 1, backgroundColor: '#f6f7f6', alignItems: 'center', justifyContent: 'center', padding: 20 },
  permissionTitle: { color: '#122114', fontWeight: '800', fontSize: 22 },
  permissionBody: { marginTop: 8, color: '#6f7e72', textAlign: 'center' },
  primaryBtn: { marginTop: 16, height: 48, borderRadius: 12, paddingHorizontal: 18, backgroundColor: '#4cae4f', alignItems: 'center', justifyContent: 'center' },
  primaryBtnLabel: { color: '#fff', fontWeight: '800' },
});
