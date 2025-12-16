import { Component, OnInit, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalController, IonContent, IonIcon, IonSpinner, IonButton,
  IonItem,
  IonLabel,
  IonSelect,
  IonSelectOption } from '@ionic/angular/standalone'; // ✅ add IonSpinner
import { ResidentService } from '../../services/resident.service';

@Component({
  selector: 'app-resident-profile',
  templateUrl: './resident-profile.page.html',
  styleUrls: ['./resident-profile.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonIcon,
    IonSpinner, // ✅ add here
    CommonModule,
    FormsModule,
    IonButton,
    IonItem,
    IonLabel,
    IonSelect,
    IonSelectOption
  ]
})
export class ResidentProfilePage implements OnInit {
  @Input() resident: any;

  selectedActivity: string = 'request';
  requests: any[] = [];
  historyRequests: any[] = [];
  loading: boolean = false;
  isEditing: boolean = false;

  // ✅ New: state for expand/collapse of activity log
  isExpanded: boolean = false;

  // ✅ New: list of other residents
  otherResidents: any[] = [
    { name: 'Juan Dela Cruz', photo: 'assets/resident1.jpg' },
    { name: 'Maria Santos', photo: 'assets/resident2.jpg' },
    { name: 'Pedro Reyes', photo: 'assets/resident3.jpg' },
    { name: 'Ana Lopez', photo: '' }, // fallback to default avatar
    // add more as needed
  ];

  constructor(
    private modalCtrl: ModalController,
    private residentService: ResidentService
  ) {}

  ngOnInit(): void {
    if (this.resident?.contactNumber) {
      this.loadDocumentRequests(this.resident.contactNumber);
    }
  }

  toggleEdit() {
    this.isEditing = !this.isEditing;
  }

  photoPreview: string | null = null; // store photo to preview
showPhotoPreview: boolean = false;  // toggle for ngIf

openPhotoPreview(photo: string) {
  this.photoPreview = photo;
  this.showPhotoPreview = true;
}

closePhotoPreview() {
  this.showPhotoPreview = false;
  this.photoPreview = null;
}

  saveChanges() {
  if (!this.resident || !this.resident.id) return;

  const residentId = this.resident.id;

  // Only include fields that have a value
  const updateData: any = {};

  if (this.resident.firstName) updateData.first_name = this.resident.firstName;
  if (this.resident.middleName) updateData.middle_name = this.resident.middleName;
  if (this.resident.lastName) updateData.last_name = this.resident.lastName;
  if (this.resident.dob) updateData.dob = this.resident.dob; // ISO string
  if (this.resident.gender) updateData.gender = this.resident.gender;
  if (this.resident.civilStatus) updateData.civil_status = this.resident.civilStatus;
  if (this.resident.purok) updateData.purok = this.resident.purok;
  if (this.resident.barangay) updateData.barangay = this.resident.barangay;
  if (this.resident.city) updateData.city = this.resident.city;
  if (this.resident.province) updateData.province = this.resident.province;
  if (this.resident.postalCode) updateData.postal_code = this.resident.postalCode;

  this.residentService.updateResident(residentId, updateData).subscribe({
    next: (res) => {
      console.log("✅ Resident updated:", res);
      alert("Profile updated successfully!");
      this.isEditing = false; // optional: exit edit mode
    },
    error: (err) => {
      console.error("❌ Error updating resident:", err);
      alert("Failed to update profile. Check console for details.");
    }
  });
}

  async loadDocumentRequests(contact: string) {
    try {
      this.loading = true;
      const data: any[] = await this.residentService.getResidentDocumentRequests(contact);
      console.log('✅ All document requests:', data);

      // Sort newest first
      const sorted = data.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      // Show only 5 recent requests in "Request" tab
      this.requests = sorted.slice(0, 5);

      // Older requests or completed/past requests go to "History Request"
      this.historyRequests = sorted.slice(5).concat(sorted.filter(r => r.status?.toLowerCase() !== 'pending'));

    } catch (error) {
      console.error('❌ Error loading document requests:', error);
    } finally {
      this.loading = false;
    }
  }

  selectActivity(tab: string) {
    this.selectedActivity = tab;
  }

  closeModal() {
    this.modalCtrl.dismiss();
  }

  getRoleLabel(role: string): string {
    if (!role) return 'Resident';
    switch (role.toLowerCase()) {
      case 'captain': return 'Barangay Captain';
      case 'secretary': return 'Barangay Secretary';
      case 'resident': return 'Resident';
      default: return role.charAt(0).toUpperCase() + role.slice(1);
    }
  }

  async viewResident(resident: any) {
    const modal = await this.modalCtrl.create({
      component: ResidentProfilePage,
      componentProps: { resident },
      cssClass: 'resident-profile-modal', // custom wide class
      backdropDismiss: true,
    });
    await modal.present();
  }

  // ✅ Toggle expanded/collapsed activity log for each request
  toggleItemExpansion(item: any) {
    item.isExpanded = !item.isExpanded;
  }
}
