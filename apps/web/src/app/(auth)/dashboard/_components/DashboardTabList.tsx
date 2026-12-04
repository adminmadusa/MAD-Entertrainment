import { useRef, type KeyboardEvent, type ReactNode } from 'react';

import { Button } from '@mad/ui';

interface DashboardTabListProps<Key extends string> {
  label: string;
  tabs: { key: Key; label: string; icon?: ReactNode; count?: number }[];
  active: Key;
  onChange: (key: Key) => void;
  className?: string;
}

export function DashboardTabList<Key extends string>({ label, tabs, active, onChange, className }: DashboardTabListProps<Key>) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1;
    const next = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    buttons.current[next]?.focus();
    onChange(tabs[next].key);
  }

  return (
    <div role="tablist" aria-label={label} className={className}>
      {tabs.map(({ key, label: text, icon, count }, index) => (
        <Button
          key={key}
          ref={(button) => { buttons.current[index] = button; }}
          type="button"
          variant={active === key ? 'secondary' : 'ghost'}
          role="tab"
          id={`subtab-${key}`}
          aria-selected={active === key}
          aria-controls={`subtab-panel-${key}`}
          tabIndex={active === key ? 0 : -1}
          onClick={() => onChange(key)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          className={`min-h-11 rounded-xl px-3 text-sm focus-visible:ring-2 focus-visible:ring-primary ${active === key ? 'border-primary/45 bg-primary/15 text-link hover:bg-primary/20' : ''}`}
        >
          {icon}
          <span>{text}</span>
          {count !== undefined && count > 0 && <span className="tabular-nums text-xs text-text-secondary">{count}</span>}
        </Button>
      ))}
    </div>
  );
}
