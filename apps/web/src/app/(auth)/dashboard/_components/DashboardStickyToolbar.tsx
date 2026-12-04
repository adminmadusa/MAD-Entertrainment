import { MobileActionBar } from '@/components/layout/MobileActionBar';
import { Button } from '@mad/ui';
import { Download } from '@mad/ui/icons';

interface DashboardStickyToolbarProps {
  isDownloading: boolean;
  onDownload: () => void;
}

export function DashboardStickyToolbar({ isDownloading, onDownload }: DashboardStickyToolbarProps) {
  return (
    <MobileActionBar hideAt="md" aboveNavigation>
      <Button fullWidth className="min-h-11" isLoading={isDownloading} onClick={onDownload}>
        <Download size={16} aria-hidden /> Download ticket PDF
      </Button>
    </MobileActionBar>
  );
}
