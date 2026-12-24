import { StyleSheet, View } from 'react-native';

import type { MoonPhaseId } from '@/utils/moonPhase';

interface MoonPhaseIconProps {
  phaseId: MoonPhaseId;
  size?: number;
}

/** Icon pha trăng vẽ bằng View — không phụ thuộc ảnh ngoài. */
export function MoonPhaseIcon({ phaseId, size = 36 }: MoonPhaseIconProps) {
  const lit = '#F4E7B8';
  const shade = '#1B3A55';
  const waxing = phaseId === 'waxing-crescent' || phaseId === 'first-quarter' || phaseId === 'waxing-gibbous';
  const crescent = phaseId === 'waxing-crescent' || phaseId === 'waning-crescent';
  const quarter = phaseId === 'first-quarter' || phaseId === 'last-quarter';
  const gibbous = phaseId === 'waxing-gibbous' || phaseId === 'waning-gibbous';
  const full = phaseId === 'full';
  const empty = phaseId === 'new';

  return (
    <View style={[styles.disk, { width: size, height: size, borderRadius: size / 2, backgroundColor: empty ? shade : lit }]}>
      {!full && !empty ? (
        <View
          style={[
            styles.cover,
            {
              width: crescent ? size * 0.72 : quarter ? size * 0.5 : gibbous ? size * 0.28 : size * 0.5,
              backgroundColor: shade,
              left: waxing ? 0 : undefined,
              right: waxing ? undefined : 0,
              borderTopLeftRadius: waxing ? size / 2 : 0,
              borderBottomLeftRadius: waxing ? size / 2 : 0,
              borderTopRightRadius: waxing ? 0 : size / 2,
              borderBottomRightRadius: waxing ? 0 : size / 2,
            },
          ]}
        />
      ) : null}
      {full ? <View style={[styles.crater, { top: size * 0.28, left: size * 0.3 }]} /> : null}
      {full ? <View style={[styles.crater, { top: size * 0.52, left: size * 0.55, width: 5, height: 5 }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  disk: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  cover: {
    position: 'absolute',
    top: 0,
    bottom: 0,
  },
  crater: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(180, 150, 70, 0.35)',
  },
});
