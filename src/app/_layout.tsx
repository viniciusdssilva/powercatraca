import { Stack, ThemeProvider, DarkTheme, DefaultTheme } from 'expo-router';

import { useColorScheme } from '@/hooks/use-color-scheme';

export default function RootLayout() {
  return (
    <ThemeProvider value={useColorScheme() === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="index" options={{ title: 'PowerCatraca', headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}
