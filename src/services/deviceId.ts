import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

const DEVICE_ID_KEY = 'device_id';

let memoryDeviceId: string | null = null;

function isUuid(value: string | null): value is string {
  return Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value));
}

async function readStoredDeviceId(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(DEVICE_ID_KEY);
      }
    } catch {
      return null;
    }
    return null;
  }

  try {
    return await AsyncStorage.getItem(DEVICE_ID_KEY);
  } catch {
    return null;
  }
}

async function writeStoredDeviceId(deviceId: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(DEVICE_ID_KEY, deviceId);
      }
    } catch {
      // giữ id trong phiên nếu localStorage bị chặn
    }
    return;
  }

  try {
    await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
  } catch {
    // AsyncStorage lỗi không chặn app
  }
}

/** Sinh và lưu `device_id` UUID bền vững: localStorage trên Web, AsyncStorage trên mobile. */
export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await readStoredDeviceId();
  if (isUuid(existing)) {
    memoryDeviceId = existing;
    return existing;
  }

  if (isUuid(memoryDeviceId)) {
    await writeStoredDeviceId(memoryDeviceId);
    return memoryDeviceId;
  }

  const deviceId = Crypto.randomUUID();
  memoryDeviceId = deviceId;
  await writeStoredDeviceId(deviceId);
  return deviceId;
}
