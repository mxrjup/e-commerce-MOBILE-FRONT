import { Colors } from '@/constants/theme';

/** The app has one appearance, light (PRODUCT.md): the theme no longer follows the phone setting. */
export function useTheme() {
  return Colors.light;
}
