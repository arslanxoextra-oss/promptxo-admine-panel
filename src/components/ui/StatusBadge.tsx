import { Lock, ShieldCheck } from 'lucide-react';

export type BadgeVariant =
  | 'this-panel'
  | 'protected'
  | 'active'
  | 'disabled'
  | 'queued'
  | 'sent'
  | 'failed';

interface StatusBadgeProps {
  variant: BadgeVariant;
  label?: string;
}

export function StatusBadge({ variant, label }: StatusBadgeProps) {
  switch (variant) {
    case 'this-panel':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#7C3AED]/35 bg-[#7C3AED]/15 px-2 py-0.5 text-[11px] font-medium text-violet-200 whitespace-nowrap shrink-0">
          <ShieldCheck className="h-3 w-3 text-violet-300" />
          {label || 'This Panel'}
        </span>
      );
    case 'protected':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-200 whitespace-nowrap shrink-0">
          <Lock className="h-3 w-3 text-amber-300" />
          {label || 'Protected (External / Pre-existing)'}
        </span>
      );
    case 'active':
      return (
        <span className="inline-flex items-center rounded-md border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-300 whitespace-nowrap shrink-0">
          {label || 'Active'}
        </span>
      );
    case 'disabled':
      return (
        <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
          {label || 'Disabled'}
        </span>
      );
    case 'sent':
      return (
        <span className="inline-flex items-center rounded-md border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-300 whitespace-nowrap shrink-0">
          {label || 'Sent'}
        </span>
      );
    case 'failed':
      return (
        <span className="inline-flex items-center rounded-md border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 text-[11px] font-medium text-rose-300 whitespace-nowrap shrink-0">
          {label || 'Failed'}
        </span>
      );
    case 'queued':
    default:
      return (
        <span className="inline-flex items-center rounded-md border border-indigo-400/30 bg-indigo-500/12 px-2 py-0.5 text-[11px] font-medium text-indigo-200 whitespace-nowrap shrink-0">
          {label || 'Queued'}
        </span>
      );
  }
}
