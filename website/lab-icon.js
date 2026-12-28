const labs = new Map([
  ['anthropic', 'Anthropic'],
  ['openai', 'OpenAI'],
  ['google', 'Google'],
]);

// Keep initials out of model text used by search, copy and comparison.
export function labIcon(vendor, name) {
  const lab = vendor?.trim() || 'Unknown lab';
  const key = lab.toLowerCase();
  const icon = document.createElement('span');
  icon.className = 'lab-icon';
  icon.setAttribute('role', 'img');
  icon.setAttribute('aria-label', labs.get(key) ?? (key === 'other' ? 'Other labs' : lab));
  if (labs.has(key)) icon.dataset.lab = key;
  else icon.dataset.initial = Array.from(name?.trim() || '?')[0].toUpperCase();
  return icon.outerHTML;
}

// Some evidence tables publish only canonical IDs, without vendor metadata.
export function modelLab(id) {
  if (/^claude-/i.test(id)) return 'anthropic';
  if (/^(gpt-|o[134](?:-|$)|codex-)/i.test(id)) return 'openai';
  if (/^gemini-/i.test(id)) return 'google';
}
