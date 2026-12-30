import { otMediaBase } from '../lib/supabase.ts';
import { keepBlanks } from '../lib/text.ts';

/** Renders question HTML from the bank; images point at the Storage bucket. */
export function Rich({ html, className = '' }: { html: string; className?: string }) {
  const fixed = keepBlanks(html).replaceAll('src="/media/', `src="${otMediaBase}`);
  return <span className={`rich ${className}`} dangerouslySetInnerHTML={{ __html: fixed }} />;
}
