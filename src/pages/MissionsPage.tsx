import { DailyMissionsHub } from '../components/missions/DailyMissionsHub';
import type { PageRoute } from '../types';

interface MissionsPageProps {
  onNavigate: (route: PageRoute) => void;
}

export function MissionsPage({ onNavigate }: MissionsPageProps) {
  return <DailyMissionsHub onNavigate={onNavigate} />;
}
