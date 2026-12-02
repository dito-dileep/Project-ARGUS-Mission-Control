/**
 * GlobeView — legacy React surface, now delegates to RenderHost.
 *
 * The active mission control viewport uses RenderHost (Cesium-backed).
 * This component remains for backward compatibility with module imports.
 */

import { RenderHost } from '../../components/RenderHost';

export interface GlobeViewProps {
  readonly className?: string;
}

export function GlobeView({ className }: GlobeViewProps): React.JSX.Element {
  return (
    <div
      className={className}
      style={{ position: 'relative', width: '100%', height: '100%', minHeight: '320px' }}
      data-testid="argus-globe-view"
    >
      <RenderHost />
    </div>
  );
}
