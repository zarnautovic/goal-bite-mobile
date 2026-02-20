import { Stack } from 'expo-router';

export default function FoodsLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen name="scan" options={{ title: 'Scan Barcode' }} />
      <Stack.Screen name="create" options={{ headerShown: false }} />
      <Stack.Screen name="[foodId]" options={{ headerShown: false }} />
    </Stack>
  );
}
