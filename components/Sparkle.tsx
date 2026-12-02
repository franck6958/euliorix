/** L'étincelle : le X du logotype, une seule par composition, toujours en orange. */
export function Sparkle({ className = "h-6 w-6", animate = true }: { className?: string; animate?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`${className} ${animate ? "sparkle" : ""} inline-block text-spark`}>
      <path
        fill="currentColor"
        d="M12 0c.6 5.6 2.6 9.9 12 12-9.4 2.1-11.4 6.4-12 12-.6-5.6-2.6-9.9-12-12C9.4 9.9 11.4 5.6 12 0Z"
      />
    </svg>
  );
}
