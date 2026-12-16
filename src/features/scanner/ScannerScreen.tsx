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

import { AppText, Button, Icon, Notice, Sheet } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useAppStore } from '@/store/use-app-store';
import { normalizeBarcode } from '@/utils/barcode';
import { lightTap, successTap } from '@/utils/haptics';

const BARCODE_TYPES: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e', 'itf14'];
const RESCAN_COOLDOWN_MS = 2500;

export function ScannerScreen() {
  const t = useCopy();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ intent?: string }>();
  const reduced = useReducedMotion();
  const torchPreferred = useAppStore((state) => state.torchPreferred);
  const setTorchPreferred = useAppStore((state) => state.setTorchPreferred);
  const recordScan = useAppStore((state) => state.recordScan);

  const [permission, requestPermission] = useCameraPermissions();
  const [entryOpen, setEntryOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [barcode, setBarcode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const lastScan = useRef<{ code: string; at: number } | null>(null);
  const scan = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      return;
    }
    scan.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [reduced, scan]);

  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scan.value * 168 }],
  }));

  const openProduct = (code: string, method: 'barcode' | 'manual-entry') => {
    if (locked) {
      return;
    }
    setLocked(true);
    void successTap();
    recordScan(code, method);
    router.push({ pathname: '/product/[code]', params: { code } });
    setTimeout(() => setLocked(false), RESCAN_COOLDOWN_MS);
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
    <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: 16 }]}>
      {permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torchPreferred}
          barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
          onBarcodeScanned={locked ? undefined : onBarcodeScanned}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0E1A14' }]} />
      )}

      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          onPress={() => router.back()}
          style={styles.iconButton}
        >
          <Icon name="arrow-back" color="#F7F8F2" />
        </Pressable>
        <View style={styles.topActions}>
          {permission?.granted ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('torch')}
              onPress={() => setTorchPreferred(!torchPreferred)}
              style={styles.iconButton}
            >
              <Icon name={torchPreferred ? 'flashlight' : 'flashlight-outline'} color="#F7F8F2" />
            </Pressable>
          ) : null}
        </View>
      </View>

      {!permission ? null : !permission.granted ? (
        <View style={styles.permissionCard}>
          <AppText variant="heading" color="#F7F8F2">
            {t('cameraPermission')}
          </AppText>
          <AppText variant="caption" color="#C5D1C8">
            {cameraDenied ? t('cameraDeniedBody') : t('cameraPermissionBody')}
          </AppText>
          {cameraDenied ? (
            <Button label={t('openSettings')} onPress={() => void Linking.openSettings()} />
          ) : (
            <Button label={t('cameraPermission')} onPress={() => void requestPermission()} />
          )}
          <Button label={t('manualEntry')} variant="secondary" onPress={() => setEntryOpen(true)} />
        </View>
      ) : (
        <>
          <AppText variant="label" color="#C8E8A5" style={styles.kicker}>
            {t('scannerKicker')}
          </AppText>
          <AppText variant="title" color="#F7F8F2" style={styles.title}>
            {t('scannerTitle')}
          </AppText>

          <View style={styles.frame}>
            <Corner style={styles.topLeft} />
            <Corner style={styles.topRight} />
            <Corner style={styles.bottomLeft} />
            <Corner style={styles.bottomRight} />
            {reduced ? null : <Animated.View style={[styles.line, lineStyle]} />}
          </View>

          <AppText variant="caption" color="#C5D1C8" style={styles.instructions}>
            {t('instructions')}
          </AppText>
          {params.intent === 'label' ? <Notice>{t('labelIntent')}</Notice> : null}

          <View style={styles.controls}>
            <Control icon="keypad-outline" label={t('manualEntry')} onPress={() => setEntryOpen(true)} />
            <Control icon="image-outline" label={t('photo')} onPress={() => setPhotoOpen(true)} />
          </View>
        </>
      )}

      <Sheet visible={entryOpen} title={t('manualEntry')} onClose={() => setEntryOpen(false)}>
        <AppText tone="secondary">{t('barcodeHelp')}</AppText>
        <TextInput
          value={barcode}
          onChangeText={(value) => {
            setBarcode(value);
            setError(null);
          }}
          keyboardType="number-pad"
          autoCorrect={false}
          accessibilityLabel={t('barcodeLabel')}
          placeholder={t('barcodeLabel')}
          placeholderTextColor="#748078"
          style={styles.input}
        />
        {error ? (
          <AppText variant="caption" color="#6E4B32">
            {error}
          </AppText>
        ) : null}
        <Button label={t('continue')} onPress={submit} />
      </Sheet>

      <Sheet visible={photoOpen} title={t('photoTitle')} onClose={() => setPhotoOpen(false)}>
        <AppText tone="secondary">{t('photoBody')}</AppText>
        <Button label={t('photoPick')} onPress={() => void pickBarcodeImage()} />
        <Button label={t('close')} variant="secondary" onPress={() => setPhotoOpen(false)} />
      </Sheet>
    </View>
  );
}

function Control({ icon, label, onPress }: { icon: ComponentProps<typeof Icon>['name']; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.control}>
      <Icon name={icon} color="#F7F8F2" />
      <AppText variant="caption" color="#F7F8F2" style={styles.controlLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Corner({ style }: { style: object }) {
  return <View style={[styles.corner, style]} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0E1A14', paddingHorizontal: 20, gap: 12 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topActions: { flexDirection: 'row', gap: 8 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(20,40,30,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionCard: {
    marginTop: 24,
    borderRadius: 24,
    backgroundColor: '#14281E',
    padding: 20,
    gap: 12,
  },
  kicker: { marginTop: 8 },
  title: {},
  frame: {
    height: 230,
    borderRadius: 28,
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  line: {
    position: 'absolute',
    left: 28,
    right: 28,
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
  topLeft: { top: 16, left: 16, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 8 },
  topRight: { top: 16, right: 16, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 8 },
  bottomLeft: { bottom: 16, left: 16, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 8 },
  bottomRight: { bottom: 16, right: 16, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 8 },
  instructions: { textAlign: 'center' },
  controls: { flexDirection: 'row', gap: 10 },
  control: {
    flex: 1,
    minHeight: 72,
    borderRadius: 18,
    backgroundColor: '#1A2B22',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  controlLabel: { textAlign: 'center' },
  input: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E7DD',
    backgroundColor: '#F7F8F2',
    color: '#182820',
    paddingHorizontal: 14,
    fontSize: 18,
    letterSpacing: 1,
  },
});
