import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { Router } from '@angular/router';
import { ModalController, IonModal } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  IonContent,
  IonButton,
  IonIcon,
  IonItem,
  IonLabel,
  IonInput,
  IonModal as StandaloneIonModal,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonDatetime
} from '@ionic/angular/standalone';

import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { AdminService } from 'src/app/services/admin.service';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonButton,
    IonIcon,
    IonItem,
    IonLabel,
    IonInput,
    StandaloneIonModal,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonDatetime
  ]
})
export class SettingsPage implements OnInit {

  /* ================= MODAL REFERENCES ================= */
  @ViewChild('photoModal') photoModal!: IonModal;
  @ViewChild('editModal') editModal!: IonModal;

  /* video element reference for camera preview */
  @ViewChild('video') videoElement!: ElementRef<HTMLVideoElement>;

  /* file input reference for upload */
  @ViewChild('uploadInput') uploadInput!: ElementRef<HTMLInputElement>;

  /* ================= UI / STATE ================= */
  isSidebarCollapsed = false;
  today = new Date();
  notificationCount = 0;
  showNotifications = false;
  notifications: any[] = [];

  /* password */
  showPasswordForm = false;
  oldPassword = '';
  newPassword = '';
  confirmPassword = '';
  showOldPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;
  passwordLengthWarning = '';
  passwordSpecialCharWarning = '';

  /* profile */
  firstName = '';
  middleName: string | null = '';
  lastName = '';
  fullName = ''; // NEW property for combined full name
  username = '';
  mobileNumber = '';
  purok = '';
  birthday = '';
  userId = 1;
  captainId = 2;
  photoUrl: string | null = null;

  /* photo / camera */
  selectedFile: File | null = null;
  capturedImage: string | null = null; // data url
  isCameraOpen = false;
  videoStream: MediaStream | null = null;

  /* preview UI */
  showPreview = false; // used by template to toggle initial buttons vs preview buttons

  constructor(
    private router: Router,
    private adminService: AdminService,
    private modalCtrl: ModalController
  ) {}

  ngOnInit() {
    this.loadSecretaryProfile();
  }

  dismiss() { this.modalCtrl.dismiss(); }

  /* ================= LOAD PROFILE ================= */
  loadSecretaryProfile() {
    this.adminService.getSecretaryInfo().subscribe({
      next: data => {
        this.firstName = data.first_name;
        this.middleName = data.middle_name;
        this.lastName = data.last_name;
        this.username = data.username;
        this.mobileNumber = data.contact;
        this.purok = data.purok || '';
        this.birthday = data.birthday || '';
        this.photoUrl = data.photo_url
          ? `http://3.26.113.125:8000/static/admin_photos/${data.photo_url}`
          : null;

        // Initialize fullName for the modal
        this.fullName = [this.firstName, this.middleName, this.lastName]
                          .filter(Boolean).join(' ');
      },
      error: () => alert('Failed to load secretary profile.')
    });
  }

  /* ================= NAVIGATION ================= */
  toggleSidebar() { this.isSidebarCollapsed = !this.isSidebarCollapsed; }
  navigateTo(path: string) { this.router.navigate([path]); }
  logout() { this.router.navigate(['/login']); }
  openNotifications() { this.showNotifications = !this.showNotifications; }
  handleNotificationClick(_: any) { this.showNotifications = false; }

