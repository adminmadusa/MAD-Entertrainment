import { DashboardTabList } from './DashboardTabList';

export type TicketSubTabKey = 'upcoming' | 'live' | 'past' | 'cancelled' | 'refunded';

interface DashboardTicketsSubTabsProps {
  activeTab: TicketSubTabKey;
  onTabChange: (tab: TicketSubTabKey) => void;
  counts: Record<TicketSubTabKey, number>;
}

export function DashboardTicketsSubTabs({ activeTab, onTabChange, counts }: DashboardTicketsSubTabsProps) {
  return (
    <DashboardTabList<TicketSubTabKey>
      label="Ticket categories"
      active={activeTab}
      onChange={onTabChange}
      tabs={[
        { key: 'live', label: 'Live', count: counts.live },
        { key: 'upcoming', label: 'Upcoming', count: counts.upcoming },
        { key: 'past', label: 'Past', count: counts.past },
        { key: 'cancelled', label: 'Cancelled', count: counts.cancelled },
        { key: 'refunded', label: 'Refunded', count: counts.refunded },
      ]}
      className="flex flex-wrap gap-1 border-b border-border-subtle pb-3"
    />
  );
}
