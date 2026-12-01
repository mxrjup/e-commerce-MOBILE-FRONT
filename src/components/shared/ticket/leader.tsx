import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { useTheme } from '@/hooks/use-theme';

/** The till's dotted leader between a label and its amount. Purely decorative. */
export function Leader() {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  return <View style={{ flex: 1, minWidth: 12, height: 6, marginHorizontal: 6, alignSelf: 'flex-end', marginBottom: 5 }}
    onLayout={(event) => setWidth(event.nativeEvent.layout.width)} accessible={false} importantForAccessibility="no-hide-descendants">
    {width > 0 && <Svg width={width} height={6}>
      <Line x1={1} y1={4} x2={width} y2={4} stroke={theme.borderStrong} strokeWidth={1.5} strokeDasharray="1.5 3.5" strokeLinecap="round" />
    </Svg>}
  </View>;
}
