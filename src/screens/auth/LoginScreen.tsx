import { useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Mail, Lock, ArrowRight, ChevronLeft, Info } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { beginRecoveryRequest } from '../../lib/recoveryNonce';
import { EMAIL_CONFIRMED_URL, legalUrl } from '../../lib/legal';
import { signUpOutcome } from '../../lib/signUpOutcome';
import { PrivacyLink } from '../../components/PrivacyLink';
import { BrandMark } from '../../components/BrandMark';
import { CaptchaWidget, type CaptchaHandle } from '../../components/CaptchaWidget';
import { useI18n } from '../../i18n/I18nContext';
import './LoginScreen.css';

/** How long to wait for Turnstile to hand out a fresh token before giving up. */
const CAPTCHA_WAIT_MS = 60_000;

/**
 * A welcome step (light orb, mark, one button), then one form for both
 * returning and new users. We try to log in first (the common
 * case, one captcha token). If Supabase says the credentials are invalid, we try
 * to create the account with the same email and password: a new user lands
 * straight in the app, while an existing account answers "already registered",
 * which tells us the password was simply wrong. If Supabase requires a confirmed
 * email, the form stays open and asks the user to open the link first.
 *
 * Each Supabase auth call spends one Turnstile token, so the fallback waits for
 * the widget to issue a fresh one first.
 */
