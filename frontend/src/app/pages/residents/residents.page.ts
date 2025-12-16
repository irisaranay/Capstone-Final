import { Component, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { ResidentProfilePage } from '../resident-profile/resident-profile.page';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import {
  IonContent,
  IonSpinner,
  IonButton,
  IonIcon
} from '@ionic/angular/standalone';
import { ResidentService } from '../../services/resident.service';
import { DocumentRequestService, DocumentRequestPayload, RequestStatus } from '../../services/document-request.service';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from 'src/app/services/notification.service';
import { UserService } from 'src/app/services/user.service';
import { ChangeDetectorRef } from '@angular/core';

@Component({
  selector: 'app-residents',
  templateUrl: './residents.page.html',
  styleUrls: ['./residents.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    // ✅ Specific standalone Ionic components
    IonContent,
    IonSpinner,
    IonButton,
    IonIcon
  ]
})
export class ResidentsPage implements OnInit {
  selectedRequestForTemplate: DocumentRequestPayload | null = null;
  isSidebarCollapsed = false;
  showNotifications = false;
  notificationCount = 0;

  notifications: {
    id?: number;
    title: string;
    message: string;
    timestamp: Date;
    is_read?: boolean;
    userPhoto?: string;
    type?: string;
  }[] = [];

  previousNotifications: any[] = [];
  
  loadingResidents = true;
  residents: any[] = [];
  randomOrder: any[] = []; // ✅ Add this line
  filterSearch = '';
  today = new Date();
  sortOption = 'az';
  genderFilter = 'all';
  purokFilter = 'all';
  pageSize = 10;

  rowsPerPage: number | 'All' = 10;   // default rows per page
rowsOptions = [5, 10, 25, 'All'];
currentPage = 1;                    // start from page 1

  constructor(
    private router: Router,
    private residentService: ResidentService,
    private modalCtrl: ModalController,
    private alertController: AlertController,
    private requestService: DocumentRequestService,
    private notificationService: NotificationService,
    private userService: UserService,
    private cd: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    setInterval(() => (this.today = new Date()), 1000);
    await this.loadApprovedResidents();
    await this.loadNotifications();
  }

  async loadApprovedResidents() {
  try {
    this.loadingResidents = true;
    const data = await this.residentService.getApprovedResidents();

    this.residents = data
      // ✅ Only include users with role "resident"
      .filter((user: any) => (user.role || 'resident').toLowerCase() === 'resident')
      .map((user: any) => {
        let formattedDOB = 'N/A';
        if (user.dob) {
          const dateObj = new Date(user.dob);
          formattedDOB = dateObj.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          });
        }

        return {
        id: user.id,
        firstName: user.first_name?.trim() || '',
        lastName: user.last_name?.trim() || '',
        name: `${user.last_name}, ${user.first_name} ${user.middle_name || ''}`.trim(),
        gender: user.gender || 'N/A',
        purok: user.purok || 'N/A',
        role: user.role || 'resident',
        birthDate: formattedDOB,
        place_of_birth: user.place_of_birth,
        civilStatus: user.civil_status,
        contactNumber: user.contact || 'N/A',
        photo: user.photo || null
      };

      });

    console.log('✅ Approved Residents:', this.residents);
  } catch (err) {
    console.error('❌ Failed to fetch residents:', err);
  } finally {
    this.loadingResidents = false;
  }
}

  get filteredResidents() {
  let filtered = [...this.residents];

  // ✅ ALWAYS sort by LAST NAME then FIRST NAME
  filtered.sort((a, b) => {
    const last = a.lastName.localeCompare(b.lastName, 'en', { sensitivity: 'base' });
    if (last !== 0) return last;

    return a.firstName.localeCompare(b.firstName, 'en', { sensitivity: 'base' });
  });

  // 🔍 Search
  if (this.filterSearch.trim() !== '') {
    const search = this.filterSearch.toLowerCase();
    filtered = filtered.filter(r =>
      r.name.toLowerCase().includes(search)
    );
  }

  // 🚻 Gender
  if (this.genderFilter !== 'all') {
    filtered = filtered.filter(r =>
      r.gender.toLowerCase().trim() === this.genderFilter.toLowerCase().trim()
    );
  }

  // 🏘️ Purok
  if (this.purokFilter !== 'all') {
    const text = this.purokFilter.toLowerCase().trim();
    filtered = filtered.filter(r =>
      r.purok.toLowerCase().includes(text)
    );
  }

  return filtered;
}

