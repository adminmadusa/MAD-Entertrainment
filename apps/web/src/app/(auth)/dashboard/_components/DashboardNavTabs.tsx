import { Ticket, User } from '@mad/ui/icons';

import { DashboardTabList } from './DashboardTabList';

export type TabType = 'tickets' | 'account';

interface DashboardNavTabsProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
}

export function DashboardNavTabs({ activeTab, onTabChange }: DashboardNavTabsProps) {
  return (
    <DashboardTabList<TabType>
      label="Dashboard navigation"
      active={activeTab}
      onChange={onTabChange}
      tabs={[
        { key: 'tickets', label: 'My Tickets', icon: <Ticket size={16} aria-hidden /> },
        { key: 'account', label: 'Profile', icon: <User size={16} aria-hidden /> },
      ]}
      className="grid grid-cols-2 gap-1 rounded-2xl border border-border-subtle bg-surface-secondary p-1 sm:inline-grid"
    />
  );
}