export function LoginScreen() {
  const { t, lang } = useI18n();
  /** null = welcome step; otherwise which button opened the form (only the title differs). */
  const [intent, setIntent] = useState<'start' | 'login' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [wrongPassword, setWrongPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  // Creating the account needs a second captcha pass; Turnstile may ask for a tap.
  const [awaitingRecheck, setAwaitingRecheck] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  // The account exists but its email is not confirmed yet.
  const [confirmPending, setConfirmPending] = useState(false);
  const [resendState, setResendState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captchaRef = useRef<CaptchaHandle>(null);
  const tokenWaiter = useRef<((token: string) => void) | null>(null);

  function handleCaptchaSuccess(token: string) {
    setCaptchaToken(token);
    tokenWaiter.current?.(token);
    tokenWaiter.current = null;
  }

  function resetCaptcha() {
    setCaptchaToken(null);
    captchaRef.current?.reset();
  }

  /** Reset the widget and resolve with the next token it issues. */
  function nextCaptchaToken(): Promise<string> {
    resetCaptcha();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        tokenWaiter.current = null;
        reject(new Error('captcha-timeout'));
      }, CAPTCHA_WAIT_MS);
      tokenWaiter.current = (token) => {
        clearTimeout(timer);
        resolve(token);
      };
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setWrongPassword(false);
    setResetSent(false);
    setConfirmPending(false);
    setResendState('idle');
    const trimmedEmail = email.trim();

    setBusy(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
        options: { captchaToken: captchaToken ?? undefined },
      });
      if (!signInError) return;
      if (signInError.code === 'email_not_confirmed') {
        setConfirmPending(true);
        return;
      }
      if (signInError.code !== 'invalid_credentials') {
        setError(t('auth.errorGeneric'));
        return;
      }

      // No such account, or a wrong password: try creating the account.
      let freshToken: string;
      setAwaitingRecheck(true);
      try {
        freshToken = await nextCaptchaToken();
      } catch {
        setError(t('auth.errorCaptcha'));
        return;
      } finally {
        setAwaitingRecheck(false);
      }
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: { captchaToken: freshToken, emailRedirectTo: EMAIL_CONFIRMED_URL },
      });
      if (signUpError) {
        if (signUpError.code === 'user_already_exists' || signUpError.code === 'email_exists') {
          setError(t('auth.errorWrongPassword'));
          setWrongPassword(true);
        } else if (signUpError.code === 'weak_password') {
          setError(t('auth.errorWeakPassword'));
        } else {
          setError(t('auth.errorSignup'));
        }
        return;
      }
      const outcome = signUpOutcome(signUpData);
      if (outcome === 'confirm-email') {
        setConfirmPending(true);
      } else if (outcome === 'already-registered') {
        setError(t('auth.errorWrongPassword'));
        setWrongPassword(true);
      } else if (outcome === 'incomplete') {
        setError(t('auth.errorSignupIncomplete'));
      }
    } catch {
      setError(t('auth.errorGeneric'));
    } finally {
      setBusy(false);
      resetCaptcha();
    }
  }

  async function handleResendConfirmation() {
    setError(null);
    setResendState('busy');
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { captchaToken: captchaToken ?? undefined, emailRedirectTo: EMAIL_CONFIRMED_URL },
      });
      if (resendError) throw resendError;
      setResendState('sent');
    } catch {
      setError(t('auth.errorResend'));
      setResendState('idle');
    } finally {
      resetCaptcha();
    }
  }

  async function handleForgotPassword() {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError(t('auth.errorEnterEmail'));
      return;
    }
    setError(null);
    setResetBusy(true);
    try {
      const nonce = await beginRecoveryRequest();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `com.mehmetcebe.wattpayi://login-callback?nonce=${nonce}`,
        captchaToken: captchaToken ?? undefined,
      });
      if (resetError) throw resetError;
      setResetSent(true);
      setWrongPassword(false);
    } catch {
      setError(t('auth.errorResetSend'));
    } finally {
      setResetBusy(false);
      resetCaptcha();
    }
  }

  if (intent === null) {
    return (
      <div className="login-shell login-welcome">
        <div className="auth-orb" aria-hidden="true" data-splash-bloom />
        <div className="login-hero">
          {/* Not animated: the launch mark flies here and measures it first. */}
          <span className="login-hero-mark" data-splash-target><BrandMark size={72} /></span>
          <div className="login-hero-text" data-splash-rise="0.78">
            <h1>{t('auth.welcome')}</h1>
            <p>{t('auth.tagline')}</p>
          </div>
        </div>
        <div className="login-actions" data-splash-rise="0.46">
          <button type="button" className="login-cta" onClick={() => setIntent('start')}>
            {t('auth.start')}
          </button>
          <p className="login-switch">
            {t('auth.haveAccount')}{' '}
            <button type="button" onClick={() => setIntent('login')}>{t('auth.logIn')}</button>
          </p>
          <PrivacyLink />
        </div>
      </div>
    );
  }

  return (
    <div className="login-shell">
      <div className="auth-orb auth-orb--small" aria-hidden="true" />
      <button type="button" className="login-back" onClick={() => setIntent(null)} aria-label={t('auth.back')} disabled={busy}>
        <ChevronLeft size={22} strokeWidth={2.2} aria-hidden="true" />
      </button>
      <span className="login-form-mark login-in" style={{ '--i': 0 } as CSSProperties}><BrandMark size={40} /></span>
      <h1 className="login-title login-in" style={{ '--i': 1 } as CSSProperties}>
        {t(intent === 'start' ? 'auth.createTitle' : 'auth.title')}
      </h1>
      <p className="login-sub login-in" style={{ '--i': 2 } as CSSProperties}>{t('auth.tagline')}</p>

      <form onSubmit={handleSubmit} className="login-form login-in" style={{ '--i': 3 } as CSSProperties}>
        <label className="login-field">
          <Mail size={19} strokeWidth={1.8} aria-hidden="true" />
          <span className="login-field-text">
            <span className="login-field-label">{t('auth.email')}</span>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              autoCapitalize="none"
              inputMode="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setConfirmPending(false);
              }}
              placeholder={t('auth.emailPlaceholder')}
            />
          </span>
        </label>

        <label className="login-field">
          <Lock size={19} strokeWidth={1.8} aria-hidden="true" />
          <span className="login-field-text">
            <span className="login-field-label">{t('auth.password')}</span>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.passwordPlaceholder')}
            />
          </span>
        </label>

        <p className="login-hint">
          <Info size={15} strokeWidth={2} aria-hidden="true" />
          {t('auth.hint')}
        </p>
        <p className="login-notice">
          {t('auth.noticeBefore')}
          <a href={legalUrl('notice', lang)} target="_blank" rel="noopener noreferrer">{t('common.dataNotice')}</a>
          {t('auth.noticeAfter')}
        </p>

        {awaitingRecheck && <p className="login-hint login-recheck" role="status">{t('auth.recheck')}</p>}
        <div className="login-captcha">
          <CaptchaWidget
            ref={captchaRef}
            onSuccess={handleCaptchaSuccess}
            onInvalidate={() => setCaptchaToken(null)}
          />
        </div>

        {confirmPending && (
          <div className="login-confirm" role="status">
            <p>{t('auth.confirmEmail')}</p>
            {resendState === 'sent' ? (
              <p className="login-confirm-sent">{t('auth.confirmResent')}</p>
            ) : (
              <button type="button" onClick={handleResendConfirmation} disabled={busy || resendState === 'busy' || !captchaToken}>
                {resendState === 'busy' ? t('auth.sending') : t('auth.confirmResend')}
              </button>
            )}
          </div>
        )}
        {error && <p className="form-error login-error" role="alert">{error}</p>}

        <button type="submit" className="login-cta" disabled={busy || !captchaToken}>
          {busy ? (awaitingRecheck ? t('auth.creating') : t('auth.loggingIn')) : t('auth.continue')}
          {!busy && <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />}
        </button>
      </form>

      {resetSent ? (
        <p className="login-reset-sent">{t('auth.resetSent')}</p>
      ) : (
        <button
          type="button"
          className={'login-forgot' + (wrongPassword ? ' emphasis' : '')}
          onClick={handleForgotPassword}
          disabled={resetBusy || !captchaToken}
        >
          {resetBusy ? t('auth.sending') : t('auth.forgot')}
        </button>
      )}
      <div className="login-foot"><PrivacyLink /></div>
    </div>
  );
}
