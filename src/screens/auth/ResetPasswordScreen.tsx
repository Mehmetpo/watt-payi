import { useState, type CSSProperties, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { BrandMark } from '../../components/BrandMark';
import { useI18n } from '../../i18n/I18nContext';
import './LoginScreen.css';

export function ResetPasswordScreen() {
  const { clearRecovery } = useAuth();
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError(t('auth.errorMismatch'));
      return;
    }
    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      clearRecovery();
    } catch {
      setError(t('reset.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-shell">
      <div className="login-brand login-in" style={{ '--i': 0 } as CSSProperties}>
        <span className="login-mark"><BrandMark size={18} /></span>
        Watt Payı
      </div>
      <h1 className="login-title login-in" style={{ '--i': 1 } as CSSProperties}>{t('reset.title')}</h1>
      <p className="login-sub login-in" style={{ '--i': 2 } as CSSProperties}>{t('reset.sub')}</p>

      <form onSubmit={handleSubmit} className="login-form login-in" style={{ '--i': 3 } as CSSProperties}>
        <label className="login-field">
          <Lock size={19} strokeWidth={1.8} aria-hidden="true" />
          <span className="login-field-text">
            <span className="login-field-label">{t('reset.newPassword')}</span>
            <input
              id="newPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.passwordPlaceholder')}
            />
          </span>
        </label>

        <label className="login-field">
          <Lock size={19} strokeWidth={1.8} aria-hidden="true" />
          <span className="login-field-text">
            <span className="login-field-label">{t('auth.confirm')}</span>
            <input
              id="confirmPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder={t('auth.confirmPlaceholder')}
            />
          </span>
        </label>

        {error && <p className="form-error login-error" role="alert">{error}</p>}

        <button type="submit" className="login-cta" disabled={busy}>
          {busy ? t('reset.saving') : t('reset.submit')}
        </button>
      </form>
    </div>
  );
}
