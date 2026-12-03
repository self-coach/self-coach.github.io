import { Show } from 'solid-js';
import { ICONS } from './Anim';
import type { Descriptor } from '../lib/types';

/** The routine's card visual: its icon (descriptor.icon, else first icon:* exercise), else the initial. */
export function routineIconName(d: Descriptor): string | null {
  if (d.icon && ICONS[d.icon]) return d.icon;
  for (const ph of d.phases)
    for (const ex of ph.exercises)
      if (ex.animation?.startsWith('icon:') && ICONS[ex.animation.slice(5)])
        return ex.animation.slice(5);
  return null;
}

export default function RoutineDot(props: { r: Descriptor; onClick?: (e: MouseEvent) => void }) {
  const name = () => routineIconName(props.r);
  return (
    <div class="routine-dot" style={{ background: props.r.theme.accent, color: '#111' }} onClick={props.onClick}>
      <Show when={name()} fallback={<>{props.r.name.charAt(0)}</>}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" innerHTML={ICONS[name()!]} />
      </Show>
    </div>
  );
}
