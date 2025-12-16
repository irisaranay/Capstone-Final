import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, IonicModule } from '@ionic/angular';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RegistrationService } from 'src/app/services/registration.service';
import { Storage } from '@ionic/storage-angular';

@Component({
  selector: 'app-admin-login',
  templateUrl: './admin-login.page.html',
  styleUrls: ['./admin-login.page.scss'],
  standalone: true,
  imports: [IonicModule, FormsModule, CommonModule],
})
export class AdminLoginPage implements OnInit {
  username: string = '';
  password: string = '';
  rememberMe: boolean = false;
  showPassword: boolean = false;
  passwordFocused = false;

  constructor(
    private router: Router,
    private registrationService: RegistrationService,
    private toastController: ToastController,
    private storage: Storage
  ) {}

  async ngOnInit() {
    await this.storage.create();

    // Load saved credentials if "Remember Me" was checked
    const savedUsername = await this.storage.get('savedUsername');
    const savedPassword = await this.storage.get('savedPassword');
    const savedRemember = await this.storage.get('rememberMe');

    if (savedRemember === true && savedUsername && savedPassword) {
      this.username = savedUsername;
      this.password = savedPassword;
      this.rememberMe = true;
    }
  }

  // 🕒 Dynamic Welcome Message for left panel
  getWelcomeMessage(): string {
    const hours = new Date().getHours();
    if (hours < 12) return 'Good Morning!';
    if (hours < 18) return 'Good Afternoon!';
    return 'Good Evening!';
  }

  getWelcomeDescription(): string {
    return 'Connect with your barangay easily — request documents, stay updated, and access local services in one app.';
  }

  // LOGIN USING USERNAME
  async login() {
    if (!navigator.onLine) {
      this.presentToast('⚠️ Internet required to log in.', 'warning');
      return;
    }

    if (!this.username || !this.password) {
      this.presentToast('⚠️ Please enter your username and password.', 'warning');
      return;
    }

    const user = await this.registrationService.loginWithUsername(
      this.username.trim(),
      this.password
    );

    if (user) {
  this.presentToast('Login successful!', 'success');

  // ✅ Store token in localStorage for AuthGuard (needed for routing)
  localStorage.setItem('userToken', user.token);
  localStorage.setItem('userRole', user.role); // Add this

  // ✅ Still store in Ionic Storage for your "Remember Me" and other features
  await this.storage.set('userToken', user.token);

  if (this.rememberMe) {
    await this.storage.set('savedUsername', this.username.trim());
    await this.storage.set('savedPassword', this.password);
    await this.storage.set('rememberMe', true);
  } else {
    await this.storage.remove('savedUsername');
    await this.storage.remove('savedPassword');
    await this.storage.set('rememberMe', false);
  }

  this.registrationService.setCurrentUser(user);

  // ✅ Routing based on role
  switch (user.role) {
    case 'secretary':
      this.router.navigate(['/secretary-dashboard']);
      break;
    case 'captain':
      this.router.navigate(['/captain-dashboard']);
      break;
    case 'bhw' :
      this.router.navigate(['/bhw']);
      break;
    case 'resident' :
      this.router.navigate(['/resident-dashboard']);
      break;
  }
}
 else {
      this.presentToast('❌ Invalid username or password.', 'danger');
    }
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  goToForgotPassword() {
    this.router.navigate(['/admin-forgot-password']);
  }

  async presentToast(message: string, color: string) {
    const toast = await this.toastController.create({
      message,
      duration: 2500,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
