import React from 'react';
import { X, Zap } from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';
import { ExpenseTemplate } from '../types/models';
import { formatRupees } from '../utils/formatters';

interface QuickTemplatesBarProps {
  templates: ExpenseTemplate[];
  onUseTemplate: (template: ExpenseTemplate) => void;
  onDeleteTemplate?: (templateId: string) => void;
  compact?: boolean;
}

export const QuickTemplatesBar: React.FC<QuickTemplatesBarProps> = ({
  templates,
  onUseTemplate,
  onDeleteTemplate,
  compact = false,
}) => {
  if (templates.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5 px-0.5">
        <Zap size={13} className="text-saffron" strokeWidth={2.3} />
        <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
          Quick Templates
        </span>
      </div>
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
        {templates.map((tpl) => (
          <div
            key={tpl.id}
            className={`glass-panel-subtle group inline-flex shrink-0 items-center gap-1 rounded-xl border border-divider/70 transition-colors hover:border-saffron/45 ${
              compact ? 'h-8 pl-2.5 pr-1' : 'h-9 pl-3 pr-1.5'
            }`}
          >
            <button
              type="button"
              onClick={() => onUseTemplate(tpl)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-left"
            >
              <CategoryIcon
                iconKey={tpl.categoryEmoji}
                name={tpl.categoryName}
                size={13}
              />
              <span className="max-w-[110px] truncate text-xs font-bold text-text-primary">
                {tpl.label}
              </span>
              <span className="privacy-amt text-[11px] font-semibold tabular-nums text-saffron-dark dark:text-saffron-light">
                {formatRupees(tpl.amount)}
              </span>
            </button>
            {onDeleteTemplate && (
              <button
                type="button"
                onClick={() => onDeleteTemplate(tpl.id)}
                aria-label={`Remove ${tpl.label} template`}
                className="flex h-6 w-6 items-center justify-center rounded-lg text-text-secondary/60 transition-colors hover:bg-danger-bg hover:text-danger"
              >
                <X size={11} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
