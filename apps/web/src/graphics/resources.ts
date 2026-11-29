import type { WebGLRenderer } from 'three';

const released = new WeakSet<HTMLCanvasElement>();
export const wasReleased = (canvas: HTMLCanvasElement) => released.has(canvas);

export function releaseDetachedRenderer(renderer: WebGLRenderer) {
  // Fast Refresh also cleans up effects, while keeping the actual canvas alive.
  // Only a detached renderer belongs to a view that has really been removed.
  queueMicrotask(() => {
    const canvas = renderer.domElement;
    if (canvas.isConnected || released.has(canvas)) return;
    released.add(canvas);
    renderer.dispose();
    renderer.forceContextLoss();
  });
}
