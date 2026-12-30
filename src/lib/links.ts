const SAVED_EXERCISES_KEY = 'damalove_saved_exercises';

export function getExerciseShareUrl(exerciseId: number): string {
  if (typeof window === 'undefined') return `?exercise=${exerciseId}`;
  const url = new URL(window.location.href);
  url.search = `?exercise=${exerciseId}`;
  url.hash = '';
  return url.toString();
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below if clipboard API is blocked in embedded context
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function getSavedExerciseIds(): number[] {
  try {
    const raw = window.localStorage.getItem(SAVED_EXERCISES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(Number).filter((n) => Number.isInteger(n) && n > 0);
  } catch {
    return [];
  }
}

export function saveExerciseIds(ids: number[]): void {
  try {
    const unique = Array.from(new Set(ids.filter((n) => Number.isInteger(n) && n > 0)));
    window.localStorage.setItem(SAVED_EXERCISES_KEY, JSON.stringify(unique));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}
