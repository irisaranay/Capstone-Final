import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ModalController,
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonButtons,
  IonButton,
  IonInput,
  IonItem,
  IonLabel,
  IonIcon
} from '@ionic/angular/standalone';

@Component({
  selector: 'app-bhw-password',
  templateUrl: './bhw-password.page.html',
  styleUrls: ['./bhw-password.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonButtons,
    IonButton,
    IonInput,
    IonItem,
    IonLabel,
    IonIcon
  ]
})
export class BhwPasswordPage implements OnInit {

  currentPassword: string = '';
  newPassword: string = '';
  confirmPassword: string = '';

  showCurrent: boolean = false;
  showNew: boolean = false;
  showConfirm: boolean = false;

  validationMessage: string = ''; // <-- inline validation message

  private specialCharRegex = /[@#$%&*]/;

  constructor(private modalCtrl: ModalController) {}

  ngOnInit() {}

  closeModal() {
    this.modalCtrl.dismiss();
  }

  updatePassword() {
    const current = this.currentPassword.trim();
    const newPass = this.newPassword.trim();
    const confirm = this.confirmPassword.trim();

    // Reset validation message
    this.validationMessage = '';

    if (!current || !newPass || !confirm) {
      this.validationMessage = 'All fields are required.';
      return;
    }

    if (newPass.length < 8) {
      this.validationMessage = 'Password must be at least 8 characters.';
      return;
    }

    if (!this.specialCharRegex.test(newPass)) {
      this.validationMessage = 'Password must contain at least one special character (@#$%&*).';
      return;
    }

    if (newPass !== confirm) {
      this.validationMessage = 'New Password and Confirm Password do not match.';
      return;
    }

    console.log('Password updated successfully!');
    this.closeModal();
  }

  toggleCurrentPassword() { this.showCurrent = !this.showCurrent; }
  toggleNewPassword() { this.showNew = !this.showNew; }
  toggleConfirmPassword() { this.showConfirm = !this.showConfirm; }
}
