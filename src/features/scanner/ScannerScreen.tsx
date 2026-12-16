import { CameraView, scanFromURLAsync, useCameraPermissions, type BarcodeType } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Alert, Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Icon, Sheet } from '@/components/ui/core';
import { ScalePressable } from '@/components/ui/ScalePressable';
import { useCopy } from '@/hooks/use-copy';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import { normalizeBarcode } from '@/utils/barcode';
import { lightTap, successTap } from '@/utils/haptics';

const BARCODE_TYPES: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e', 'itf14'];
const RESCAN_COOLDOWN_MS = 2500;

export function ScannerScreen() {
  const t = useCopy();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ intent?: string }>();
  const reduced = useReducedMotion();
  const torchPreferred = useAppStore((state) => state.torchPreferred);
  const setTorchPreferred = useAppStore((state) => state.setTorchPreferred);
  const recordScan = useAppStore((state) => state.recordScan);

  const [permission, requestPermission] = useCameraPermissions();
  const [entryOpen, setEntryOpen] = useState(params.intent === 'manual');
  const [prevIntent, setPrevIntent] = useState(params.intent);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [barcode, setBarcode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [detectedCode, setDetectedCode] = useState<string | null>(null);
  const lastScan = useRef<{ code: string; at: number } | null>(null);
  const scan = useSharedValue(0);

  if (params.intent !== prevIntent) {
    setPrevIntent(params.intent);
    if (params.intent === 'manual') {
      setEntryOpen(true);
    }
  }

  useEffect(() => {
    if (params.intent === 'manual') {
      router.setParams({ intent: undefined });
    }
  }, [params.intent]);

  useEffect(() => {
    if (reduced) {
      return;
    }
    scan.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [reduced, scan]);

  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scan.value * 182 }],
  }));

  const openProduct = (code: string, method: 'barcode' | 'manual-entry') => {
    if (locked) {
      return;
    }
    setLocked(true);
    setDetectedCode(code);
    void successTap();
    recordScan(code, method);
    router.push({ pathname: '/product/[code]', params: { code } });
    setTimeout(() => {
      setLocked(false);
      setDetectedCode(null);
    }, RESCAN_COOLDOWN_MS);
  };

  const onBarcodeScanned = ({ data }: { data: string }) => {
    const code = normalizeBarcode(data);
    if (!code) {
      return;
    }
    const now = Date.now();
    if (lastScan.current && lastScan.current.code === code && now - lastScan.current.at < RESCAN_COOLDOWN_MS) {
      return;
    }
    lastScan.current = { code, at: now };
    openProduct(code, 'barcode');
  };

  const submit = () => {
    const code = normalizeBarcode(barcode);
    if (!code) {
      setError(t('invalidBarcode'));
      return;
    }
    void lightTap();
    setEntryOpen(false);
    setBarcode('');
    setError(null);
    openProduct(code, 'manual-entry');
  };

  const pickBarcodeImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) {
      return;
    }
    setPhotoOpen(false);
    try {
      const hits = await scanFromURLAsync(asset.uri, BARCODE_TYPES);
      const code = hits.map((hit) => normalizeBarcode(hit.data)).find((value): value is string => value !== null);
      if (code) {
        openProduct(code, 'barcode');
      } else {
        Alert.alert(t('photoTitle'), t('photoNoBarcode'));
      }
    } catch {
      Alert.alert(t('photoTitle'), t('photoNoBarcode'));
    }
  };

  const cameraDenied = permission && !permission.granted && !permission.canAskAgain;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: 18 }]}>
      {permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torchPreferred}
          barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
          onBarcodeScanned={locked ? undefined : onBarcodeScanned}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#101A14' }]} />
      )}

      <View style={styles.topBar}>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          onPress={() => router.back()}
          style={styles.iconButton}
        >
          <Icon name="arrow-back" size={22} color="#F1F5EE" />
        </ScalePressable>

        <View style={styles.titlePill}>
          <AppText variant="label" color="#F1F5EE">
            {t('scannerKicker')}
          </AppText>
        </View>

        {permission?.granted ? (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={t('torch')}
            accessibilityState={{ selected: torchPreferred }}
            onPress={() => {
              void lightTap();
              setTorchPreferred(!torchPreferred);
            }}
            style={[
              styles.iconButton,
              torchPreferred && styles.iconButtonActive,
            ]}
          >
            <Icon
              name={torchPreferred ? 'flashlight' : 'flashlight-outline'}
              size={22}
              color={torchPreferred ? '#142D22' : '#F1F5EE'}
            />
          </ScalePressable>
        ) : (
          <View style={styles.topSpacer} />
        )}
      </View>

      {!permission ? (
        <View style={styles.flex} />
      ) : !permission.granted ? (
        <View style={styles.centerStage}>
          <View style={styles.permissionCard}>
            <View style={styles.permIcon}>
              <Icon name="camera-outline" size={24} color="#C8E8A5" />
            </View>
            <AppText variant="heading" color="#F1F5EE" style={styles.centerText}>
              {t('cameraPermission')}
            </AppText>
            <AppText variant="caption" color="#A9B8AD" style={styles.centerText}>
              {cameraDenied ? t('cameraDeniedBody') : t('cameraPermissionBody')}
            </AppText>
            <View style={styles.permActions}>
              {cameraDenied ? (
                <Button label={t('openSettings')} onPress={() => void Linking.openSettings()} />
              ) : (
                <Button label={t('allowCamera')} onPress={() => void requestPermission()} />
              )}
              <ScalePressable
                accessibilityRole="button"
                onPress={() => setEntryOpen(true)}
                style={styles.darkSecondaryButton}
              >
                <Icon name="keypad-outline" size={18} color="#C8E8A5" />
                <AppText variant="label" color="#F1F5EE">
                  {t('manualEntry')}
                </AppText>
              </ScalePressable>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.cameraStage}>
          <View style={styles.headerBlock}>
            <AppText variant="title" color="#F1F5EE" style={styles.centerText}>
              {t('scannerTitle')}
            </AppText>
            <AppText variant="caption" color="#C8D6CC" style={styles.centerText}>
              {t('scannerFrameHint')}
            </AppText>
          </View>

          <View style={styles.frame}>
            <Corner style={styles.topLeft} />
            <Corner style={styles.topRight} />
            <Corner style={styles.bottomLeft} />
            <Corner style={styles.bottomRight} />
            {reduced ? null : <Animated.View style={[styles.line, lineStyle]} />}
            {detectedCode ? (
              <View style={styles.detectedBadge}>
                <Icon name="checkmark-circle" size={18} color="#142D22" />
                <AppText variant="label" color="#142D22">
                  {t('scanSuccess')}
                </AppText>
              </View>
            ) : null}
          </View>

          <View style={styles.bottomBlock}>
            {params.intent === 'label' ? (
              <View style={styles.darkNotice}>
                <Icon name="document-text-outline" size={18} color="#C8E8A5" />
                <AppText variant="caption" color="#F1F5EE" style={styles.flex}>
                  {t('labelIntent')}
                </AppText>
              </View>
            ) : (
              <AppText variant="caption" color="#A9B8AD" style={styles.centerText}>
                {t('instructions')}
              </AppText>
            )}

            <View style={styles.controls}>
              <Control icon="keypad-outline" label={t('manualEntry')} onPress={() => setEntryOpen(true)} />
              <Control icon="image-outline" label={t('choosePhoto')} onPress={() => setPhotoOpen(true)} />
            </View>
          </View>
        </View>
      )}

      <Sheet visible={entryOpen} title={t('manualEntry')} onClose={() => setEntryOpen(false)}>
        <AppText variant="caption" tone="secondary">
          {t('barcodeHelp')}
        </AppText>
        <View
          style={[
            styles.inputRow,
            {
              borderColor: error ? colors.destructive : colors.border,
              backgroundColor: colors.background,
            },
          ]}
        >
          <TextInput
            value={barcode}
            onChangeText={(value) => {
              setBarcode(value);
              setError(null);
            }}
            keyboardType="number-pad"
            returnKeyType="done"
            onSubmitEditing={submit}
            autoFocus={entryOpen}
            autoCorrect={false}
            accessibilityLabel={t('barcodeLabel')}
            placeholder={t('barcodeLabel')}
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text }]}
          />
          {barcode.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('clearSearch')}
              onPress={() => {
                setBarcode('');
                setError(null);
              }}
              hitSlop={6}
              style={styles.clearBtn}
            >
              <Icon name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        {error ? (
          <AppText variant="caption" color={colors.destructive}>
            {error}
          </AppText>
        ) : null}
        <Button label={t('continue')} onPress={submit} />
      </Sheet>

      <Sheet visible={photoOpen} title={t('photoTitle')} onClose={() => setPhotoOpen(false)}>
        <AppText variant="caption" tone="secondary">
          {t('photoBody')}
        </AppText>
        <Button label={t('photoPick')} icon="image-outline" onPress={() => void pickBarcodeImage()} />
        <Button label={t('close')} variant="secondary" onPress={() => setPhotoOpen(false)} />
      </Sheet>
    </View>
  );
}

