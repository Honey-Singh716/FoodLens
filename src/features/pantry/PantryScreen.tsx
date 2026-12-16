import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, TextInput, View } from 'react-native';

import { ProductRow } from '@/components/products/ProductRow';
import { AppText, Button, Card, EmptyState, Icon, Sheet, StackScreen } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { useResolvedProduct } from '@/services/products/resolver';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import { parseIsoDate } from '@/utils/dates';
import { cancelExpiryReminder, syncExpiryReminder } from '@/services/notifications';
import type { PantryItem } from '@/types/records';

export function PantryScreen() {
  const t = useCopy();
  const colors = useColors();
  const pantry = useAppStore((state) => state.pantry);
  const removePantryItem = useAppStore((state) => state.removePantryItem);
  const [editing, setEditing] = useState<PantryItem | null>(null);

  return (
    <StackScreen title={t('pantry')}>
      <AppText variant="caption" tone="secondary">
        {t('pantryIntro')}
      </AppText>
      {pantry.length === 0 ? (
        <Card>
          <EmptyState icon="cube-outline" title={t('pantryEmptyTitle')} body={t('pantryEmptyBody')} />
          <Button label={t('scanProduct')} onPress={() => router.navigate('/(tabs)/scan')} />
        </Card>
      ) : (
        pantry.map((item) => (
          <ProductRow
            key={item.id}
            code={item.code}
            initialMeta={{ name: item.name, brand: item.brand, imageUrl: item.imageUrl }}
            secondaryText={`${t('itemQuantity')}: ${item.quantity}${item.expiryDate ? ` · ${t('expiryDate')}: ${item.expiryDate}` : ''}`}
            onPress={() => setEditing(item)}
            rightSlot={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t('remove')} ${item.name ?? item.code}`}
                onPress={() => {
                  removePantryItem(item.id);
                  void cancelExpiryReminder(item.id);
                }}
                hitSlop={8}
                style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="trash-outline" size={18} color={colors.textMuted} />
              </Pressable>
            }
          />
        ))
      )}
      <PantryEditor item={editing} onClose={() => setEditing(null)} />
    </StackScreen>
  );
}

function PantryEditor({ item, onClose }: { item: PantryItem | null; onClose: () => void }) {
  const t = useCopy();
  const colors = useColors();
  const updatePantryItem = useAppStore((state) => state.updatePantryItem);
  const resolved = useResolvedProduct(item?.code ?? '', item ? { name: item.name, brand: item.brand, imageUrl: item.imageUrl } : undefined);
  const [quantity, setQuantity] = useState('1');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [reminder, setReminder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  if (item && loadedFor !== item.id) {
    setLoadedFor(item.id);
    setQuantity(String(item.quantity));
    setPurchaseDate(item.purchaseDate ?? '');
    setExpiryDate(item.expiryDate ?? '');
    setReminder(item.reminderEnabled);
    setError(null);
  }
  if (!item && loadedFor !== null) {
    setLoadedFor(null);
  }

  const save = () => {
    if (!item) {
      return;
    }
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty < 0) {
      setError(t('invalidDate'));
      return;
    }
    const purchase = purchaseDate.trim() ? parseIsoDate(purchaseDate.trim()) : null;
    const expiry = expiryDate.trim() ? parseIsoDate(expiryDate.trim()) : null;
    if ((purchaseDate.trim() && !purchase) || (expiryDate.trim() && !expiry)) {
      setError(t('invalidDate'));
      return;
    }
    const patch = {
      quantity: qty,
      purchaseDate: purchase,
      expiryDate: expiry,
      reminderEnabled: reminder,
    };
    updatePantryItem(item.id, patch);
    void syncExpiryReminder({ ...item, ...patch }, resolved.name ?? t('expiryReminders'));
    onClose();
  };

  return (
    <Sheet visible={item !== null} title={item ? (resolved.name ?? t('unknownProduct')) : ''} onClose={onClose}>
      <Field label={t('itemQuantity')} value={quantity} onChange={setQuantity} keyboard="decimal-pad" />
      <Field label={t('purchaseDate')} value={purchaseDate} onChange={setPurchaseDate} placeholder={t('datePlaceholder')} />
      <Field label={t('expiryDate')} value={expiryDate} onChange={setExpiryDate} placeholder={t('datePlaceholder')} />
      <AppText variant="caption" tone="secondary">
        {t('dateHint')}
      </AppText>
      <View style={styles.switchRow}>
        <AppText style={styles.flex}>{t('reminder')}</AppText>
        <Switch value={reminder} onValueChange={setReminder} trackColor={{ true: colors.primary }} />
      </View>
      {error ? (
        <AppText variant="caption" color={colors.destructive}>
          {error}
        </AppText>
      ) : null}
      <Button label={t('continue')} onPress={save} />
    </Sheet>
  );
}

function Field({ label, value, onChange, placeholder, keyboard }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; keyboard?: 'default' | 'decimal-pad' }) {
  const colors = useColors();
  return (
    <View style={{ gap: 4 }}>
      <AppText variant="label" tone="secondary">
        {label}
      </AppText>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardType={keyboard}
        autoCorrect={false}
        style={{ minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, color: colors.text, paddingHorizontal: 14, fontSize: 15 }}
      />
    </View>
  );
}

const styles = {
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 },
  flex: { flex: 1 },
  switchRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 44 },
};
