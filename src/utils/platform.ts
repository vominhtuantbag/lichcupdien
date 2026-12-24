import { Platform } from 'react-native';

export const isWeb = Platform.OS === 'web';
export const isNative = Platform.OS === 'ios' || Platform.OS === 'android';

/** Bọc API native: trên Web trả fallback thay vì crash. */
export async function withNativeFallback<T>(
  nativeFn: () => Promise<T>,
  fallback: T,
): Promise<T> {
  if (isWeb) {
    try {
      return await nativeFn();
    } catch {
      return fallback;
    }
  }
  return nativeFn();
}
