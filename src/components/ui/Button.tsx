import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  icon?: ReactNode;
  loading?: boolean;
}

export function Button({ variant = 'secondary', size = 'md', icon, loading, children, className = '', disabled, ...props }: ButtonProps) {
  const variants = {
    primary: 'bg-[#007DA5] text-white hover:bg-[#006184] border-[#007DA5] shadow-[0_5px_14px_rgba(0,97,132,0.18)]',
    secondary: 'bg-white text-slate-700 hover:bg-[#F4FAFC] hover:border-[#B7CAD4] border-[#D8E2E8] shadow-[0_1px_2px_rgba(15,42,61,0.03)]',
    danger: 'bg-white text-red-700 hover:bg-red-50 border-red-200',
    ghost: 'bg-transparent text-[#676B6E] hover:bg-[#E0E2E2] border-transparent',
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl border font-semibold transition-[color,background-color,border-color,box-shadow,transform] hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 ${
        size === 'sm' ? 'min-h-8 px-2.5 text-xs sm:min-h-8 sm:text-sm' : 'min-h-9 px-3 text-xs sm:min-h-10 sm:px-3.5 sm:text-sm'
      } ${variants[variant]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <LoaderCircle size={16} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}
