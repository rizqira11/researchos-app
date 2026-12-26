import { useCallback, useEffect, useRef, useState } from "react";

export function useMapZoom(ready: boolean) {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(100);
  const scale = useRef(100);

  const resize = useCallback((value: number, x?: number, y?: number) => {
    const box = viewport.current;
    const tree = box?.firstElementChild as HTMLElement | null;
    const next = Math.max(50, Math.min(250, Math.round(value)));
    if (!box || !tree || next === scale.current) return;
    const bounds = box.getBoundingClientRect();
    const anchorX = x ?? bounds.left + box.clientWidth / 2;
    const anchorY = y ?? bounds.top + box.clientHeight / 2;
    const before = tree.getBoundingClientRect();
    const ratio = next / scale.current;
    tree.style.zoom = String(next / 100);
    const after = tree.getBoundingClientRect();
    box.scrollBy(after.left + (anchorX - before.left) * ratio - anchorX,
                 after.top + (anchorY - before.top) * ratio - anchorY);
    scale.current = next;
    setZoom(next);
  }, []);

  useEffect(() => {
    const box = viewport.current;
    if (!ready || !box) return;
    let initial = 0;
    let startZoom = 100;
    const pinch = (e: TouchEvent) => {
      if (e.touches.length !== 2 || e.targetTouches.length !== 2 &&
          !Array.from(e.touches).every(t => box.contains(t.target as Node))) {
        initial = 0;
        return;
      }
      if (e.cancelable) e.preventDefault();
      const [a,b] = Array.from(e.touches);
      const distance = Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY);
      if (!initial) {
        initial = distance;
        startZoom = scale.current;
      } else {
        resize(startZoom * distance / initial, (a.clientX+b.clientX)/2, (a.clientY+b.clientY)/2);
      }
    };
    const preventPageZoom = (event: Event) => event.preventDefault();
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      resize(scale.current * Math.exp(-event.deltaY / 180), event.clientX, event.clientY);
    };
    const touches = ["touchstart","touchmove","touchend","touchcancel"] as const;
    const gestures = ["gesturestart","gesturechange","gestureend"];
    for (const name of touches) box.addEventListener(name,pinch,{passive:false});
    for (const name of gestures) box.addEventListener(name,preventPageZoom,{passive:false});
    box.addEventListener("wheel",wheel,{passive:false});
    return () => {
      for (const name of touches) box.removeEventListener(name,pinch);
      for (const name of gestures) box.removeEventListener(name,preventPageZoom);
      box.removeEventListener("wheel",wheel);
    };
  }, [ready, resize]);
  return { viewport, zoom, resize };
}
