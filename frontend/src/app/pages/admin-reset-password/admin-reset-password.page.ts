import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  ToastController,
  IonContent,
  IonItem,
  IonInput,
  IonButton,
  IonLabel,
  IonIcon
} from '@ionic/angular/standalone';
import { AdminService } from 'src/app/services/admin.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-admin-reset-password',
  templateUrl: './admin-reset-password.page.html',
  styleUrls: ['./admin-reset-password.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonItem,
    IonInput,
    IonButton,
    IonLabel,
    IonIcon
  ]
})
export class AdminResetPasswordPage implements OnInit {

  newPassword: string = '';
  confirmPassword: string = '';
  userId: number = 0;

  // ✅ Eye toggle flags
  showNewPassword: boolean = false;
  showConfirmPassword: boolean = false;

  // ✅ Password strength
  passwordStrengthMessage: string = '';
  passwordStrengthClass: string = ''; // 'weak' or 'strong'

  constructor(
    private toastController: ToastController,
    private router: Router,
    private adminService: AdminService
  ) {
    const nav = this.router.getCurrentNavigation();
    this.userId = nav?.extras?.state?.['userId'] || 0;
  }

  ngOnInit() {}

  // ✅ Toggle password visibility
  toggleShowNewPassword() {
    this.showNewPassword = !this.showNewPassword;
  }

  toggleShowConfirmPassword() {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  // ✅ Check password strength
  checkPasswordStrength() {
    const pwd = this.newPassword;
    const strongRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@#$%&*]).{8,}$/;

    if (pwd.length === 0) {
      this.passwordStrengthMessage = '';
      this.passwordStrengthClass = '';
    } else if (!strongRegex.test(pwd)) {
      this.passwordStrengthMessage = 'Weak password: minimum 8 characters, include @#$%&*';
      this.passwordStrengthClass = 'weak';
    } else {
      this.passwordStrengthMessage = 'Strong password';
      this.passwordStrengthClass = 'strong';
    }
  }

  async resetPassword() {
    if (!this.newPassword || !this.confirmPassword) {
      this.showToast("⚠️ Please fill in both fields");
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.showToast("❌ Passwords do not match");
      return;
    }

    if (this.passwordStrengthClass !== 'strong') {
      this.showToast("⚠️ Password is not strong enough");
      return;
    }

    try {
      const res: any = await firstValueFrom(
        this.adminService.resetPassword(this.userId, this.newPassword)
      );

      if (res?.message) {
        this.showToast("✅ Password reset successfully");
        this.router.navigate(['/admin-login']);
      }
    } catch (error: any) {
      console.error(error);
      const errorMsg = error?.error?.detail || "❌ Failed to reset password";
      this.showToast(Array.isArray(errorMsg) ? errorMsg[0]?.msg || errorMsg : errorMsg);
    }
  }

  goBack() {
    this.router.navigate(['/admin-forgot-otp'], { state: { userId: this.userId } });
  }

  async showToast(message: string) {
    const toast = await this.toastController.create({
      message,
      duration: 2000,
      position: 'top'
    });
    toast.present();
  }
}
