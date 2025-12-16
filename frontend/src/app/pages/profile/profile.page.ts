import { Component } from '@angular/core';
import { RegistrationService } from 'src/app/services/registration.service';
import {
  ToastController,
  NavController,
  AlertController,
  IonicModule,
} from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as CryptoJS from 'crypto-js';
import { Camera, CameraResultType } from '@capacitor/camera';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule],
})
export class ProfilePage {
  user: any = {};
  isEditing = false;
  isContactModalOpen = false;
  newPassword = '';
  confirmPassword = '';
  showNewPassword = false;
  showConfirmPassword = false;
  photoBase64: string | null = null;
  sensitivePending = false;

  constructor(
    private registrationService: RegistrationService,
    private toastCtrl: ToastController,
    private alertCtrl: AlertController,
    private navCtrl: NavController
  ) {}

  // 🧠 Load user data every time page enters
  async ionViewWillEnter() {
    this.user = (await this.registrationService.getCurrentUser()) || {};
    this.photoBase64 = this.getPhotoBase64();
    this.sensitivePending = !!this.user.pending_updates;
  }

  // 🔠 Converts specific input to uppercase
  toUppercase(field: string, event: any) {
    if (!field || !event?.target) return;
    const value = event.target.value || '';
    this.user[field] = value.toUpperCase();
  }

  // 🖼️ Handle stored photo base64 loading
  getPhotoBase64(): string | null {
    if (!this.user?.photo || this.user.photo.trim() === '') return null;
    const base64 = this.user.photo.replace(/^data:image\/[a-z]+;base64,/, '');
    return 'data:image/png;base64,' + base64;
  }

  // 💾 Save or toggle edit state
  async toggleEdit() {
    if (this.isEditing) {
      // Validate password fields if present
      if (this.newPassword || this.confirmPassword) {
        if (this.newPassword !== this.confirmPassword) {
          this.presentToast('⚠️ Passwords do not match.', 'danger');
          return;
        }
        this.user.password = CryptoJS.SHA256(this.newPassword).toString();
        this.user.rawPassword = this.newPassword;
      }

      try {
        // Update user in SQLite / Local DB
        const updatedUser = await this.registrationService.updateUser(this.user);
        const hasSensitive =
          updatedUser.pending_updates &&
          Object.keys(updatedUser.pending_updates).length > 0;

        // Auto-register (sync) if online and no sensitive changes
       if (!hasSensitive && navigator.onLine) {
  await this.registrationService.register({
    ...updatedUser,
    isUpdate: true, // 👈 tells service to skip required password/photo
    password: updatedUser.rawPassword || updatedUser.password || null,
  });
}


        this.sensitivePending = hasSensitive;

        // 🟡 Show appropriate toast
        this.presentToast(
          hasSensitive
            ? '⚠️ Sensitive changes are pending admin approval.'
            : '✅ Changes saved successfully.',
          hasSensitive ? 'warning' : 'success'
        );

        // Reset password fields
        this.newPassword = '';
        this.confirmPassword = '';

        // Show redirect alert if safe to proceed
        if (!hasSensitive) {
          await this.showRedirectAlert();
        }
      } catch (err: any) {
        this.presentToast(`Error: ${err.message || 'Update failed'}`, 'danger');
      }
    }

    // Toggle edit mode
    this.isEditing = !this.isEditing;
  }

  // 🔔 Ask before redirecting to user registration page
  async showRedirectAlert() {
    const alert = await this.alertCtrl.create({
      header: 'Profile Updated',
      message:
        '✅ Changes saved successfully.<br>Would you like to go to the User Registration page?',
      buttons: [
        { text: 'Stay Here', role: 'cancel' },
        {
          text: 'Go to Registration',
          handler: () => {
            this.navCtrl.navigateRoot('/user-registration');
          },
        },
      ],
    });
    await alert.present();
  }

  // 📸 Capture a new photo using Capacitor Camera
  async takePhoto() {
    try {
      const image = await Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.Base64,
      });

      this.photoBase64 = 'data:image/jpeg;base64,' + image.base64String;
      this.user.photo = this.photoBase64;
    } catch (error) {
      console.error('Camera error:', error);
      this.presentToast('Failed to take photo.', 'danger');
    }
  }

  // 👁️ Toggle password visibility
  toggleNewPasswordVisibility() {
    this.showNewPassword = !this.showNewPassword;
  }
  toggleConfirmPasswordVisibility() {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  // ☎️ Contact Modal Controls
  openContactModal() {
    if (this.isEditing) this.isContactModalOpen = true;
  }
  closeModal() {
    this.isContactModalOpen = false;
  }

  // 🍞 Toast Helper
  async presentToast(message: string, color: string) {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2000,
      position: 'top',
      color,
    });
    await toast.present();
  }

  // ⬅️ Go back to previous page
  goBack() {
    this.navCtrl.back();
  }
}
