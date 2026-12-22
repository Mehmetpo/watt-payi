import { legalUrl } from '../lib/legal';
import { useI18n } from '../i18n/I18nContext';
import './PrivacyLink.css';

// Plain https anchors: Capacitor's WebView hands target="_blank" https links
// to the system browser, so the SPA itself is never navigated away.
export function PrivacyLink() {
  const { t, lang } = useI18n();
  return (
    <div className="privacy-links">
      <a className="privacy-link" href={legalUrl('notice', lang)} target="_blank" rel="noopener noreferrer">
        {t('common.dataNotice')}
      </a>
      <a className="privacy-link" href={legalUrl('privacy', lang)} target="_blank" rel="noopener noreferrer">
        {t('common.privacyPolicy')}
      </a>
    </div>
  );
}
