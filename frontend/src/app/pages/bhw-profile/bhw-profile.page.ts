import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import {
  ModalController,
} from '@ionic/angular/standalone';
import { UserService, User } from 'src/app/services/user.service';
import { AdminService } from 'src/app/services/admin.service';

@Component({
  selector: 'app-bhw-profile',
  templateUrl: './bhw-profile.page.html',
  styleUrls: ['./bhw-profile.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonicModule
  ]
})
export class BhwProfilePage implements OnInit {

  profile: any = null;
  age!: number;
  isEditing = false;
  originalProfile: any = null;

  constructor(
    private modalCtrl: ModalController,
    private userService: UserService,
    private adminService: AdminService
  ) {}

  ngOnInit() {
    this.loadLoggedInBhw();
  }

  // ✅ LOAD LOGGED-IN BHW
   loadLoggedInBhw() {
    // Replace this.bhwId with the ID you got from login
    const bhwId = 44; // Example: user id from login

    this.userService.getUserById(bhwId).subscribe({
      next: (user) => {
        this.profile = user;
        this.age = this.calculateAge(user.dob);
        console.log('✅ BHW profile loaded:', user);
      },
      error: (err) => {
        console.error('❌ Failed to load BHW profile:', err);
      }
    });
  }

  closeModal() {
    this.modalCtrl.dismiss();
  }

  // ✅ AGE CALCULATION
  calculateAge(dob: string): number {
    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }
  editProfile() {
  this.isEditing = true;
}

saveProfile() {
  if (!this.profile) return;
  
  this.adminService.updateOwnProfile(
    this.profile.id,
    this.profile.first_name,
    this.profile.middle_name,
    this.profile.last_name,
    this.profile.username || this.profile.contact || 'user_' + this.profile.id,
    this.profile.contact
  ).subscribe({
    next: (res: any) => {
      alert(res.message || 'Profile updated successfully!');
      
      // Refresh profile from DB using userService
      this.userService.getUserById(this.profile.id).subscribe({
        next: (updatedUser: any) => {
          this.profile = updatedUser;
          this.age = this.calculateAge(this.profile.dob);
          this.isEditing = false;
          console.log('🔄 Frontend refreshed with DB values:', this.profile);
        },
        error: (err: any) => console.error('❌ Failed to refresh profile from DB', err)
      });
    },
    error: (err: any) => {
      console.error('❌ Failed to save profile', err);
      alert(err.error.detail || 'Failed to update profile');
    }
  });
}

cancelEdit() {
  this.isEditing = false;
}


}
