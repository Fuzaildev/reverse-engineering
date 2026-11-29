type ReverseMarkProps = {
  className?: string
}

/** Monogram for Reverse: a precise R, with one olive square in the counter. */
export function ReverseMark({ className }: ReverseMarkProps) {
  return (
    <svg
      className={className ? `reverse-mark ${className}` : 'reverse-mark'}
      viewBox="0 0 36 36"
      aria-hidden
    >
      <path
        d="M9.5 5.5V30.5M9.5 7.2h8.2c7.6 0 9.2 4.1 9.2 7.4 0 5-4 7.2-9.6 7.2H9.5M17.5 21.8 28.2 30.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <rect x="16.05" y="12.15" width="3.15" height="3.15" fill="#C8D77A" />
    </svg>
  )
}
