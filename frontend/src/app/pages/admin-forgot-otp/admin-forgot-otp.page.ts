import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import {
  ToastController,
  IonContent,
  IonInput,
  IonButton,
  IonIcon   // ✅ ADDED
} from '@ionic/angular/standalone';

import { AdminService } from 'src/app/services/admin.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-admin-forgot-otp',
  templateUrl: './admin-forgot-otp.page.html',
  styleUrls: ['./admin-forgot-otp.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonInput,
    IonButton,
    IonIcon      // ✅ ADDED HERE
  ]
})
export class AdminForgotOtpPage implements OnInit {

  otpBoxes: string[] = ['', '', '', '', '', '']; // 6 OTP boxes
  userId: number = 0;
  lastTypedIndex: number | null = null;

  constructor(
    private toastController: ToastController,
    private router: Router,
    private adminService: AdminService
  ) {
    const nav = this.router.getCurrentNavigation();
    this.userId = nav?.extras?.state?.['userId'] || 0;
  }

  ngOnInit() {}

  get otp() {
    return this.otpBoxes.join('');
  }

  onOtpInput(event: any, index: number) {
  const inputEl = event.target;
  let value = (inputEl.value || '').replace(/[^0-9]/g, '').charAt(0);

  // Update array
  this.otpBoxes[index] = value;

  // Set input value directly (prevents double rendering)
  inputEl.value = value;

  const inputs = document.querySelectorAll('.otp-input');

  // Move to next box automatically
  if (value && index < this.otpBoxes.length - 1) {
    (inputs[index + 1] as any).setFocus();
  }

  // Move back on backspace
  if (!value && index > 0) {
    (inputs[index - 1] as any).setFocus();
  }
}

  async submitOtp() {
    if (this.otp.length !== 6) {
      this.showToast("⚠️ Enter a valid 6-digit OTP");
      return;
    }

    try {
      const res: any = await firstValueFrom(
        this.adminService.verifyOtp(this.userId, this.otp)
      );

      if (res?.message) {
        this.showToast("✅ OTP verified successfully");
        this.router.navigate(
          ['/admin-reset-password'],
          { state: { userId: this.userId } }
        );
      }
    } catch (error: any) {
      console.error(error);
      const errorMsg =
        error?.error?.detail || "❌ OTP verification failed";
      this.showToast(
        Array.isArray(errorMsg)
          ? errorMsg[0]?.msg || errorMsg
          : errorMsg
      );
    }
  }

  goBack() {
    this.router.navigate(['/admin-forgot-password']);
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
