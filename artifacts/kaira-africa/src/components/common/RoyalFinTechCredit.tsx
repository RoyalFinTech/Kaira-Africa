const ROYAL_FINTECH_URL = 'https://royalfintechwebsite.onrender.com/';

interface RoyalFinTechCreditProps {
  className?: string;
  tone?: 'light' | 'dark';
}

/**
 * Shared attribution for the company that built and maintains Kaira Africa.
 * Keep the company name as a real, keyboard-accessible link on every surface.
 */
export function RoyalFinTechCredit({
  className = '',
  tone = 'light',
}: RoyalFinTechCreditProps) {
  const toneClass = tone === 'dark'
    ? 'text-white/65'
    : 'text-muted-foreground';
  const linkToneClass = tone === 'dark' ? 'text-[#E8C66D]' : 'text-primary';

  return (
    <div
      role="contentinfo"
      data-testid="royal-fintech-credit"
      className={`w-full px-3 py-3 text-center text-[11px] leading-5 ${toneClass} ${className}`}
    >
      <span>© {new Date().getFullYear()} Kaira Africa. Built by </span>
      <a
        href={ROYAL_FINTECH_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Royal FinTech Company website, opens in a new tab"
        data-testid="royal-fintech-link"
        className={`font-semibold ${linkToneClass} underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`}
      >
        Royal FinTech Company
      </a>
      <span>.</span>
    </div>
  );
}
