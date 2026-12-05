interface LoopWordmarkProps {
  tone?: 'light' | 'dark';
  size?: 'sm' | 'lg';
}

/**
 * Editorial serif wordmark inspired by Loopstock Lean Canvas Slide 1,
 * replacing the second "o" with the golden closed-loop circular arrows.
 */
export function LoopWordmark({ tone = 'dark', size = 'sm' }: LoopWordmarkProps) {
  const textClass = tone === 'light' ? 'text-[#F6EED3]' : 'text-[#263522]';
  const sizeClass =
    size === 'lg'
      ? 'text-4xl sm:text-6xl tracking-[-0.02em]'
      : 'text-xl sm:text-2xl tracking-[-0.015em]';
  const iconSize = size === 'lg' ? 'w-8 h-8 sm:w-11 sm:h-11' : 'w-5 h-5';

  return (
    <span
      className={`inline-flex items-baseline font-semibold select-none ${sizeClass} ${textClass}`}
      style={{ fontFamily: 'var(--font-display)' }}
    >
      <span>Loopst</span>
      <svg
        viewBox="0 0 32 32"
        aria-hidden="true"
        className={`inline-block self-center mx-[1px] text-[#E5AE32] ${iconSize}`}
        fill="currentColor"
      >
        <path d="M16 6.5a9.5 9.5 0 0 1 8.95 6.3H21.2l4.75 4.75L30.7 12.8h-3.28A12 12 0 0 0 5.38 11.2l2.68 1.55A9.2 9.2 0 0 1 16 6.5Zm0 19a9.5 9.5 0 0 1-8.95-6.3H10.8l-4.75-4.75L1.3 19.2h3.28a12 12 0 0 0 22.04 1.6l-2.68-1.55A9.2 9.2 0 0 1 16 25.5Z" />
      </svg>
      <span>ck</span>
    </span>
  );
}
