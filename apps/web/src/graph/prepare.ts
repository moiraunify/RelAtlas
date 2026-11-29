import ThreeForceGraph from 'three-forcegraph';
import type { Scene } from 'three';

// Advance the *same* public engine used by the view. No copied force settings,
// reheating, fixed coordinates, or new alpha cutoff is involved.
export function finishInitialLayout(scene: Scene, stopped: () => boolean, done: () => void) {
  let engine: ThreeForceGraph | undefined;
  scene.traverse(object => { if (object instanceof ThreeForceGraph) engine = object; });
  if (!engine) { done(); return () => {}; }
  let cancelled = false, timer = 0, total = 0;
  const advance = () => {
    if (cancelled) return;
    const start = performance.now();
    let steps = 0;
    while (!stopped() && steps < 16 && performance.now() - start < 6 && total < 128) {
      engine!.tickFrame(); steps++; total++;
    }
    // The existing 100-tick cooldown must stop within 101 calls. A bounded
    // fallback leaves future upstream versions to finish through normal frames.
    if (stopped() || total >= 128) done();
    else timer = window.setTimeout(advance, 0);
  };
  timer = window.setTimeout(advance, 0);
  return () => { cancelled = true; clearTimeout(timer); };
}
