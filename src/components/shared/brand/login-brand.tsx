import { LogWordmark } from '@/components/shared/brand/log-wordmark';

/** The brand on the sign-in screens: the « log. » wordmark. */
export function LoginBrand({ inverse = false }: { inverse?: boolean }) {
  return <LogWordmark size={28} inverse={inverse} />;
}
