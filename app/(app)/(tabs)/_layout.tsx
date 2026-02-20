import { Tabs } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          height: 72,
          paddingBottom: 10,
          paddingTop: 8,
          borderTopColor: '#ecf2ec',
          backgroundColor: '#ffffff',
        },
        tabBarActiveTintColor: '#4cae4f',
        tabBarInactiveTintColor: '#8a968b',
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <MaterialIcons color={color} name="dashboard" size={size} />,
        }}
      />
      <Tabs.Screen
        name="meals"
        options={{
          title: 'Log',
          tabBarIcon: ({ color, size }) => <MaterialIcons color={color} name="post-add" size={size} />,
        }}
      />
      <Tabs.Screen
        name="foods"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, size }) => <MaterialIcons color={color} name="search" size={size} />,
        }}
      />
      <Tabs.Screen
        name="recipes"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <MaterialIcons color={color} name="person" size={size} />,
        }}
      />
    </Tabs>
  );
}
