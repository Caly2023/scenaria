import { useProjectData } from '@/contexts/ProjectContext';
import { stageRegistry } from '@/config/stageRegistry';
import { UnifiedStage } from './UnifiedStage';

export function StageRenderer() {
  const { activeStage } = useProjectData();
  const definition = stageRegistry.get(activeStage);
  return definition ? <UnifiedStage key={definition.id} definition={definition} /> : null;
}
