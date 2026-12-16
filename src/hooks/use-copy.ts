import { hi, en, type CopyKey } from '@/i18n/copy';
import { useAppStore } from '@/store/use-app-store';

export function useCopy() {
  const language = useAppStore((state) => state.language);
  const table = language === 'hi' ? hi : en;
  return (key: CopyKey) => table[key];
}
