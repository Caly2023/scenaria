import { Wordmark } from './Wordmark';

/**
 * The boot screen: the logo, a thin gold ring turning around it, the wordmark.
 * Used while the app bundle loads and while the session is restored, so boot
 * shows one image instead of two splash screens in a row.
 */
export function BrandLoader() {
  return (
    <div role="status" className="fixed inset-0 flex flex-col items-center justify-center gap-10 bg-background">
      <div className="relative flex h-[132px] w-[132px] items-center justify-center">
        <span
          aria-hidden
          className="absolute inset-0 animate-spin rounded-full border border-transparent border-t-gold/80 [animation-duration:1.6s] motion-reduce:animate-none"
        />
        <img src="/logo.png" alt="" className="h-20 w-20 rounded-[24px] object-cover" />
      </div>
      <Wordmark className="text-body" />
    </div>
  );
}
