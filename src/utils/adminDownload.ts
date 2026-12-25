import * as Clipboard from 'expo-clipboard';
import { Platform } from 'react-native';

export function stringifyJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export async function copyJson(value: unknown): Promise<void> {
  await Clipboard.setStringAsync(stringifyJson(value));
}

export async function downloadJsonFile(filename: string, value: unknown): Promise<void> {
  const text = stringifyJson(value);
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    return;
  }
  await Clipboard.setStringAsync(text);
}
