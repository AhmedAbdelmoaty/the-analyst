import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { IframeGameShell } from '@/components/game/IframeGameShell';

export default function ProblemDecompositionRoute() {
  const { user } = useAuth();
  const showResult = new URLSearchParams(useLocation().search).get('showResult') === '1';
  if (!user) return null;
  return <IframeGameShell userId={user.id} gameId="problem-decomposition" title="مين طفّى المدينة؟ — تفكيك المشكلات" src={`/problem-decomposition/index.html${showResult ? '?showResult=1' : ''}`} background="#0F1530" cover="/__l5e/assets-v1/42aec66c-627b-4e5a-bfb8-b38b026e277c/moonlit_city_power_outage.webp" />;
}