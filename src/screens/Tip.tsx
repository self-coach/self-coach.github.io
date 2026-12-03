import { Show, createSignal } from 'solid-js';
import { dismissedTips, dismissTip } from '../lib/store';

/** Contextual one-line hint (TipKit-style). Dismissal persists globally. */
export default function Tip(props: { id: string; children: any }) {
  const [hidden, setHidden] = createSignal(dismissedTips().includes(props.id));
  return (
    <Show when={!hidden()}>
      <div class="tip" role="note">
        <span class="tip-text">{props.children}</span>
        <button class="tip-x" aria-label="Dismiss tip" onClick={() => { dismissTip(props.id); setHidden(true); }}>✕</button>
      </div>
    </Show>
  );
}
