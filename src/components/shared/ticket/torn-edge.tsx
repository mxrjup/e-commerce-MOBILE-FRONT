import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** The zigzag of a receipt torn off the till roll, drawn in the receipt's own colour above or below it. */
export function TornEdge({ color, side = 'top' }: { color: string; side?: 'top' | 'bottom' }) {
  const [width, setWidth] = useState(0);
  const tooth = 10;
  const depth = 6;
  let d = '';
  if (width > 0) {
    const teeth = Math.ceil(width / tooth);
    d = side === 'top' ? `M0 ${depth}` : 'M0 0';
    for (let i = 0; i < teeth; i += 1) {
      const x = i * tooth;
      d += side === 'top' ? ` L${x + tooth / 2} 0 L${x + tooth} ${depth}` : ` L${x + tooth / 2} ${depth} L${x + tooth} 0`;
    }
    d += ' Z';
  }
  return <View style={{ height: depth, alignSelf: 'stretch' }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none">
    {width > 0 && <Svg width={width} height={depth}><Path d={d} fill={color} /></Svg>}
  </View>;
}
