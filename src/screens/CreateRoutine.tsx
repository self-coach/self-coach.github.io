import { createSignal } from 'solid-js';
import { nav } from '../lib/router';

const PROMPT = `Please read and follow this skill: https://raw.githubusercontent.com/self-coach/self-coach.github.io/main/SKILL.md

I want to create a new routine for the Self Coach app (https://self-coach.github.io/).

Guide me step by step, one question at a time, in simple non-technical language. Start by asking me whether I have a video or a blog post about the routine (or my own method), do the extraction work yourself, and show me the routine you understood for confirmation. Then ask whether I want it public (built into the app for everyone, via a reviewed pull request) or private (a file I import into my own app immediately), and follow the matching path in the skill. Be extremely strict about the file format — verify it completely before handing it to me.`;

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
        <button class="back" onClick={() => nav()}>‹ Programs</button>
      </div>
      <h1 class="large-title">Create a routine with AI</h1>
      <p class="dim">Turn any workout video, blog post, or your own method into a routine pack — your AI assistant does the heavy lifting.</p>

      <div class="card">
        <div class="row"><span class="headline">1 · Hand the recipe to your AI</span></div>
        <p class="caption">One tap opens your assistant with everything it needs: how routines work, the format, the validation, the submission.</p>
        <div class="row"><span class="headline">2 · Answer its questions</span></div>
        <p class="caption">It starts by asking if you have a video or a blog post about the routine — it extracts the plan, doses and colors itself, then shows you the result to confirm.</p>
        <div class="row"><span class="headline">3 · It submits the routine</span></div>
        <p class="caption">The AI walks you through a browser-only pull request. We review it, and your routine appears in the app for everyone.</p>
      </div>

      <a class="btn" href={CHATGPT} target="_blank" rel="noopener" style={{ 'text-decoration': 'none', 'text-align': 'center' }}>Open in ChatGPT</a>
      <a class="btn" href={CLAUDE} target="_blank" rel="noopener" style={{ 'text-decoration': 'none', 'text-align': 'center' }}>Open in Claude</a>
      <button class="btn secondary" onClick={copy}>{copied() ? 'Copied ✓ — paste it in any AI' : 'Copy the AI prompt'}</button>

      <p class="caption center" style={{ 'margin-top': '18px' }}>
        Nothing leaves your device until you talk to your AI.
        The recipe lives here:{' '}
        <a href="https://raw.githubusercontent.com/self-coach/self-coach.github.io/main/SKILL.md" target="_blank" rel="noopener" style={{ color: 'var(--accent)' }}>SKILL.md</a>
      </p>
    </div>
  );
}
