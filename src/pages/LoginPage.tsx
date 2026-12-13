import React, { useState } from 'react';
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
  IonText,
} from '@ionic/react';
import {
  logInOutline,
  personAddOutline,
  walletOutline,
  eyeOutline,
  eyeOffOutline,
} from 'ionicons/icons';
import { GoogleLogin, CredentialResponse } from '@react-oauth/google';
import { useAuth } from '../contexts/AuthContext';
import './LoginPage.css';

type Mode = 'login' | 'register';

const LoginPage: React.FC = () => {
  const { login, register, googleLogin } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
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
            <p className="login-tagline">Hisselerinizi tek yerden takip edin</p>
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
            <IonSegmentButton value="login">
              <IonIcon icon={logInOutline} />
              <IonLabel>Giriş Yap</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="register">
              <IonIcon icon={personAddOutline} />
              <IonLabel>Kayıt Ol</IonLabel>
            </IonSegmentButton>
          </IonSegment>

          {/* Form */}
          <div className="login-form">
            {/* Google ile Giriş */}
            <div className="google-login-wrapper">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setError('Google girişi başarısız oldu.')}
                size="large"
                width="320"
                text={mode === 'login' ? 'signin_with' : 'signup_with'}
                shape="pill"
              />
            </div>

            {/* Ayırıcı */}
            <div className="login-divider">
              <span className="login-divider-line" />
              <span className="login-divider-text">veya</span>
              <span className="login-divider-line" />
            </div>

            <div className="login-field">
              <label className="login-label">E-posta</label>
              <IonInput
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

            {mode === 'register' && (
              <>
                <div className="login-field">
                  <label className="login-label">İsim</label>
                  <IonInput
                    value={firstName}
                    placeholder="Adınız"
                    onIonInput={(e) => setFirstName(e.detail.value || '')}
                    className="login-input"
                    maxlength={30}
                    autocomplete="given-name"
                  />
                </div>

                <div className="login-field">
                  <label className="login-label">Soyisim</label>
                  <IonInput
                    value={lastName}
                    placeholder="Soyadınız"
                    onIonInput={(e) => setLastName(e.detail.value || '')}
                    className="login-input"
                    maxlength={30}
                    autocomplete="family-name"
                  />
                </div>
              </>
            )}

            <div className="login-field">
              <label className="login-label">Şifre</label>
              <div className="login-password-row">
                <IonInput
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  placeholder="••••••"
                  onIonInput={(e) => setPassword(e.detail.value || '')}
                  className="login-input login-password-input"
                  autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
                <IonButton
                  fill="clear"
                  size="small"
                  className="login-eye-btn"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <IonIcon icon={showPassword ? eyeOffOutline : eyeOutline} slot="icon-only" />
                </IonButton>
              </div>
            </div>

            {mode === 'register' && (
              <div className="login-field">
                <label className="login-label">Şifre Tekrar</label>
                <IonInput
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  placeholder="••••••"
                  onIonInput={(e) => setConfirmPassword(e.detail.value || '')}
                  className="login-input"
                  autocomplete="new-password"
                />
              </div>
            )}

            {error && (
              <IonText color="danger" className="login-error">
                <p>{error}</p>
              </IonText>
            )}

            <IonButton
              expand="block"
              className="login-submit-btn"
              onClick={handleSubmit}
              disabled={loading}
              size="large"
            >
              {loading ? (
                <IonSpinner name="crescent" />
              ) : mode === 'login' ? (
                <>
                  <IonIcon slot="start" icon={logInOutline} />
                  Giriş Yap
                </>
              ) : (
                <>
                  <IonIcon slot="start" icon={personAddOutline} />
                  Kayıt Ol
                </>
              )}
            </IonButton>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default LoginPage;

