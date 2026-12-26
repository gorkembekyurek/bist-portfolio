import React, { useEffect, useState } from 'react';
import {
  IonPage,
  IonContent,
  IonInput,
  IonButton,
  IonIcon,
  IonSpinner,
  IonSegment,
  IonSegmentButton,
  IonLabel,
} from '@ionic/react';
import { walletOutline, eyeOutline, eyeOffOutline } from 'ionicons/icons';
import { GoogleLogin, CredentialResponse } from '@react-oauth/google';
import { useAuth } from '../contexts/AuthContext';
import { useAppSettings } from '../contexts/AppSettingsContext';
import './LoginPage.css';

type Mode = 'login' | 'register';

// Longer than the closing transition in LoginPage.css, so the content is not removed mid-way.
const COLLAPSE_MS = 360;

/** Opens and closes its content smoothly. Closed content is removed, so it cannot be focused or autofilled. */
const Collapse: React.FC<{ open: boolean; children: React.ReactNode }> = ({ open, children }) => {
  const [closing, setClosing] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    setClosing(!open);
  }
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => setClosing(false), COLLAPSE_MS);
    return () => clearTimeout(timer);
  }, [closing]);
  return (
    <div className={`login-collapse ${open ? 'is-open' : ''}`} inert={!open}>
      <div>{(open || closing) && children}</div>
    </div>
  );
};

const LoginPage: React.FC = () => {
  const { login, register, googleLogin } = useAuth();
  const { effectiveTheme } = useAppSettings();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  // The text stays while the message closes, so it does not vanish before the box does.
  const [errorText, setErrorText] = useState('');
  const [errorOpen, setErrorOpen] = useState(false);
  const setError = (message: string) => {
    if (message) setErrorText(message);
    setErrorOpen(!!message);
  };
  const [loading, setLoading] = useState(false);

  // Google draws its button at a fixed pixel width, so match the form (24px side padding, 360px at most).
  const googleWidth = String(Math.min(360, Math.max(200, window.innerWidth - 48)));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setError('');

    if (!email.trim()) {
      setError('E-posta adresi gereklidir.');
      return;
    }
    if (!password) {
      setError('Şifre gereklidir.');
      return;
    }

    if (mode === 'register') {
      if (!firstName.trim()) {
        setError('İsim alanı gereklidir.');
        return;
      }
      if (!lastName.trim()) {
        setError('Soyisim alanı gereklidir.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Şifreler eşleşmiyor.');
        return;
      }
      if (password.length < 8) {
        setError('Şifre en az 8 karakter olmalıdır.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), firstName.trim(), lastName.trim(), password);
      }
    } catch (err: unknown) {
      setError((err as Error).message || 'Bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (response: CredentialResponse) => {
    setError('');
    if (!response.credential) {
      setError('Google girişi başarısız oldu.');
      return;
    }

    setLoading(true);
    try {
      await googleLogin(response.credential);
    } catch (err: unknown) {
      setError((err as Error).message || 'Google ile giriş yapılamadı.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <IonPage>
      <IonContent className="login-content" scrollY>
        <div className="login-wrapper">
          {/* Logo / Branding */}
          <div className="login-brand">
            <div className="login-logo">
              <IonIcon icon={walletOutline} />
            </div>
            <h1 className="login-app-name">BİST Portföy</h1>
            <p className="login-tagline">Hisselerini tek yerden takip et</p>
          </div>

          {/* Giriş / Kayıt seçimi */}
          <IonSegment
            value={mode}
            onIonChange={(e) => {
              setMode(e.detail.value as Mode);
              setError('');
            }}
            className="login-segment"
          >
            <IonSegmentButton value="login"><IonLabel>Giriş yap</IonLabel></IonSegmentButton>
            <IonSegmentButton value="register"><IonLabel>Kayıt ol</IonLabel></IonSegmentButton>
          </IonSegment>

          <form onSubmit={handleSubmit} noValidate>
            <Collapse open={mode === 'register'}>
              <div className="login-name-row">
                <div className="login-field">
                  <span className="login-label" aria-hidden="true">İsim</span>
                  <IonInput
                    aria-label="İsim"
                    value={firstName}
                    placeholder="Adın"
                    onIonInput={(e) => setFirstName(e.detail.value || '')}
                    className="login-input"
                    maxlength={30}
                    autocomplete="given-name"
                  />
                </div>
                <div className="login-field">
                  <span className="login-label" aria-hidden="true">Soyisim</span>
                  <IonInput
                    aria-label="Soyisim"
                    value={lastName}
                    placeholder="Soyadın"
                    onIonInput={(e) => setLastName(e.detail.value || '')}
                    className="login-input"
                    maxlength={30}
                    autocomplete="family-name"
                  />
                </div>
              </div>
            </Collapse>

            <div className="login-field">
              <span className="login-label" aria-hidden="true">E-posta</span>
              <IonInput
                aria-label="E-posta"
                type="email"
                value={email}
                placeholder="ornek@email.com"
                onIonInput={(e) => setEmail(e.detail.value || '')}
                className="login-input"
                maxlength={80}
                autocapitalize="off"
                autocomplete="email"
              />
            </div>

            <div className="login-field">
              <span className="login-label" aria-hidden="true">Şifre</span>
              <IonInput
                aria-label="Şifre"
                type={showPassword ? 'text' : 'password'}
                value={password}
                placeholder={mode === 'login' ? 'Şifren' : 'En az 8 karakter'}
                onIonInput={(e) => setPassword(e.detail.value || '')}
                className="login-input login-password-input"
                autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
              >
                <IonButton
                  slot="end"
                  type="button"
                  fill="clear"
                  className="login-eye-btn"
                  aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <IonIcon icon={showPassword ? eyeOffOutline : eyeOutline} slot="icon-only" />
                </IonButton>
              </IonInput>
            </div>

            <Collapse open={mode === 'register'}>
              <div className="login-field">
                <span className="login-label" aria-hidden="true">Şifre tekrar</span>
                <IonInput
                  aria-label="Şifre tekrar"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  placeholder="Şifreni yeniden yaz"
                  onIonInput={(e) => setConfirmPassword(e.detail.value || '')}
                  className="login-input"
                  autocomplete="new-password"
                />
              </div>
            </Collapse>

            <Collapse open={errorOpen}><p className="login-error" role="alert">{errorText}</p></Collapse>

            <IonButton type="submit" expand="block" className="login-submit-btn" disabled={loading}>
              {loading
                ? <IonSpinner name="crescent" />
                : <span key={mode} className="login-submit-text">{mode === 'login' ? 'Giriş yap' : 'Kayıt ol'}</span>}
            </IonButton>
          </form>

          <div className="login-divider">veya</div>

          <div className="google-login-wrapper">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => setError('Google girişi başarısız oldu.')}
              size="large"
              width={googleWidth}
              text="continue_with" // Same in both modes: Google redraws its button with a flash when this changes.
              theme={effectiveTheme === 'dark' ? 'filled_black' : 'outline'}
              shape="pill"
            />
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default LoginPage;