  /* ================= PASSWORD ================= */
  validateNewPassword(): boolean {
    this.passwordLengthWarning = '';
    this.passwordSpecialCharWarning = '';
    let valid = true;
    if (this.newPassword.length < 8) {
      this.passwordLengthWarning = 'Password must be at least 8 characters long.';
      valid = false;
    }
    if (!/[!@#$%^&*]/.test(this.newPassword)) {
      this.passwordSpecialCharWarning = 'Password must include one special character.';
      valid = false;
    }
    return valid;
  }

  savePassword() {
    if (!this.validateNewPassword()) return;
    if (this.newPassword !== this.confirmPassword) {
      alert('Confirm password does not match.');
      return;
    }

    this.adminService.changePassword(this.userId, this.oldPassword, this.newPassword)
      .subscribe({
        next: res => {
          alert(res.message);
          this.resetPasswordForm();
        },
        error: err => alert(err.error?.detail || 'Failed to change password')
      });
  }

  cancelPassword() {
    if (confirm('Cancel password change?')) {
      this.resetPasswordForm();
    }
  }

  resetPasswordForm() {
    this.oldPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.passwordLengthWarning = '';
    this.passwordSpecialCharWarning = '';
    this.showPasswordForm = false;
  }

  /* ================= PROFILE UPDATE ================= */
  saveProfile() {
    // Optionally split fullName into first/middle/last
    const parts = this.fullName.trim().split(' ');
    this.firstName = parts[0] || '';
    this.middleName = parts.length === 3 ? parts[1] : '';
    this.lastName = parts.length > 1 ? parts[parts.length - 1] : '';

    this.adminService.updateSecretaryProfile(
      this.captainId,
      this.firstName,
      this.middleName,
      this.lastName,
      this.username
    ).subscribe({
      next: res => {
        alert(res.message);
        this.loadSecretaryProfile();
      },
      error: err => alert(err.error?.detail || 'Failed to update profile')
    });
  }

  saveMobileNumber() {
    this.adminService.updateOwnContact(this.userId, this.mobileNumber).subscribe({
      next: res => { alert(res.message); this.loadSecretaryProfile(); },
      error: err => alert(err.error?.detail || 'Failed to update contact')
    });
  }

  /* ================= FILE UPLOAD (from hidden input) ================= */
  onFileSelected(event: any) {
    const file = event.target?.files?.[0] ?? null;
    if (!file) return;

    this.selectedFile = file;

    // preview image immediately
    const reader = new FileReader();
    reader.onload = () => {
      this.capturedImage = reader.result as string;
      this.showPreview = true;
      this.stopCamera();
    };
    reader.readAsDataURL(file);
  }

  triggerUploadClick() {
    this.uploadInput.nativeElement.click();
  }

  uploadPhoto() {
    if (!this.selectedFile) return;

    this.adminService.updateOwnPhoto(this.userId, this.selectedFile).subscribe({
      next: res => {
        alert(res.message);
        this.loadSecretaryProfile();
      },
      error: err => alert(err.error?.detail || 'Failed to upload photo')
    });
  }

  /* ================= CAMERA SYSTEM ================= */
  async startCameraMode() {
    this.showPreview = true;
    this.capturedImage = null;
    this.selectedFile = null;

    try {
      this.videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
      this.isCameraOpen = true;

      setTimeout(() => {
        try {
          if (this.videoElement && this.videoElement.nativeElement) {
            this.videoElement.nativeElement.srcObject = this.videoStream;
            this.videoElement.nativeElement.play?.();
          }
        } catch (e) { }
      }, 200);

    } catch (err) {
      console.error('Camera error', err);
      alert('Unable to access camera.');
      this.showPreview = false;
      this.isCameraOpen = false;
      this.videoStream = null;
    }
  }

  takePhoto() {
    try {
      const videoEl = this.videoElement.nativeElement as HTMLVideoElement;
      if (!videoEl || videoEl.videoWidth === 0) {
        alert('Camera not ready yet.');
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = videoEl.videoWidth;
      canvas.height = videoEl.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
        this.capturedImage = canvas.toDataURL('image/png');
      }

      this.stopCamera();
      this.isCameraOpen = false;
    } catch (err) {
      console.error('takePhoto error', err);
    }
  }

  savePhoto() {
    if (!this.capturedImage) {
      alert('No photo to save.');
      return;
    }

    const arr = this.capturedImage.split(',');
    if (arr.length < 2) {
      alert('Invalid image data.');
      return;
    }
    const mimeMatch = arr[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const bstr = atob(arr[1]);
    const u8arr = new Uint8Array(bstr.length);
    for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i);

    const file = new File([u8arr], 'profile.jpg', { type: mime });
    this.selectedFile = file;

    this.adminService.updateOwnPhoto(this.userId, this.selectedFile).subscribe({
      next: res => {
        alert(res.message);
        this.loadSecretaryProfile();
        this.closePhotoModal();
      },
      error: err => alert(err.error?.detail || 'Failed to upload photo')
    });
  }

  stopCamera() {
    try { this.videoStream?.getTracks().forEach(t => t.stop()); } catch (e) { }
    this.videoStream = null;
    this.isCameraOpen = false;
  }

  cancelPreview() {
    this.showPreview = false;
    this.capturedImage = null;
    this.selectedFile = null;
    this.stopCamera();
  }

  cancelPhoto() {
    this.capturedImage = null;
    this.selectedFile = null;
    this.stopCamera();
  }

  closePhotoModal() {
    this.capturedImage = null;
    this.selectedFile = null;
    this.showPreview = false;
    this.stopCamera();
    try { this.photoModal.dismiss(); } catch (e) { }
  }

  openPhotoModal() {
    this.capturedImage = null;
    this.selectedFile = null;
    this.showPreview = false;
    this.isCameraOpen = false;
    this.photoModal.present();
  }

  openEditModal() {
    this.editModal.present();
  }
}
