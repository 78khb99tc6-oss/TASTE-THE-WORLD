import React from 'react';
import { CheckCircle2, KeyRound, MailCheck, X } from 'lucide-react';
import { api, setAuthToken } from '../lib/api';
import { COUNTRIES } from '../data/countries';
import type { TranslationDict } from '../i18n/translations';
import type { LanguageCode, ThemeMode, UserPrivate } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  lang: LanguageCode;
  themeMode: ThemeMode;
  t: TranslationDict;
  onClose: () => void;
  onAuthenticated: (user: UserPrivate) => void;
}

const DEMO_CHEFS = [
  { username: 'sakura_kitchen', label: 'Sakura Takahashi (JP)' },
  { username: 'nonna_clara', label: 'Clara Esposito (IT)' },
  { username: 'youssef_spices', label: 'Youssef Benali (MA)' },
];

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  lang,
  themeMode,
  t,
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = React.useState<'login' | 'register' | 'reset' | 'verify'>(initialMode);
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [username, setUsername] = React.useState('');
  const [displayName, setDisplayName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [countryCode, setCountryCode] = React.useState('DE');
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);
  const [websiteTrap, setWebsiteTrap] = React.useState('');

  // Verification & Password Reset state
  const [verifyToken, setVerifyToken] = React.useState('');
  const [verifyPreview, setVerifyPreview] = React.useState('');
  const [resetEmail, setResetEmail] = React.useState('');
  const [resetToken, setResetToken] = React.useState('');
  const [resetPreview, setResetPreview] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [infoMessage, setInfoMessage] = React.useState('');

  const [error, setError] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    setMode(initialMode);
    setError('');
    setInfoMessage('');
  }, [initialMode, isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ identifier, password });
        setAuthToken(res.token);
        onAuthenticated(res.user);
        onClose();
      } else if (mode === 'register') {
        const res = await api.register({
          username,
          displayName,
          email,
          password,
          preferredLanguage: lang,
          countryCode,
          themeMode,
          acceptedTerms,
          websiteTrap,
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
        if (res.verificationTokenPreview) {
          setVerifyPreview(res.verificationTokenPreview);
          setVerifyToken(res.verificationTokenPreview);
          setMode('verify');
        } else {
          onClose();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyEmail(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.verifyEmail(verifyToken);
      onAuthenticated(res.user);
      setInfoMessage(t.emailVerifiedBadge);
      setTimeout(() => onClose(), 500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setSubmitting(true);
    try {
      const res = await api.requestPasswordReset(resetEmail);
      setInfoMessage(res.message);
      if (res.resetTokenPreview) {
        setResetPreview(res.resetTokenPreview);
        setResetToken(res.resetTokenPreview);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCompleteReset(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.resetPassword(resetToken, newPassword);
      setMode('login');
      setInfoMessage(
        lang === 'de'
          ? 'Passwort aktualisiert. Du kannst dich jetzt anmelden.'
          : 'Password updated. You can now sign in.'
      );
      setResetPreview('');
      setResetToken('');
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoChef(chefUsername: string) {
    setError('');
    setSubmitting(true);
    try {
      const res = await api.demoLogin(chefUsername);
      setAuthToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2
            id="auth-modal-title"
            className="font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-100"
          >
            {mode === 'login'
              ? t.signIn
              : mode === 'register'
              ? t.register
              : mode === 'verify'
              ? t.verifyEmail
              : t.resetPassword}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {(mode === 'login' || mode === 'register') && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfoMessage('');
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors ${
                mode === 'login'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {t.signIn}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setInfoMessage('');
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors ${
                mode === 'register'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {t.register}
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {infoMessage && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{infoMessage}</span>
          </div>
        )}

        {mode === 'verify' ? (
          <form onSubmit={handleVerifyEmail} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-300 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-100">
                <MailCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>{t.verifyEmail}</span>
              </div>
              <p>
                {lang === 'de'
                  ? 'Kein externer E-Mail-Versand (SMTP) konfiguriert. Bestätige deine Adresse direkt mit dem generierten Token:'
                  : 'No external SMTP email server is connected. Confirm your email directly using the generated verification token:'}
              </p>
              {verifyPreview && (
                <p className="font-mono text-[11px] bg-white dark:bg-zinc-900 px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 select-all">
                  {verifyPreview}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="verify-token-input"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Token
              </label>
              <input
                id="verify-token-input"
                type="text"
                required
                value={verifyToken}
                onChange={(e) => setVerifyToken(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm font-mono"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm"
              >
                {t.verifyEmail}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
              >
                {lang === 'de' ? 'Später' : 'Later'}
              </button>
            </div>
          </form>
        ) : mode === 'reset' ? (
          <div className="space-y-4">
            <form onSubmit={handleRequestReset} className="space-y-3">
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                >
                  E-Mail
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="anna@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {lang === 'de' ? 'Reset-Token anfordern' : 'Generate Reset Token'}
              </button>
            </form>

            {resetPreview && (
              <form
                onSubmit={handleCompleteReset}
                className="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800"
              >
                <p className="text-[11px] font-mono bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1.5 rounded select-all">
                  Token: {resetPreview}
                </p>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Reset Token"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm font-mono"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={lang === 'de' ? 'Neues Passwort (min. 6)' : 'New password (min. 6)'}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium"
                >
                  {t.resetPassword}
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => setMode('login')}
              className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              {lang === 'de' ? 'Zurück zum Login' : 'Back to Sign In'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'login' ? (
              <>
                <div>
                  <label
                    htmlFor="login-identifier"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    {lang === 'de' ? 'Benutzername oder E-Mail' : 'Username or Email'}
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 text-sm"
                    placeholder="sakura_kitchen"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      {lang === 'de' ? 'Passwort' : 'Password'}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setError('');
                        setInfoMessage('');
                      }}
                      className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      {t.forgotPassword}
                    </button>
                  </div>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 text-sm"
                  />
                </div>
              </>
            ) : (
              <>
                {/* Anti-bot honeypot hidden visually */}
                <div className="hidden" aria-hidden="true">
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={websiteTrap}
                    onChange={(e) => setWebsiteTrap(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="reg-username"
                      className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {lang === 'de' ? 'Benutzername' : 'Username'}
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="chef_anna"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-display"
                      className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {lang === 'de' ? 'Anzeigename' : 'Display Name'}
                    </label>
                    <input
                      id="reg-display"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Anna Weber"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    E-Mail
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="anna@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {lang === 'de' ? 'Passwort (min. 6)' : 'Password (min. 6)'}
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-country"
                      className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {lang === 'de' ? 'Land' : 'Country'}
                    </label>
                    <select
                      id="reg-country"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} {lang === 'de' ? c.nameDe : c.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer pt-1">
                  <input
                    id="reg-accept-terms"
                    type="checkbox"
                    required
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 rounded border-zinc-300"
                  />
                  <span>{t.acceptTermsLabel}</span>
                </label>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm transition-colors disabled:opacity-50"
            >
              {submitting ? '...' : mode === 'login' ? t.signIn : t.register}
            </button>
          </form>
        )}

        {(mode === 'login' || mode === 'register') && (
          <div className="mt-6 pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {lang === 'de'
                ? 'Google-Anmeldung: Derzeit ist kein externer OAuth-Client eingerichtet – nutze E-Mail & Passwort oder ein Demo-Profil.'
                : 'Google Sign-In: Not connected (requires external OAuth client ID) — use Email & Password or a showcase profile below.'}
            </p>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {lang === 'de'
                ? 'Schnellstart als Demo-Kochprofil:'
                : 'Quick sign-in with a showcase chef profile:'}
            </p>
            <div className="flex flex-col gap-2">
              {DEMO_CHEFS.map((chef) => (
                <button
                  key={chef.username}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoChef(chef.username)}
                  className="w-full text-left px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
                >
                  {chef.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