function Control({
  icon,
  label,
  onPress,
}: {
  icon: ComponentProps<typeof Icon>['name'];
  label: string;
  onPress: () => void;
}) {
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      containerStyle={styles.flex}
      style={styles.control}
    >
      <Icon name={icon} size={20} color="#C8E8A5" />
      <AppText variant="label" color="#F1F5EE" numberOfLines={1}>
        {label}
      </AppText>
    </ScalePressable>
  );
}

function Corner({ style }: { style: object }) {
  return <View style={[styles.corner, style]} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#101A14',
    paddingHorizontal: 20,
    gap: 12,
  },
  topBar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(16, 26, 20, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(241, 245, 238, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonActive: {
    backgroundColor: '#C8E8A5',
    borderColor: '#C8E8A5',
  },
  titlePill: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: 'rgba(16, 26, 20, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(241, 245, 238, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topSpacer: {
    width: 48,
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
  },
  permissionCard: {
    borderRadius: 16,
    backgroundColor: '#19271F',
    borderWidth: 1,
    borderColor: '#34463A',
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },
  permIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#23342A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permActions: {
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  darkSecondaryButton: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#23342A',
    borderWidth: 1,
    borderColor: '#34463A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  cameraStage: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  headerBlock: {
    gap: 4,
  },
  centerText: {
    textAlign: 'center',
  },
  frame: {
    height: 236,
    borderRadius: 20,
    backgroundColor: 'rgba(16, 26, 20, 0.18)',
    overflow: 'hidden',
  },
  line: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: 24,
    height: 2,
    backgroundColor: '#C8E8A5',
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#C8E8A5',
  },
  topLeft: { top: 14, left: 14, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 8 },
  topRight: { top: 14, right: 14, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 8 },
  bottomLeft: { bottom: 14, left: 14, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 8 },
  bottomRight: { bottom: 14, right: 14, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 8 },
  detectedBadge: {
    position: 'absolute',
    alignSelf: 'center',
    top: '44%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#C8E8A5',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  bottomBlock: {
    gap: 12,
  },
  darkNotice: {
    borderRadius: 12,
    backgroundColor: 'rgba(25, 39, 31, 0.9)',
    borderWidth: 1,
    borderColor: '#34463A',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  controls: {
    flexDirection: 'row',
    gap: 10,
  },
  control: {
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(25, 39, 31, 0.92)',
    borderWidth: 1,
    borderColor: '#34463A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  inputRow: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 6,
  },
  input: {
    flex: 1,
    minHeight: 48,
    fontSize: 17,
    letterSpacing: 1,
  },
  clearBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
});
