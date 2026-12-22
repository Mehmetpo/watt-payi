// Public legal pages (public/*.html, hosted at LEGAL_BASE). The app links to the
// hosted copies: inside the native WebView a relative path would load
// capacitor://localhost with no way back.
//
// The live URL is the default on purpose. It used to come only from
// VITE_PRIVACY_POLICY_URL, and an Android build made on a machine without that
// variable shipped with no privacy link at all. The variable still overrides it.
const LIVE_POLICY_URL = 'https://watt-payi.vercel.app/gizlilik.html';

/** Where the sign-up confirmation email leads. Must be in Supabase's redirect allow list. */
export const EMAIL_CONFIRMED_URL = new URL('eposta-dogrulandi.html', LIVE_POLICY_URL).href;

export type LegalDoc = 'privacy' | 'notice';

const FILES: Record<LegalDoc, { tr: string; en: string }> = {
  privacy: { tr: 'gizlilik.html', en: 'privacy.html' },
  // KVKK Art. 10 disclosure (aydınlatma metni).
  notice: { tr: 'aydinlatma.html', en: 'kvkk-notice.html' },
};

/** Folder (with trailing slash) the legal pages live in; only https overrides count. */
export function resolveLegalBase(configured: string | undefined, dev: boolean): string {
  const url = (configured ?? '').trim();
  if (/^https:\/\//i.test(url)) return new URL('.', url).href;
  return dev ? '/' : new URL('.', LIVE_POLICY_URL).href;
}

const LEGAL_BASE = resolveLegalBase(import.meta.env.VITE_PRIVACY_POLICY_URL, import.meta.env.DEV);

export function legalUrl(doc: LegalDoc, lang: string, base: string = LEGAL_BASE): string {
  return base + FILES[doc][lang === 'en' ? 'en' : 'tr'];
}
