import React from 'react';

interface UiButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  active?: boolean;
  onHoverSound?: () => void;
}

export const UiButton: React.FC<UiButtonProps> = ({
  variant = 'secondary',
  active = false,
  onHoverSound,
  className = '',
  children,
  onMouseEnter,
  ...rest
}) => {
  const base =
    'inline-flex items-center justify-between gap-3 px-4 py-2.5 text-sm font-medium tracking-wide whitespace-nowrap transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed rounded-sm';

  const variants: Record<NonNullable<UiButtonProps['variant']>, string> = {
    primary:
      'bg-[#00E5FF] text-[#080B10] font-bold hover:bg-[#4EEFFF] shadow-[0_0_24px_rgba(0,229,255,0.28)]',
    secondary: active
      ? 'bg-[#172232] text-[#F4F6FA] border border-[#00E5FF]/65'
      : 'bg-[#0D131D]/92 text-[#C8D1DE] border border-white/12 hover:bg-[#151D2B] hover:text-[#F4F6FA] hover:border-white/25',
    ghost: active
      ? 'bg-white/10 text-[#00E5FF] border border-[#00E5FF]/40'
      : 'bg-transparent text-[#C8D1DE] border border-transparent hover:bg-white/8 hover:text-[#F4F6FA]',
  };

  return (
    <button
      type="button"
      onMouseEnter={(e) => {
        onHoverSound?.();
        onMouseEnter?.(e);
      }}
      className={`${base} ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
