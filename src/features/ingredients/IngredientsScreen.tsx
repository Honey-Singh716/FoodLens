import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import * as Speech from 'expo-speech';

import { AppText, Card, Skeleton, StackScreen } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { explainIngredient, type IngredientExplanation } from '@/data/ingredients';
import { getProduct } from '@/services/products/repository';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import { isPreviewCode, normalizeBarcode } from '@/utils/barcode';
import type { ProductRecord } from '@/types/product';

export function IngredientsScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const code = typeof params.code === 'string' ? params.code : '';
  const valid = normalizeBarcode(code) !== null && !isPreviewCode(code);
  const t = useCopy();
  const colors = useColors();
  const language = useAppStore((state) => state.language);
  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [speaking, setSpeaking] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<IngredientExplanation | null>(null);
  const [explanationLoading, setExplanationLoading] = useState(false);

  useEffect(() => {
    if (!selected) {
      return;
    }
    let alive = true;
    void explainIngredient(selected, language).then((result) => {
      if (alive) {
        setExplanation(result);
        setExplanationLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [selected, language]);

  useEffect(() => {
    if (!valid) {
      return;
    }
    let alive = true;
    void getProduct(code).then((result) => {
      if (!alive) {
        return;
      }
      setProduct(result.status === 'found' ? result.product : null);
      setState('done');
    });
    return () => {
      alive = false;
    };
  }, [code, valid]);

  const speak = () => {
    const text = product?.ingredientsText ?? t('decoderEmpty');
    setSpeaking(true);
    Speech.speak(text.slice(0, 3900), {
      language: language === 'hi' ? 'hi-IN' : 'en-IN',
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const ingredients = product?.ingredientsText
    ? product.ingredientsText
        .split(/[,;.(\n]/)
        .map((part) => part.trim())
        .filter((part) => part.length > 1 && part.length < 80)
        .slice(0, 40)
    : [];

  return (
    <StackScreen title={t('decoder')}>
      {state === 'loading' ? (
        <View style={{ gap: 10 }}>
          <Skeleton height={18} width="40%" />
          <Skeleton height={14} />
          <Skeleton height={14} width="80%" />
        </View>
      ) : product && ingredients.length > 0 ? (
        <Card>
          <AppText variant="heading">{product.name ?? code}</AppText>
          <View style={styles.chips}>
            {ingredients.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                onPress={() => {
                  setExplanation(null);
                  setExplanationLoading(true);
                  setSelected(item);
                }}
                style={[styles.chip, { backgroundColor: selected === item ? colors.primary : colors.sage }]}
              >
                <AppText variant="caption" color={selected === item ? colors.primaryText : colors.primary}>
                  {item}
                </AppText>
              </Pressable>
            ))}
          </View>
          {selected ? (
            <View style={{ gap: 6 }}>
              <AppText variant="label">{selected}</AppText>
              {explanationLoading ? (
                <Skeleton height={14} />
              ) : explanation ? (
                <AppText variant="caption" tone="secondary">
                  {language === 'hi' ? explanation.purposeHi : explanation.purposeEn}
                </AppText>
              ) : (
                <AppText variant="caption" tone="secondary">
                  {t('ingredientExplainPending')}
                </AppText>
              )}
            </View>
          ) : (
            <AppText variant="caption" tone="secondary">
              {t('ingredientExplainPending')}
            </AppText>
          )}
        </Card>
      ) : (
        <Card>
          <AppText variant="heading">{valid ? code : t('notAvailable')}</AppText>
          <AppText tone="secondary">{t('decoderEmpty')}</AppText>
        </Card>
      )}
      <Card>
        <Pressable accessibilityRole="button" onPress={speak} style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText variant="label" color={colors.primary}>
            {speaking ? `${t('voice')}…` : t('voice')}
          </AppText>
        </Pressable>
        <AppText variant="caption" tone="secondary">
          {t('voiceLater')}
        </AppText>
      </Card>
    </StackScreen>
  );
}

const styles = {
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 6 },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
};
