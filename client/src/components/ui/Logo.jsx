import { Leaf } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn';

export function Logo({ to = '/', size = 'md', showTag = false, className }) {
  const iconSizes = {
    sm: 'h-7 w-7 rounded-lg',
    md: 'h-8 w-8 rounded-xl',
    lg: 'h-10 w-10 rounded-xl',
  };
  const svgSizes = {
    sm: 'h-4 w-4',
    md: 'h-4.5 w-4.5',
    lg: 'h-5 w-5',
  };
  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-xl',
  };

  return (
    <Link to={to} className={cn('inline-flex items-center gap-2.5 group', className)}>
      <span
        className={cn(
          'flex items-center justify-center bg-brand-600 text-white shadow-sm transition-colors group-hover:bg-brand-700',
          iconSizes[size]
        )}
      >
        <Leaf className={svgSizes[size]} strokeWidth={2.2} />
      </span>
      <span className="flex flex-col leading-none">
        <span className={cn('font-semibold tracking-tight text-slate-900', textSizes[size])}>
          Food<span className="text-brand-600">Bridge</span>
        </span>
        {showTag && (
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-500">
            Surplus Network
          </span>
        )}
      </span>
    </Link>
  );
}
