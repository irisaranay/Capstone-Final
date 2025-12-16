import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { RegistrationService } from 'src/app/services/registration.service';
import { UserService } from 'src/app/services/user.service';
import { Capacitor } from '@capacitor/core';

@Component({
  selector: 'app-splash',
  templateUrl: './splash.page.html',
  styleUrls: ['./splash.page.scss'],
  standalone: true,
  imports: [IonContent, CommonModule, FormsModule]
})
export class SplashPage implements OnInit {
  isExiting = false;
  expandLogo = false;

  constructor(
    private router: Router,
    private registrationService: RegistrationService,
    private userService: UserService
  ) {}

  async ngOnInit() {
    this.expandLogo = true;

    // Initialize database (keep existing functionality)
    await this.registrationService.initDatabase();

    // Check auto-login (keep existing)
    if (this.registrationService.checkAutoLogin) {
      await this.registrationService.checkAutoLogin();
    }

    // Wait for logo animation (2s)
    await new Promise(res => setTimeout(res, 2000));

    this.isExiting = true;

    // Wait for fade-out animation (0.8s)
    await new Promise(res => setTimeout(res, 800));

    // Check if a user is logged in
    const resident = this.registrationService.getCurrentUser();

    // Detect if running on Android/iOS or web
    const isMobile = Capacitor.isNativePlatform();

    if (resident) {
      // If user already logged in → go to dashboard
      this.router.navigateByUrl('/resident-dashboard');
    } else {
      // No logged in user → decide which login page
      if (isMobile) {
        this.router.navigateByUrl('/login'); // resident login (for Android)
      } else {
        this.router.navigateByUrl('/admin-login'); // admin login (for web/ionic serve)
      }
    }
  }
}