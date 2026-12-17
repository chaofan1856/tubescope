export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="9" fill="#2438E8" />
      <rect x="7" y="15" width="4" height="8" rx="2" fill="#fff" />
      <rect x="13" y="8" width="4" height="15" rx="2" fill="#fff" />
      <rect x="19" y="11" width="4" height="12" rx="2" fill="#FF5A36" />
    </svg>
  );
}
