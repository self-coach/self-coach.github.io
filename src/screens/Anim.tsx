import deadHang from '../assets/exercises/dead-hang.svg?raw';
import pushupHold from '../assets/exercises/pushup-hold.svg?raw';
import wallPress from '../assets/exercises/wall-press.svg?raw';
import eccentric from '../assets/exercises/eccentric.svg?raw';
import pogoHop from '../assets/exercises/pogo-hop.svg?raw';
import rest from '../assets/exercises/rest.svg?raw';
import iconsData from '../data/icons.json';

const ANIMS: Record<string, string> = {
  'dead-hang': deadHang,
  'pushup-hold': pushupHold,
  'wall-press': wallPress,
  'eccentric': eccentric,
  'pogo-hop': pogoHop,
  'rest': rest,
};

export const ICONS = (iconsData as { icons: Record<string, string> }).icons;

const SAFE_IMAGE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/;

/** Renders an exercise visual: premium glyph, 'icon:<lucide-name>', or a data-URI image. */
export default function Anim(props: { name?: string; image?: string }) {
  if (props.image && SAFE_IMAGE.test(props.image)) {
    return <div class="anim anim-img"><img src={props.image} alt="" loading="lazy" /></div>;
  }
  const name = props.name ?? '';
  if (name.startsWith('icon:')) {
    const inner = ICONS[name.slice(5)];
    if (inner) {
      return (
        <div class="anim anim-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
            stroke-linecap="round" stroke-linejoin="round" innerHTML={inner} />
        </div>
      );
    }
  }
  return <div class="anim" innerHTML={ANIMS[name] ?? ANIMS['rest']} />;
}
