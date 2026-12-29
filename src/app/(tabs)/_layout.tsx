import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useAllOrders } from '../../lib/account';
import { isActive } from '../../lib/orderView';
import { priceCart, useShop } from '../../lib/store';
import { colors } from '../../lib/theme';

export default function TabsLayout() {
  const { cart, now } = useShop();
  const orders = useAllOrders();
  const count = priceCart(cart, undefined, 'standard').count;
  const live = orders.filter((o) => isActive(o, now)).length;
  return (
    <Tabs
      screenOptions={{
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarBadgeStyle: { backgroundColor: colors.coral, color: '#fff', fontSize: 11 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Shop',
          tabBarIcon: ({ color, size }) => <Ionicons name="storefront" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, size }) => <Ionicons name="search" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: 'Bag',
          tabBarBadge: count || undefined,
          tabBarIcon: ({ color, size }) => <Ionicons name="bag-handle" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarBadge: live || undefined,
          tabBarIcon: ({ color, size }) => <Ionicons name="cube" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-circle" color={color as string} size={size} />,
        }}
      />
    </Tabs>
  );
}
