import { createRoot } from 'react-dom/client';
import World from '../../components/world/World';
import type { OnlineConfig } from '../../components/world/social';
import '../../components/world/world.css';

declare const WORLD_CONFIG: OnlineConfig;
createRoot(document.getElementById('game')!).render(<World online={WORLD_CONFIG} />);
