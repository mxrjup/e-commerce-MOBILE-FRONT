import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { ReactNode } from 'react';

/** The app's one icon set: 24 px grid, 1.75 stroke, round caps. Decorative by default (the control carries the label). */
export type IconName =
  | 'search' | 'bag' | 'grid' | 'home' | 'user' | 'back' | 'share' | 'heart' | 'sort' | 'minus' | 'plus'
  | 'check' | 'lock' | 'star' | 'pin' | 'truck' | 'bell' | 'chat' | 'chevron' | 'chevron-down' | 'box'
  | 'clock' | 'receipt' | 'close' | 'trash' | 'arrow-up-left' | 'filter' | 'logout' | 'mail' | 'refresh' | 'edit';

const paths: Record<IconName, ReactNode> = {
  search: <><Circle cx="11" cy="11" r="6.5" /><Path d="m16 16 4.5 4.5" /></>,
  bag: <><Path d="M5 8h14l-1 12H6z" /><Path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></>,
  grid: <><Rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><Rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><Rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><Rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>,
  home: <><Path d="M4 10.5 12 4l8 6.5V20H4z" /><Path d="M9.5 20v-5.5h5V20" /></>,
  user: <><Circle cx="12" cy="8.5" r="3.8" /><Path d="M4.5 20c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4" /></>,
  back: <Path d="M15 5l-7 7 7 7" />,
  share: <><Path d="M12 15V4M8 8l4-4 4 4" /><Path d="M6 12v7h12v-7" /></>,
  heart: <Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  sort: <Path d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3" />,
  minus: <Path d="M6 12h12" />,
  plus: <Path d="M12 6v12M6 12h12" />,
  check: <Path d="m5 12.5 4.5 4.5L19 7.5" />,
  lock: <><Rect x="5" y="10.5" width="14" height="10" rx="2" /><Path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>,
  star: <Path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8-4.3-4.1 5.9-.8z" />,
  pin: <><Path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" /><Circle cx="12" cy="10" r="2.3" /></>,
  truck: <><Path d="M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7z" /><Circle cx="7" cy="17.5" r="1.8" /><Circle cx="17.5" cy="17.5" r="1.8" /></>,
  bell: <><Path d="M6.5 16V11a5.5 5.5 0 0 1 11 0v5l1.5 2h-14z" /><Path d="M10 20.5h4" /></>,
  chat: <Path d="M4.5 5.5h15v10h-9l-4 3.5v-3.5h-2z" />,
  chevron: <Path d="m9.5 6 6 6-6 6" />,
  'chevron-down': <Path d="m6 9.5 6 6 6-6" />,
  box: <><Path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5z" /><Path d="M4 7.5 12 11l8-3.5M12 11v9" /></>,
  clock: <><Circle cx="12" cy="12" r="8" /><Path d="M12 7.5V12l3 2" /></>,
  receipt: <><Path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z" /><Path d="M9 8h6M9 12h6M9 16h3" /></>,
  close: <Path d="M6 6l12 12M18 6 6 18" />,
  trash: <><Path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" /></>,
  'arrow-up-left': <Path d="M17 17 7 7M7 15V7h8" />,
  filter: <Path d="M4 6h16M7 12h10M10 18h4" />,
  mail: <><Rect x="3.5" y="5.5" width="17" height="13" rx="2" /><Path d="m4 7 8 6 8-6" /></>,
  refresh: <><Path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><Path d="M19.5 4.5v4.5H15" /></>,
  edit: <><Path d="M5 19h4L19 9l-4-4L5 15z" /><Path d="M13.5 6.5l4 4" /></>,
  logout: <><Path d="M10 5H5v14h5" /><Path d="M14 8l4 4-4 4M18 12H9" /></>,
};

export function Icon({ name, size = 24, color, strokeWidth = 1.75, filled = false }: {
  name: IconName; size?: number; color: string; strokeWidth?: number; filled?: boolean;
}) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color}
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
    {paths[name]}
  </Svg>;
}
