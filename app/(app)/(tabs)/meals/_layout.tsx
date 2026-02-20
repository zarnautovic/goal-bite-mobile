import { Stack } from 'expo-router';

export default function MealsLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen name="create" options={{ headerShown: false }} />
      <Stack.Screen name="[mealId]" options={{ title: 'Meal Details' }} />
      <Stack.Screen name="add-item" options={{ title: 'Add Meal Item' }} />
    </Stack>
  );
}
