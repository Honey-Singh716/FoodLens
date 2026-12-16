import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';

import { AnimatedEntrance } from '@/components/ui/AnimatedEntrance';
import { AppText, Button, Card, Icon, Notice, Sheet, Skeleton, StackScreen } from '@/components/ui/core';
import { showToast } from '@/components/ui/Toast';
import { useCopy } from '@/hooks/use-copy';
import { getProduct } from '@/services/products/repository';
import { apiUrl } from '@/services/api';
import { explainIngredient, type IngredientExplanation } from '@/data/ingredients';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import type { ProductLookup, ProductRecord } from '@/types/product';
import { isPreviewCode, normalizeBarcode } from '@/utils/barcode';
import { formatStamp } from '@/utils/dates';
import { lightTap } from '@/utils/haptics';

export function ProductScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const code = typeof params.code === 'string' ? params.code : 'preview';
  const preview = isPreviewCode(code);
  const valid = normalizeBarcode(code) !== null;
  const t = useCopy();
  const [lookup, setLookup] = useState<ProductLookup | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [ingredientOpen, setIngredientOpen] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<IngredientExplanation | null>(null);
  const [explanationLoading, setExplanationLoading] = useState(false);
  const language = useAppStore((state) => state.language);

  const saved = useAppStore((state) => state.saved.some((item) => item.code === code));
  const toggleSaved = useAppStore((state) => state.toggleSaved);
  const addPantryItem = useAppStore((state) => state.addPantryItem);
  const addToCompare = useAppStore((state) => state.addToCompare);

  useEffect(() => {
    if (preview || !valid) {
      return;
    }
    let alive = true;
    void getProduct(code).then((result) => {
      if (alive) {
        setLookup(result);
      }
    });
    return () => {
      alive = false;
    };
  }, [code, preview, valid, reloadKey]);

  useEffect(() => {
    if (!ingredientOpen) {
      return;
    }
    let alive = true;
    void explainIngredient(ingredientOpen, language).then((result) => {
      if (alive) {
        setExplanation(result);
        setExplanationLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [ingredientOpen, language]);

  const product = lookup?.status === 'found' ? lookup.product : null;

  const share = async () => {
    if (!product) {
      await Share.share({ message: `${t('appName')}\n${t('barcodeLabel')}: ${code}\n${t('sharePending')}` });
      return;
    }
    const lines = [
      product.name ?? code,
      product.brand ? `Brand: ${product.brand}` : null,
      product.quantity ? `Qty: ${product.quantity}` : null,
      product.ingredientsText ? `Ingredients: ${product.ingredientsText}` : null,
      `${t('barcodeLabel')}: ${code}`,
      product.sourceUrl,
    ].filter(Boolean);
    await Share.share({ message: lines.join('\n') });
  };

  if (preview || !valid) {
    return (
      <StackScreen title={preview ? t('layoutPreview') : code}>
        <Notice>{preview ? t('layoutPreviewBody') : t('invalidBarcode')}</Notice>
        <AppText variant="title">{t('productNotLoaded')}</AppText>
      </StackScreen>
    );
  }

  return (
    <StackScreen title={product?.name ?? code}>
      {lookup === null ? (
        <LoadingProduct />
      ) : lookup.status === 'not-found' ? (
        <MissingProduct code={code} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : lookup.status === 'error' ? (
        <ErrorState reason={lookup.reason} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : product ? (
        <ProductBody
          product={product}
          stale={lookup.status === 'found' && lookup.stale}
          code={code}
          saved={saved}
          onToggleSaved={() => {
            void lightTap();
            void toggleSaved(code, {
              name: product.name,
              brand: product.brand,
              imageUrl: product.imageUrl,
            }).then((ok) => {
              if (!ok) {
                showToast(t('saveFailed'), 'error');
              }
            });
          }}
          onCompare={() => {
            addToCompare(code);
            router.navigate('/(tabs)/compare');
          }}
          onPantry={() => {
            addPantryItem(code, {
              name: product.name,
              brand: product.brand,
              imageUrl: product.imageUrl,
            });
            router.push('/pantry');
          }}
          onShare={() => void share()}
          onIngredient={(name) => {
            setExplanation(null);
            setExplanationLoading(true);
            setIngredientOpen(name);
          }}
        />
      ) : null}
      <Sheet visible={ingredientOpen !== null} title={ingredientOpen ?? ''} onClose={() => setIngredientOpen(null)}>
        <AppText variant="heading">{ingredientOpen}</AppText>
        {explanationLoading ? (
          <Skeleton height={14} />
        ) : explanation ? (
          <View style={{ gap: 8 }}>
            <AppText variant="caption" tone="muted">
              {explanation.category}
            </AppText>
            <AppText tone="secondary">
              {language === 'hi' ? explanation.purposeHi : explanation.purposeEn}
            </AppText>
          </View>
        ) : (
          <AppText tone="secondary">{t('ingredientExplainPending')}</AppText>
        )}
      </Sheet>
    </StackScreen>
  );
}

function LoadingProduct() {
  return (
    <View style={{ gap: 12 }}>
      <Skeleton height={200} width="100%" />
      <Skeleton width="70%" />
      <Skeleton width="45%" />
      <Skeleton height={120} />
      <Skeleton height={120} />
    </View>
  );
}

function ErrorState({ reason, onRetry }: { reason: string; onRetry: () => void }) {
  const t = useCopy();
  const message =
    reason === 'timeout'
      ? t('errorTimeout')
      : reason === 'rate-limit'
        ? t('errorRateLimit')
        : t('errorNetwork');
  return (
    <View style={{ gap: 12 }}>
      <Notice>{message}</Notice>
      <Button label={t('retry')} onPress={onRetry} />
    </View>
  );
}

function MissingProduct({ code, onRetry }: { code: string; onRetry: () => void }) {
  const t = useCopy();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const submit = async () => {
    const url = apiUrl('/api/products/contributions');
    if (!url) {
      setSubmitError(t('backendRequired'));
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          barcode: code,
          name: name.trim() || undefined,
          brand: brand.trim() || undefined,
          ingredientsText: ingredientsText.trim() || undefined,
        }),
      });
      if (!response.ok) {
        setSubmitError(t('errorNetwork'));
        return;
      }
      setSubmitted(true);
      setSheetOpen(false);
    } catch {
      setSubmitError(t('errorNetwork'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <Card>
        <EmptyStateLocal icon="search-outline" title={t('productNotFound')} body={t('productNotFoundBody')} />
      </Card>
      {submitted ? <Notice>{t('submitThanks')}</Notice> : null}
      <Button label={t('retry')} onPress={onRetry} />
      <Button label={t('searchByName')} variant="secondary" onPress={() => router.navigate({ pathname: '/(tabs)/explore', params: { q: '' } })} />
      <Button label={t('scanLabel')} variant="secondary" onPress={() => router.navigate({ pathname: '/(tabs)/scan', params: { intent: 'label' } })} />
      <Button label={t('manualEntry')} variant="secondary" onPress={() => router.navigate('/(tabs)/scan')} />
      <Button label={t('submitProduct')} variant="secondary" onPress={() => setSheetOpen(true)} />
      <AppText variant="caption" tone="secondary" style={{ textAlign: 'center' }}>
        {t('barcodeLabel')}: {code}
      </AppText>

      <Sheet visible={sheetOpen} title={t('submitTitle')} onClose={() => setSheetOpen(false)}>
        <AppText tone="secondary">{t('submitBody')}</AppText>
        <SubmitField label={t('productNameLabel')} value={name} onChange={setName} />
        <SubmitField label={t('brand')} value={brand} onChange={setBrand} />
        <SubmitField label={t('ingredients')} value={ingredientsText} onChange={setIngredientsText} multiline />
        {submitError ? (
          <AppText variant="caption" color="#8A4B32">
            {submitError}
          </AppText>
        ) : null}
        <Button label={submitting ? t('loading') : t('submitProduct')} onPress={() => void submit()} />
      </Sheet>
    </View>
  );
}

function SubmitField({ label, value, onChange, multiline = false }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean }) {
  const colors = useColors();
  return (
    <View style={{ gap: 4 }}>
      <AppText variant="label" tone="secondary">
        {label}
      </AppText>
      <TextInput
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        autoCorrect={false}
        placeholderTextColor={colors.textMuted}
        style={{
          minHeight: multiline ? 96 : 48,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.background,
          color: colors.text,
          paddingHorizontal: 14,
          paddingVertical: 10,
          fontSize: 15,
          textAlignVertical: 'top',
        }}
      />
    </View>
  );
}

function EmptyStateLocal({ icon, title, body }: { icon: React.ComponentProps<typeof Icon>['name']; title: string; body: string }) {
  const colors = useColors();
  return (
    <View style={{ alignItems: 'center', gap: 8, paddingVertical: 12 }}>
      <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: colors.sage, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} color={colors.primary} />
      </View>
      <AppText variant="heading" style={{ textAlign: 'center' }}>{title}</AppText>
      <AppText tone="secondary" style={{ textAlign: 'center' }}>{body}</AppText>
    </View>
  );
}

function ProductBody({
  product,
  stale,
  code,
  saved,
  onToggleSaved,
  onCompare,
  onPantry,
  onShare,
  onIngredient,
}: {
  product: ProductRecord;
  stale: boolean;
  code: string;
  saved: boolean;
  onToggleSaved: () => void;
  onCompare: () => void;
  onPantry: () => void;
  onShare: () => void;
  onIngredient: (name: string) => void;
}) {
  const t = useCopy();
  const colors = useColors();
  const nutrition = product.nutrition;

  return (
    <View style={{ gap: 16 }}>
      <AnimatedEntrance>
        <View style={{ gap: 16 }}>
          <View style={[styles.hero, { backgroundColor: colors.sage }]}>
            {product.imageUrl ? (
              <Image source={{ uri: product.imageUrl }} style={styles.heroImage} contentFit="contain" transition={200} />
            ) : (
              <>
                <Icon name="image-outline" size={36} color={colors.primary} />
                <AppText variant="caption" tone="secondary">
                  {t('notAvailable')}
                </AppText>
              </>
            )}
          </View>

          <View style={{ gap: 4 }}>
            <AppText variant="title">{product.name ?? code}</AppText>
            <AppText tone="secondary">
              {[product.brand, product.quantity].filter(Boolean).join(' · ') || t('notAvailable')}
            </AppText>
            {product.categories[0] ? (
              <AppText variant="caption" tone="muted">
                {product.categories.slice(0, 3).join(' · ')}
              </AppText>
            ) : null}
          </View>

          {stale ? <Notice>{t('staleCacheNote')}</Notice> : null}

          <Card>
            <Action icon="git-compare-outline" label={t('compareAction')} onPress={onCompare} />
            <Action icon={saved ? 'bookmark' : 'bookmark-outline'} label={saved ? t('saved') : t('save')} onPress={onToggleSaved} />
            <Action icon="cube-outline" label={t('addToPantry')} onPress={onPantry} />
            <Action icon="barcode-outline" label={t('scanAnother')} onPress={() => router.navigate('/(tabs)/scan')} />
            <Action icon="share-outline" label={t('share')} onPress={onShare} />
          </Card>
        </View>
      </AnimatedEntrance>

      <AnimatedEntrance delay={80}>
      <Section title={t('productOverview')}>
        <Fact label={t('brand')} value={product.brand} />
        <Fact label={t('quantity')} value={product.quantity} />
        <Fact label={t('category')} value={product.categories.slice(0, 5).join(', ') || null} />
        <Fact label={t('manufacturer')} value={product.manufacturer} />
        <Fact label={t('barcodeLabel')} value={product.code} mono />
        <Fact label={t('source')} value="Open Food Facts" />
        <Fact label={t('retrievedAt')} value={formatStamp(product.retrievedAt)} />
        <Fact label={t('lastUpdated')} value={product.lastModified ? formatStamp(product.lastModified) : null} />
      </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={140}>
      <Section title={t('ingredients')}>
        {product.ingredientsText ? (
          <View style={{ gap: 8 }}>
            <AppText tone="secondary">{product.ingredientsText}</AppText>
            <IngredientChips text={product.ingredientsText} onSelect={onIngredient} />
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/ingredients', params: { code } })}>
              <AppText variant="label" color={colors.primary}>
                {t('decoder')}
              </AppText>
            </Pressable>
          </View>
        ) : (
          <AppText tone="secondary">{t('notRetrieved')}</AppText>
        )}
      </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={200}>
      <Section title={t('allergens')} caution={t('allergenCaution')}>
        <TagRow tags={product.allergens} empty={t('notAvailable')} />
        {product.traces.length > 0 ? (
          <AppText variant="caption" tone="secondary">
            {t('tracesLabel')}: {product.traces.join(', ')}
          </AppText>
        ) : null}
      </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={260}>
      <Section title={t('nutrition')}>
        {nutrition ? (
          <View style={{ gap: 6 }}>
            <AppText variant="caption" tone="muted">
              {t('per100g')}
            </AppText>
            <NutritionRow label={t('energyKcal')} value={nutrition.energyKcal} unit="kcal" />
            <NutritionRow label={t('fat')} value={nutrition.fat} unit="g" />
            <NutritionRow label={t('carbohydrates')} value={nutrition.carbohydrates} unit="g" />
            <NutritionRow label={t('sugars')} value={nutrition.sugars} unit="g" />
            <NutritionRow label={t('fiber')} value={nutrition.fiber} unit="g" />
            <NutritionRow label={t('proteins')} value={nutrition.proteins} unit="g" />
            <NutritionRow label={t('salt')} value={nutrition.salt} unit="g" />
          </View>
        ) : (
          <AppText tone="secondary">{t('notRetrieved')}</AppText>
        )}
      </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={320}>
      <Section title={t('additives')}>
        <TagRow tags={product.additives} empty={t('notAvailable')} />
      </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={380}>
      <Section title={t('packaging')}>
        <TagRow tags={product.packaging} empty={t('notAvailable')} />
        {product.countries.length > 0 ? (
          <AppText variant="caption" tone="secondary">
            {t('countriesLabel')}: {product.countries.join(', ')}
          </AppText>
        ) : null}
      </Section>
      </AnimatedEntrance>
    </View>
  );
}

function Section({ title, caution, children }: { title: string; caution?: string; children: React.ReactNode }) {
  return (
    <Card>
      <AppText variant="heading">{title}</AppText>
      {children}
      {caution ? (
        <AppText variant="caption" tone="secondary">
          {caution}
        </AppText>
      ) : null}
    </Card>
  );
}

function Fact({ label, value, mono = false }: { label: string; value?: string | null; mono?: boolean }) {
  const t = useCopy();
  return (
    <View style={styles.fact}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <AppText style={mono ? styles.mono : undefined}>{value ?? t('notAvailable')}</AppText>
    </View>
  );
}

function TagRow({ tags, empty }: { tags: string[]; empty: string }) {
  const colors = useColors();
  if (tags.length === 0) {
    return <AppText tone="secondary">{empty}</AppText>;
  }
  return (
    <View style={styles.tagWrap}>
      {tags.map((tag) => (
        <View key={tag} style={[styles.tag, { backgroundColor: colors.sage }]}>
          <AppText variant="caption" color={colors.primary}>
            {tag}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function NutritionRow({ label, value, unit }: { label: string; value: number | null; unit: string }) {
  if (value === null) {
    return null;
  }
  return (
    <View style={styles.nutritionRow}>
      <AppText variant="caption" tone="secondary" style={styles.flex}>
        {label}
      </AppText>
      <AppText variant="caption">
        {value} {unit}
      </AppText>
    </View>
  );
}

function IngredientChips({ text, onSelect }: { text: string; onSelect: (name: string) => void }) {
  const parts = text
    .split(/[,;.(\n]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 1 && part.length < 60)
    .slice(0, 30);
  return (
    <View style={styles.tagWrap}>
      {parts.map((part) => (
        <Pressable key={part} accessibilityRole="button" onPress={() => onSelect(part)} style={[styles.tag, { backgroundColor: '#E2EBDD' }]}>
          <AppText variant="caption" color="#214E36">
            {part}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

function Action({ icon, label, onPress }: { icon: React.ComponentProps<typeof Icon>['name']; label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.action}>
      <Icon name={icon} color={colors.primary} />
      <AppText style={styles.flex}>{label}</AppText>
      <Icon name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { height: 200, borderRadius: 24, alignItems: 'center', justifyContent: 'center', gap: 8, overflow: 'hidden' },
  heroImage: { width: '100%', height: '100%' },
  fact: { gap: 2 },
  mono: { fontFamily: 'monospace', letterSpacing: 0.5 },
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  nutritionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
});
