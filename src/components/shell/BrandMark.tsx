/**
 * FaithMap's mark: a map pin holding a house, the thing the product is about (house mission
 * groups placed across Kalasin). Drawn in the brand teal; decorative, so it is hidden from
 * assistive tech and the wordmark beside it carries the name.
 */
export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true" focusable="false">
      <path
        d="M18 2.5c-6.9 0-12.5 5.4-12.5 12.2 0 8.6 10.4 17.6 11.6 18.6a1.4 1.4 0 0 0 1.8 0c1.2-1 11.6-10 11.6-18.6C30.5 7.9 24.9 2.5 18 2.5Z"
        fill="#0f5b63"
      />
      <path d="M11.5 15.6 18 10l6.5 5.6V22a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-6.4Z" fill="#faf9f6" />
      <path d="M16.2 23v-4.4h3.6V23" fill="#0f5b63" />
    </svg>
  );
}
