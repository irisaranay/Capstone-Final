import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonContent,
  ToastController,
  IonItem,
  IonInput,
  IonButton,
  IonIcon
} from '@ionic/angular/standalone';
import { AdminService } from 'src/app/services/admin.service';
import { firstValueFrom } from 'rxjs';

interface AdminForgotPasswordResponse {
  message: string;
  sent_to: string;
  user_id: number;
}

@Component({
  selector: 'app-admin-forgot-password',
  templateUrl: './admin-forgot-password.page.html',
  styleUrls: ['./admin-forgot-password.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonItem,
    IonInput,
    IonButton,
    IonIcon,
    CommonModule,
    FormsModule
  ]
})
export class AdminForgotPasswordPage implements OnInit {

  username: string = '';
  isSubmitting: boolean = false;

  constructor(
    private toastController: ToastController,
    private router: Router,
    private adminService: AdminService
  ) {}

  ngOnInit() {}

  async submit() {
    if (!this.username.trim()) {
      this.showToast("⚠️ Please enter your admin username.");
      return;
    }

    this.isSubmitting = true;

    try {
      const result: AdminForgotPasswordResponse = await firstValueFrom(
        this.adminService.requestAdminReset(this.username.trim())
      );

      if (result?.message) {
        this.showToast(`📩 OTP sent to ${result.sent_to}`);
        this.router.navigate(['/admin-forgot-otp'], { state: { userId: result.user_id } });
      } else {
        this.showToast("❌ Admin username not found.");
      }

    } catch (error: any) {
      console.error(error);
      const errorMsg = error?.error?.detail || "❌ Something went wrong.";
      this.showToast(Array.isArray(errorMsg) ? errorMsg[0]?.msg || errorMsg : errorMsg);

    } finally {
      this.isSubmitting = false;
    }
  }

  goBackToLogin() {
    this.router.navigate(['/admin-login']);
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
