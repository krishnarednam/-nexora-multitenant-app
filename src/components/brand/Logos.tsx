import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { T } from '@/components/ui/Text';
import type { Company } from '@/lib/types';
import { onColor } from '@/theme/color';

/** Nexora app mark: three connected layers — many organizations, one platform. */
export function NexoraMark({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityLabel="Nexora logo">
      <Defs>
        <LinearGradient id="nx-bg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#262D3D" />
          <Stop offset="1" stopColor="#07090D" />
        </LinearGradient>
        <LinearGradient id="nx-gold" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F3DFB2" />
          <Stop offset="1" stopColor="#B8925A" />
        </LinearGradient>
      </Defs>
      <Rect width="120" height="120" rx="30" fill="url(#nx-bg)" />
      <Path d="M60 78 L96 62 L60 46 L24 62 Z" fill="#C9A96E" opacity={0.28} />
      <Path d="M60 68 L96 52 L60 36 L24 52 Z" fill="#C9A96E" opacity={0.5} />
      <Path d="M60 58 L96 42 L60 26 L24 42 Z" fill="url(#nx-gold)" />
      <Path d="M24 72 L60 88 L96 72" fill="none" stroke="url(#nx-gold)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/**
 * A company's logo from its branding URL (served by the API, so new companies need
 * no app update). Falls back to a branded monogram while loading or on error.
 */
export function CompanyLogo({ company, size = 48 }: { company: Pick<Company, 'name' | 'branding'>; size?: number }) {
  const [failed, setFailed] = useState(false);
  const { logoUrl, primary } = company.branding;
  const radius = size * 0.25;
  const monogram = (
    <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: primary, alignItems: 'center', justifyContent: 'center' }}>
      <T variant="heading" color={onColor(primary)} style={{ fontSize: size * 0.42, lineHeight: size * 0.5 }}>
        {company.name.charAt(0)}
      </T>
    </View>
  );
  if (!logoUrl || failed) return monogram;
  return (
    <Image
      source={{ uri: logoUrl }}
      style={{ width: size, height: size, borderRadius: radius, backgroundColor: primary }}
      contentFit="contain"
      transition={180}
      cachePolicy="memory-disk"
      onError={() => setFailed(true)}
      accessibilityLabel={`${company.name} logo`}
    />
  );
}
