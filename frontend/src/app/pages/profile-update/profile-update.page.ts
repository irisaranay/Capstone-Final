import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ToastController,
  IonContent,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardSubtitle,
  IonCardContent,
  IonButton,
  IonText,
  IonSpinner
} from '@ionic/angular/standalone';
import { ProfileUpdateService, ProfileUpdateResponse } from 'src/app/services/profile_update.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-profile-update',
  templateUrl: './profile-update.page.html',
  styleUrls: ['./profile-update.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonButton,
    IonText,
    IonSpinner
  ]
})
export class ProfileUpdatePage implements OnInit {

  pendingUpdates: ProfileUpdateResponse[] = [];
  loading = false;

  constructor(
    private profileUpdateService: ProfileUpdateService,
    private toastCtrl: ToastController
  ) { }

  ngOnInit() {
    this.loadPendingUpdates();
  }

  // Ensure proper base64 formatting for images
  cleanBase64(image: string | null | undefined): string | null {
    if (!image) return null;
    return image.startsWith('data:image') ? image : 'data:image/jpeg;base64,' + image;
  }

  async loadPendingUpdates() {
    this.loading = true;
    this.pendingUpdates = [];

    try {
      const res = await firstValueFrom(this.profileUpdateService.getPendingUpdates());
      const mapped: ProfileUpdateResponse[] = [];

      for (const update of res) {
        // Fetch current resident info
        const resident: any = await firstValueFrom(
          this.profileUpdateService.getResidentById(update.user_id)
        );

        // Old / current info
        update.applied_updates = {
          first_name: resident.first_name,
          middle_name: resident.middle_name,
          last_name: resident.last_name,
          civil_status: resident.civil_status,
          dob: resident.dob,
          gender: resident.gender,
          photo: this.cleanBase64(resident.photo),
          contact: resident.contact
        };

        // Pending / new info
        const newU = update.pending_updates;
        update.pending_updates = {
          first_name: newU['firstName'],
          middle_name: newU['middleName'],
          last_name: newU['lastName'],
          civil_status: newU['civilStatus'],
          dob: newU['dob'],
          gender: newU['gender'],
          photo: this.cleanBase64(newU['photo']),
          contact: newU['contact']
        };

        mapped.push(update);
      }

      this.pendingUpdates = mapped;
    } catch (err) {
      console.error(err);
      const toast = await this.toastCtrl.create({
        message: 'Failed to load updates.',
        duration: 2000,
        color: 'danger'
      });
      await toast.present();
    } finally {
      this.loading = false;
    }
  }

  // Approve or reject request
  async reviewUpdate(userId: number, approve: boolean) {
  try {
    await firstValueFrom(this.profileUpdateService.reviewUpdate(userId, approve));
    const toast = await this.toastCtrl.create({
      message: approve ? 'Request approved!' : 'Request rejected!',
      duration: 2000,
      color: approve ? 'success' : 'warning'
    });
    await toast.present();

    // Reload pending updates
    await this.loadPendingUpdates();
  } catch (err) {
    console.error(err);
    const toast = await this.toastCtrl.create({
      message: 'Failed to review request.',
      duration: 2000,
      color: 'danger'
    });
    await toast.present();
  }
}

  getFullName(update: ProfileUpdateResponse): string {
    const u = update.pending_updates;
    return `${u['first_name'] || ''} ${u['middle_name'] || ''} ${u['last_name'] || ''}`.trim();
  }
}
