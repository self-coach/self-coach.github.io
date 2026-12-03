import { Show, createSignal } from 'solid-js';
import { nav } from '../lib/router';
import { t } from '../lib/i18n';

const SKILL_RAW = 'https://raw.githubusercontent.com/self-coach/self-coach.github.io/main/SKILL.md';

const PROMPT = `Please read and follow this skill: ${SKILL_RAW}

I want to create a new routine for the Self Coach app (https://self-coach.github.io/).

Guide me step by step, one question at a time, in simple non-technical language (use my language). Start by asking me whether I have a video or a blog post about the routine (or my own method), do the extraction work yourself, and show me the routine you understood for confirmation. Then ask whether I want it public (built into the app for everyone, via a reviewed pull request) or private (a file I import into my own app immediately), and follow the matching path in the skill. Be extremely strict about the file format — verify it completely before handing it to me.`;

const CHATGPT = 'https://chatgpt.com/?q=' + encodeURIComponent(PROMPT);
const CLAUDE = 'https://claude.ai/new?q=' + encodeURIComponent(PROMPT);

export default function CreateRoutine() {
  const [copied, setCopied] = createSignal(false);

  function copy() {
    const done = () => { setCopied(true); setTimeout(() => setCopied(false), 2500); };
    const legacy = () => {
      const ta = document.createElement('textarea');
      ta.value = PROMPT;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch { /* no clipboard */ }
      ta.remove();
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(PROMPT).then(done).catch(legacy);
    } else legacy();
  }

  return (
    <div>
      <div class="navbar">
        <button class="back" aria-label={t('common.back')} onClick={() => nav()}>‹ Self Coach</button>
      </div>
      <h1 class="large-title">{t('create.title')}</h1>
      <p class="dim">{t('create.sub')}</p>

      <div class="card">
        <div class="row"><span class="headline">{t('create.s1')}</span></div>
        <p class="caption">{t('create.s1d')}</p>
        <div class="row"><span class="headline">{t('create.s2')}</span></div>
        <p class="caption">{t('create.s2d')}</p>
        <div class="row"><span class="headline">{t('create.s3')}</span></div>
        <p class="caption">{t('create.s3d')}</p>
      </div>

      <a class="btn" href={CHATGPT} target="_blank" rel="noopener" style={{ 'text-decoration': 'none', 'text-align': 'center' }}>ChatGPT</a>
      <a class="btn" href={CLAUDE} target="_blank" rel="noopener" style={{ 'text-decoration': 'none', 'text-align': 'center' }}>Claude</a>
      <button class="btn secondary" onClick={copy}>{copied() ? t('create.copied') : t('create.copy')}</button>

      <p class="caption center" style={{ 'margin-top': '18px' }}>
        {t('create.note')}{' '}
        <a href={SKILL_RAW} target="_blank" rel="noopener" style={{ color: 'var(--accent)' }}>SKILL.md</a>
      </p>
    </div>
  );
}
