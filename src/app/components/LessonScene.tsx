import { useEffect, useRef, useState } from 'preact/hooks';
import { Simulator } from '../../sim/ui/Simulator';
import type { SceneConfig, SimulatorEvent } from '../../sim';
import { useStore } from '../context';
import { simSettings } from '../theme';

/**
 * Renders <Simulator scene settings onEvent> once the scene scrolls near the viewport, inside a
 * box that holds its height. Guided steps belong to the sim scene runner; this only persists
 * progress from step-completed / scene-completed events (architecture.md §3.3).
 */
export function LessonScene(props: { lessonId: string; scene: SceneConfig }) {
  const store = useStore();
  const { lessonId, scene } = props;
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (visible || !el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  const done = store.lesson(lessonId)?.scenes[scene.id]?.completed === true;
  const onEvent = (e: SimulatorEvent) => {
    if (e.type === 'step-completed') {
      const idx = scene.steps?.findIndex((s) => s.id === e.stepId) ?? -1;
      store.markSceneStep(lessonId, scene.id, idx + 1);
    } else store.markSceneComplete(lessonId, scene.id);
  };
  return (
    <section class="scene card" aria-label={scene.title ?? 'Practice table'}>
      <header class="scene-head">
        <h2>{scene.title ?? 'Try it'}</h2>
        {done && <span class="badge tier-good">Done</span>}
      </header>
      <div ref={ref} class="scene-body" data-live={visible ? 'true' : 'false'}>
        {visible && (
          <Simulator scene={scene} settings={simSettings(store.settings)} onEvent={onEvent} />
        )}
      </div>
    </section>
  );
}
