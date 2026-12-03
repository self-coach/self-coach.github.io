import deadHang from '../assets/exercises/dead-hang.svg?raw';
import pushupHold from '../assets/exercises/pushup-hold.svg?raw';
import wallPress from '../assets/exercises/wall-press.svg?raw';
import eccentric from '../assets/exercises/eccentric.svg?raw';
import pogoHop from '../assets/exercises/pogo-hop.svg?raw';
import rest from '../assets/exercises/rest.svg?raw';

const ANIMS: Record<string, string> = {
  'dead-hang': deadHang,
  'pushup-hold': pushupHold,
  'wall-press': wallPress,
  'eccentric': eccentric,
  'pogo-hop': pogoHop,
  'rest': rest,
};

export default function Anim(props: { name?: string }) {
  return <div class="anim" innerHTML={ANIMS[props.name ?? ''] ?? ''} />;
}
