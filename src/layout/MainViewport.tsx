import type { ReactNode } from 'react';
import styles from './MainViewport.module.css';

export interface MainViewportProps {
  readonly children?: ReactNode;
}

/**
 * Central workspace region. Hosts the active module's viewport
 * (e.g. the 3D globe). Pure container — owns no business logic.
 */
export function MainViewport({
  children,
}: MainViewportProps): React.JSX.Element {
  return (
    <main className={styles.viewport} role="main">
      <div className={styles.canvas}>{children}</div>
    </main>
  );
}