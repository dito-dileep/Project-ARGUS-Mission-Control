/**
 * WindowRenderer — renders chrome for every floating window.
 *
 * The renderer is generic: it draws title bar + controls + a drag/resize
 * surface around whatever `children` the owner supplied. It never
 * knows about modules; it only knows about window records.
 *
 * Dragging and resizing are implemented with pointer events and
 * respect the bounds constraints declared on the record.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { useWindows } from './useWindows';
import type { WindowId, WindowRecord } from './types';
import styles from './WindowRenderer.module.css';

export interface WindowRendererProps {
  /**
   * Render-prop or ReactNode supplied by the owner. The renderer
   * passes a `record` per window so the owner can decide what to draw.
   */
  readonly children?: React.ReactNode | ((record: WindowRecord) => React.ReactNode);
  /** Optional: only render windows owned by this plugin. */
  readonly owner?: WindowRecord['owner'];
}

interface DragState {
  readonly windowId: WindowId;
  readonly startX: number;
  readonly startY: number;
  readonly originX: number;
  readonly originY: number;
}

interface ResizeState {
  readonly windowId: WindowId;
  readonly startX: number;
  readonly startY: number;
  readonly originWidth: number;
  readonly originHeight: number;
  readonly originX: number;
  readonly originY: number;
}

export function WindowRenderer({
  children,
  owner,
}: WindowRendererProps): React.JSX.Element {
  const service = useWindows();
  const stack = useStackFromService(service, owner);

  if (!service) return <div className={styles.layer} aria-hidden="true" />;

  return (
    <div className={styles.layer} aria-label="Windows">
      {stack.map((record) => (
        <WindowFrame
          key={record.id}
          record={record}
          service={service}
          renderContent={children}
        />
      ))}
    </div>
  );
}

interface WindowFrameProps {
  readonly record: WindowRecord;
  readonly service: NonNullable<ReturnType<typeof useWindows>>;
  readonly renderContent?: WindowRendererProps['children'];
}

function WindowFrame({
  record,
  service,
  renderContent,
}: WindowFrameProps): React.JSX.Element | null {
  const dragState = useRef<DragState | null>(null);
  const resizeState = useRef<ResizeState | null>(null);
  const [isDragging, setDragging] = useState(false);
  const [isResizing, setResizing] = useState(false);

  const beginDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement;
      if (target.dataset.control === 'true') return;
      event.preventDefault();
      dragState.current = {
        windowId: record.id,
        startX: event.clientX,
        startY: event.clientY,
        originX: record.bounds.x,
        originY: record.bounds.y,
      };
      setDragging(true);
      void service.focus(record.id);
    },
    [record, service],
  );

  const beginResize = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, edge: 'e' | 's' | 'se') => {
      event.stopPropagation();
      event.preventDefault();
      resizeState.current = {
        windowId: record.id,
        startX: event.clientX,
        startY: event.clientY,
        originWidth: record.bounds.width,
        originHeight: record.bounds.height,
        originX: record.bounds.x,
        originY: record.bounds.y,
      };
      setResizing(true);
      void service.focus(record.id);
      void edge;
    },
    [record, service],
  );

  useEffect(() => {
    if (!isDragging && !isResizing) return undefined;

    const onMove = (event: PointerEvent): void => {
      if (dragState.current && dragState.current.windowId === record.id) {
        const dx = event.clientX - dragState.current.startX;
        const dy = event.clientY - dragState.current.startY;
        service.setBounds(record.id, {
          x: dragState.current.originX + dx,
          y: dragState.current.originY + dy,
        });
      }
      if (resizeState.current && resizeState.current.windowId === record.id) {
        const dx = event.clientX - resizeState.current.startX;
        const dy = event.clientY - resizeState.current.startY;
        service.setBounds(record.id, {
          width: resizeState.current.originWidth + dx,
          height: resizeState.current.originHeight + dy,
        });
      }
    };

    const onUp = (): void => {
      dragState.current = null;
      resizeState.current = null;
      setDragging(false);
      setResizing(false);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [isDragging, isResizing, record, service]);

  if (record.state === 'closed' || record.state === 'minimized') return null;
  if (!record.visible) return null;

  const style: CSSProperties = {
    left: `${record.bounds.x}px`,
    top: `${record.bounds.y}px`,
    width: `${record.bounds.width}px`,
    height: `${record.bounds.height}px`,
    zIndex: record.zIndex,
  };

  return (
    <section
      className={styles.window}
      data-focused={record.focused}
      data-state={record.state}
      data-window-id={record.id}
      style={style}
      onPointerDown={() => service.focus(record.id)}
    >
      <header
        className={styles.titlebar}
        data-dragging={isDragging}
        onPointerDown={beginDrag}
      >
        {record.icon && <span className={styles.icon}>{record.icon}</span>}
        <span className={styles.title}>{record.title}</span>
        <div className={styles.controls}>
          {record.minimizable !== false && (
            <button
              type="button"
              className={styles.control}
              data-control="true"
              aria-label="Minimize"
              onClick={() => service.minimize(record.id)}
            >
              ▾
            </button>
          )}
          {record.maximizable !== false && (
            <button
              type="button"
              className={styles.control}
              data-control="true"
              aria-label={record.state === 'maximized' ? 'Restore' : 'Maximize'}
              onClick={() =>
                record.state === 'maximized'
                  ? service.restore(record.id)
                  : service.maximize(record.id)
              }
            >
              {record.state === 'maximized' ? '◱' : '◰'}
            </button>
          )}
          {record.closeable !== false && (
            <button
              type="button"
              className={styles.control}
              data-action="close"
              data-control="true"
              aria-label="Close"
              onClick={() => service.close(record.id)}
            >
              ×
            </button>
          )}
        </div>
      </header>
      <div className={styles.body}>
        {typeof renderContent === 'function' ? renderContent(record) : renderContent}
      </div>
      {record.resizable !== false && (
        <>
          <div className={styles.resize} data-edge="e" onPointerDown={(e) => beginResize(e, 'e')} />
          <div className={styles.resize} data-edge="s" onPointerDown={(e) => beginResize(e, 's')} />
          <div className={styles.resize} data-edge="se" onPointerDown={(e) => beginResize(e, 'se')} />
        </>
      )}
    </section>
  );
}

function useStackFromService(
  service: ReturnType<typeof useWindows>,
  owner: WindowRecord['owner'] | undefined,
): ReadonlyArray<WindowRecord> {
  if (!service) return EMPTY;
  const stack = service.list();
  if (!owner) return stack;
  return stack.filter((record) => record.owner === owner);
}

const EMPTY: ReadonlyArray<WindowRecord> = Object.freeze([]);