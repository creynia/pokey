import { useEffect } from 'preact/hooks';
import { useStore } from '../context';

/** `#/practice` goes to the last Practice sub-tab (default: Charts until cards can be due). */
export function Practice() {
  const tab = useStore().settings.practiceTab ?? 'charts';
  useEffect(() => {
    location.replace(`#/practice/${tab}`);
  }, [tab]);
  return (
    <div class="page">
      <h1>Practice</h1>
    </div>
  );
}