/** ============================
   *  NOTIFICATIONS
   *  ============================ */
  async loadNotifications() {
  }

  convertPhoto(b64: string) {
    return `data:image/png;base64,${b64}`;
  }

  async handleNotificationClick(notif: any) {
    if (notif.id && !notif.is_read) {
      await firstValueFrom(this.notificationService.markAsRead(notif.id));
      notif.is_read = true;
      this.loadNotifications();
    }

    if (notif.type === 'user_registration') {
      this.router.navigate(['/user-registration']);
    } else if (notif.type === 'user_request') {
      this.router.navigate(['/user-request'], { queryParams: { id: notif.id || '' } });
    }
  }

  toggleNotifications() {
    this.showNotifications = !this.showNotifications;
    if (this.showNotifications) this.cd.detectChanges();
  }

  // ========== Sidebar & Navbar ==========
  toggleSidebar() { this.isSidebarCollapsed = !this.isSidebarCollapsed; }
  navigateTo(path: string) { this.router.navigate(['/' + path]); }
  async logout() {
    const alert = await this.alertController.create({
      header: 'Logout',
      message: 'Are you sure you want to logout?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Logout',
          handler: () => {
            localStorage.clear();
            this.router.navigate(['/splash']).then(() => {
              setTimeout(() => this.router.navigate(['/admin-login']), 1500);
            });
          }
        }
      ]
    });
    await alert.present();
  }

  // ========== Resident Actions ==========
async viewResident(resident: any) {
  const modal = await this.modalCtrl.create({
    component: ResidentProfilePage,
    componentProps: { resident },
    cssClass: 'resident-profile-modal',
    backdropDismiss: false
  });

  // Attach event listener for when the modal is presented
  modal.addEventListener('ionModalDidPresent', () => {
    const modalEl = document.querySelector('ion-modal:last-of-type') as any;
    if (modalEl) {
      const wrapper = modalEl.shadowRoot.querySelector('.modal-wrapper');
      if (wrapper) {
        wrapper.style.width = '90%';        // desired width
        wrapper.style.maxWidth = '1200px';  // optional max width
        wrapper.style.margin = '0 auto';    // center horizontally
        wrapper.style.height = '90%';       // optional height
      }
    }
  });

  await modal.present();
}
openMasterlist() {
    this.router.navigate(['/masterlist']); // <-- Replace with your actual masterlist route
  }

  get paginatedResidents(): any[] {
    if (!this.filteredResidents || this.filteredResidents.length === 0) return [];

    if (this.rowsPerPage === 'All') {
      return this.filteredResidents;
    }

    const startIndex = (this.currentPage - 1) * (this.rowsPerPage as number);
    const endIndex = startIndex + (this.rowsPerPage as number);
    return this.filteredResidents.slice(startIndex, endIndex);
  }

get totalPages(): number {
    if (this.rowsPerPage === 'All') return 1;
    return Math.ceil(this.filteredResidents.length / (this.rowsPerPage as number));
  }

  get startItem(): number {
    if (this.filteredResidents.length === 0) return 0;
    if (this.rowsPerPage === 'All') return 1;
    return (this.currentPage - 1) * (this.rowsPerPage as number) + 1;
  }

  get endItem(): number {
    if (this.rowsPerPage === 'All') return this.filteredResidents.length;
    const end = this.currentPage * (this.rowsPerPage as number);
    return end > this.filteredResidents.length ? this.filteredResidents.length : end;
  }

  get pagedResidents(): any[] {
    if (!this.filteredResidents || this.filteredResidents.length === 0) return [];

    if (this.rowsPerPage === 'All') {
      return this.filteredResidents;
    }

    const startIndex = (this.currentPage - 1) * (this.rowsPerPage as number);
    const endIndex = startIndex + (this.rowsPerPage as number);
    return this.filteredResidents.slice(startIndex, endIndex);
  }

  updatePagination() {
  if (this.rowsPerPage === 'All') {
    this.currentPage = 1;
  } else {
    const totalPages = this.totalPages;
    if (this.currentPage > totalPages) {
      this.currentPage = totalPages || 1;
    }
  }

  this.cd.detectChanges(); // ✅ make sure pagedRequests updates visually
}

  nextPage() {
    if (this.rowsPerPage !== 'All' && this.currentPage < this.totalPages) {
      this.currentPage++;
    }
  }

  prevPage() {
    if (this.rowsPerPage !== 'All' && this.currentPage > 1) {
      this.currentPage--;
    }
  }


}