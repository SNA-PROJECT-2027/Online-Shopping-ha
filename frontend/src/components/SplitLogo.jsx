export default function SplitLogo({ className = "w-7 h-7" }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="XIV Vogue Logo"
    >
      <polygon points="18,3 18,33 4,18" fill="#D4D4D0" />
      <polygon points="18,3 32,18 18,33" fill="#111111" />
    </svg>
  );
}
