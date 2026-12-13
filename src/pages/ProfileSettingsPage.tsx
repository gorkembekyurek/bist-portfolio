import React, { useState } from 'react';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButtons,
  IonList,
  IonItem,
  IonLabel,
  IonInput,
  IonButton,
  IonIcon,
  IonText,
  IonToast,
} from '@ionic/react';
import {
  saveOutline,
  lockClosedOutline,
  personOutline,
  eyeOutline,
  eyeOffOutline,
  arrowBackOutline,
} from 'ionicons/icons';
import { useAuth } from '../contexts/AuthContext';
import { changePassword } from '../services/authService';
import { useHistory } from 'react-router';
import './ProfileSettingsPage.css';

const ProfileSettingsPage: React.FC = () => {
  const { user, updateUser } = useAuth();
  const history = useHistory();

  const [email, setEmail] = useState(user?.email || '');
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [profileError, setProfileError] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  const handleProfileSave = async () => {
    setProfileError('');

    if (!email.trim()) {
      setProfileError('E-posta adresi boş bırakılamaz.');
      return;
    }
    if (!firstName.trim()) {
      setProfileError('İsim alanı boş bırakılamaz.');
      return;
    }
    if (!lastName.trim()) {
      setProfileError('Soyisim alanı boş bırakılamaz.');
      return;
    }

    setProfileLoading(true);
    try {
      await updateUser(email.trim(), firstName.trim(), lastName.trim());
      setProfileSuccess(true);
    } catch (err: unknown) {
      setProfileError((err as Error).message || 'Profil güncellenemedi.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePasswordChange = async () => {
    setPasswordError('');

    if (!currentPassword) {
      setPasswordError('Mevcut şifrenizi girin.');
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setPasswordError('Yeni şifre en az 8 karakter olmalıdır.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('Yeni şifreler eşleşmiyor.');
      return;
    }

    setPasswordLoading(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPasswordSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: unknown) {
      setPasswordError((err as Error).message || 'Şifre değiştirilemedi.');
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonButton onClick={() => history.goBack()} color="light">
              <IonIcon icon={arrowBackOutline} slot="icon-only" />
            </IonButton>
          </IonButtons>
          <IonTitle>Kullanıcı Bilgileri</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent scrollEvents className="ion-padding">
        {/* Profil Bilgileri */}
        <div className="profile-section">
          <div className="profile-section-header">
            <IonIcon icon={personOutline} />
            <span>Profil Bilgileri</span>
          </div>

          <IonList className="profile-form-list">
            <IonItem>
              <IonLabel position="stacked">E-posta</IonLabel>
              <IonInput
                type="email"
                value={email}
                placeholder="ornek@email.com"
                onIonInput={(e) => setEmail(e.detail.value || '')}
                maxlength={80}
                autocapitalize="off"
              />
            </IonItem>

            <IonItem>
              <IonLabel position="stacked">İsim</IonLabel>
              <IonInput
                value={firstName}
                placeholder="Adınız"
                onIonInput={(e) => setFirstName(e.detail.value || '')}
                maxlength={30}
              />
            </IonItem>

            <IonItem>
              <IonLabel position="stacked">Soyisim</IonLabel>
              <IonInput
                value={lastName}
                placeholder="Soyadınız"
                onIonInput={(e) => setLastName(e.detail.value || '')}
                maxlength={30}
              />
            </IonItem>
          </IonList>

          {profileError && (
            <IonText color="danger" className="profile-error">
              <p>{profileError}</p>
            </IonText>
          )}

          <IonButton
            expand="block"
            className="profile-save-btn"
            onClick={handleProfileSave}
            disabled={profileLoading}
          >
            <IonIcon slot="start" icon={saveOutline} />
            {profileLoading ? 'Kaydediliyor...' : 'Bilgileri Kaydet'}
          </IonButton>
        </div>

        {/* Şifre Değiştirme - sadece şifresi olan kullanıcılar için */}
        {user?.hasPassword && (
          <div className="profile-section">
            <div className="profile-section-header">
              <IonIcon icon={lockClosedOutline} />
              <span>Şifre Değiştir</span>
            </div>

            <IonList className="profile-form-list">
              <IonItem>
                  <IonInput
                    label="Mevcut Şifre"
                    labelPlacement="stacked"
                    autocomplete="current-password"
                    type={showPasswords ? 'text' : 'password'}
                    value={currentPassword}
                    placeholder="Mevcut şifrenizi yazın"
                    onIonInput={(e) => setCurrentPassword(e.detail.value || '')}
                    className="profile-password-input"
                  >
                  <IonButton
                    slot="end"
                    type="button"
                    fill="clear"
                    size="small"
                    aria-label={showPasswords ? 'Şifreleri gizle' : 'Şifreleri göster'}
                    aria-pressed={showPasswords}
                    onClick={() => setShowPasswords(value => !value)}
                    className="profile-eye-btn"
                  >
                    <IonIcon icon={showPasswords ? eyeOffOutline : eyeOutline} slot="icon-only" />
                  </IonButton>
                  </IonInput>
              </IonItem>

              <IonItem>
                <IonLabel position="stacked">Yeni Şifre</IonLabel>
                <IonInput
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  placeholder="En az 8 karakter"
                  onIonInput={(e) => setNewPassword(e.detail.value || '')}
                />
              </IonItem>

              <IonItem>
                <IonLabel position="stacked">Yeni Şifre (Tekrar)</IonLabel>
                <IonInput
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmNewPassword}
                  placeholder="Yeni şifrenizi tekrar yazın"
                  onIonInput={(e) => setConfirmNewPassword(e.detail.value || '')}
                />
              </IonItem>
            </IonList>

            {passwordError && (
              <IonText color="danger" className="profile-error">
                <p>{passwordError}</p>
              </IonText>
            )}

            <IonButton
              expand="block"
              className="profile-save-btn"
              color="warning"
              onClick={handlePasswordChange}
              disabled={passwordLoading}
            >
              <IonIcon slot="start" icon={lockClosedOutline} />
              {passwordLoading ? 'Değiştiriliyor...' : 'Şifreyi Değiştir'}
            </IonButton>
          </div>
        )}

        {/* Toastlar */}
        <IonToast
          isOpen={profileSuccess}
          onDidDismiss={() => setProfileSuccess(false)}
          message="Profil bilgileri güncellendi."
          duration={2500}
          color="success"
          position="top"
        />
        <IonToast
          isOpen={passwordSuccess}
          onDidDismiss={() => setPasswordSuccess(false)}
          message="Şifre başarıyla değiştirildi."
          duration={2500}
          color="success"
          position="top"
        />
      </IonContent>
    </IonPage>
  );
};

export default ProfileSettingsPage;

