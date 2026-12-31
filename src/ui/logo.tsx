/** The mark: a shelf tag cut like a flag, hanging from the shelf rail. */
export const Mark = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path d="M2 3h28v5H2z" fill="#14324a" /><path d="M5 10h22l-5 9 5 10H5z" fill="#ffd23f" /><path d="M9.2 18.6l2.6-2.4 2.6 2.9 5-6 2.8 2.3-7.6 9.1z" fill="#14324a" />
  </svg>
);
export const Logo = () => <span className="logo"><Mark /><span>SnapFlag</span></span>;
