import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="shell-light">
      <div className="surface-glass p-8 text-center flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-[2px] bg-[#E4DBC0] border border-[#D4C9A8] flex items-center justify-center text-[#263522]">
          <Inbox className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <h3 className="text-base font-semibold text-[#263522]">{title}</h3>
        <p className="text-sm text-[#4A5E44] max-w-md">{description}</p>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="mt-1 px-3.5 py-2 text-xs font-semibold uppercase tracking-wide rounded-[2px] bg-[#1F6E5A] text-[#F6EED3] hover:bg-[#175445] transition-colors duration-150 cursor-pointer"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
