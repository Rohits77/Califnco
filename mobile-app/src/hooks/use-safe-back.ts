import { useCallback } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { BackHandler, Platform } from 'react-native';

export function useSafeBack(fallback: '/(tabs)' | '/(tabs)/profile' | '/cart') {
  const router = useRouter();

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
  }, [fallback, router]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;

      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (router.canGoBack()) return false;
        router.replace(fallback);
        return true;
      });

      return () => subscription.remove();
    }, [fallback, router])
  );

  return goBack;
}
