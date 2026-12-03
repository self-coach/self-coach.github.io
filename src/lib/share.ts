export async function shareOrCopy(title: string, text: string, url: string): Promise<'shared' | 'copied' | 'failed'> {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'failed'; }
  }
  try { await navigator.clipboard.writeText(url); return 'copied'; }
  catch {
    const ta = document.createElement('textarea');
    ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); ta.remove(); return 'copied'; }
    catch { ta.remove(); return 'failed'; }
  }
}

export const routineShareUrl = (id: string) => 'https://self-coach.github.io/r/' + id + '/';
export const appShareUrl = () => 'https://self-coach.github.io/';

export const vib = (pattern: number | number[]) => {
  try { navigator.vibrate?.(pattern); } catch { /* unsupported */ }
};
