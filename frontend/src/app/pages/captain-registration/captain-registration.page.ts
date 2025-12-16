import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, firstValueFrom } from 'rxjs';
import { AlertController } from '@ionic/angular';
import { 
  IonContent, IonIcon, IonButton, IonModal, 
  IonCheckbox, IonInput, IonItem, IonLabel, IonSpinner
} from '@ionic/angular/standalone';

import { IndexedDBService } from '../../services/indexed-db.service';
import { UserService, User } from '../../services/user.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ResidentService } from 'src/app/services/resident.service';
import { MasterlistResidentService, Resident } from 'src/app/services/master_list.service';
import { StorageService } from 'src/app/services/storage.service';

@Component({
  selector: 'app-captain-registration',
  templateUrl: './captain-registration.page.html',
  styleUrls: ['./captain-registration.page.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonContent, IonIcon,
    IonButton, IonModal, IonCheckbox, IonInput, IonItem, IonLabel,
    IonSpinner
  ]
})

export class CaptainRegistrationPage implements OnInit {
  searchName: string = '';
nameSuggestions: string[] = [];
allResidents: any[] = [];
allMasterlist: any[] = [];
filteredMasterlist: any[] = [];
filterSearch = "";
searchPurok: string = '';
purokList: string[] = [];
searchBirthdate: string = '';
searchGender: string = '';
showUserModal = false;
selectedUser: any = null;
currentUserId: number | null = null;  // ✅ FIXED

  // ======== USER DATA =========
  users: User[] = [];
  today: Date = new Date();
  selectedStatus: string = 'All';
  searchText: string = '';
  selectedId: number | null = null;
  loadingUsers = true;

   // ======== PAGINATION =========
  currentPage = 1;
  rowsPerPage: number | string = 10; // 'All' option supported
  rowsOptions: (number | string)[] = [5, 10, 25, 50, 'All'];

  // ======== SIDEBAR =========
  isSidebarCollapsed = false;
  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  // ======== REJECTION MODAL =========
  showRejectModal = false;
  selectedRejectUserId: number | null = null;
  rejectionReasons = {
    noID: false,
    blurryPhoto: false,
    wrongZone: false,
    duplicate: false,
    notFound: false,
    other: ''
  };

  // ===================== APPROVAL MODAL =====================
showApproveModal = false;
selectedApproveUser: any = null;

// Open Approve Modal
openApproveModal(user: any) {
  this.selectedApproveUser = user;
  this.showApproveModal = true;
}

// Confirm Approval
async confirmApprove() {
  if (this.selectedApproveUser) {
    this.userService.updateUserStatus(this.selectedApproveUser.id, 'Approved')
      .subscribe({
        next: async () => {
          // Update the selectedUser in the user modal if open
          if (this.selectedUser && this.selectedUser.id === this.selectedApproveUser.id) {
            this.selectedUser.status = 'Approved';
          }

          // Optionally update users array to reflect change in table/list
          const userIndex = this.users.findIndex(u => u.id === this.selectedApproveUser.id);
          if (userIndex > -1) {
            this.users[userIndex].status = 'Approved';
          }

          // Close approve modal
          this.showApproveModal = false;
          this.showUserModal = false;
          this.selectedApproveUser = null;

          // Show success toast
          await this.presentToast('User approved successfully!', 'success');
        },
        error:async (err) => {
          console.error(err);
          await this.presentToast('Failed to approve user.', 'danger');
        }
      });
  }
}

// Cancel Approval Modal
cancelApprove() {
  this.showApproveModal = false;
  this.selectedApproveUser = null;
}

// ===================== TOAST NOTIFICATION =====================
toastMessage: string = '';
showToast: boolean = false;
toastColor: 'success' | 'danger' | 'medium' = 'success';

async presentToast(message: string, color: 'success' | 'danger' | 'medium' = 'success') {
  this.toastMessage = message;
  this.toastColor = color;
  this.showToast = true;

  return new Promise<void>((resolve) => {
    setTimeout(() => {
      this.showToast = false;
      resolve();
    }, 2500);
  });
}

  // ======== NOTIFICATIONS =========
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
  notificationCount = 0;
  showNotifications = false;
  private notificationInterval?: any;

  constructor(
    private router: Router,
    private alertController: AlertController,
    private userService: UserService,
    private notificationService: NotificationService,
    private idb: IndexedDBService,
    private cd: ChangeDetectorRef,
    private residentService: ResidentService,
    private masterlistService: MasterlistResidentService,
    private storageService: StorageService,
  ) {}

  async ngOnInit() {
  setInterval(() => { this.today = new Date(); }, 1000);

  const tokenData = localStorage.getItem('user');
  if (tokenData) {
    const user = JSON.parse(tokenData);
    this.currentUserId = user.id; // or user.userId based on your backend
  }

  this.loadUsers();
  this.loadNotifications();
  this.loadMasterlistResidents();
}

filterMasterlist() {
  const term = this.fullName.toLowerCase().trim();
  if (!term) {
    this.filteredMasterlist = []; // hide list if input cleared
    return;
  }

  this.filteredMasterlist = this.allMasterlist.filter(item => {
    const fullName = `${item.first_name} ${item.middle_name || ''} ${item.last_name}`
      .replace(/\s+/g, ' ')
      .toLowerCase();
    return fullName.includes(term) ||
           item.contact?.toLowerCase().includes(term) ||
           item.purok?.toLowerCase().includes(term);
  });
}

async loadMasterlistResidents() {
  const userId = 1; // hardcoded secretary id
  try {
    this.masterlistService.getMasterlistResidents('', '', '', userId)
      .subscribe({
        next: (data: any[]) => {
          this.allMasterlist = data;  // keep full list
          
        },
        error: (err) => console.error('Error loading masterlist', err)
      });
  } catch (err) {
    console.error('Unexpected error:', err);
  }
}


// Add inside UserRegistrationPage class

selectMasterlistResident(resident: any) {
  // Set selectedUserPreview to show details
  this.selectedUserPreview = { ...resident };
  
  // Optional: you can also copy the name to the search input
  this.fullName = `${resident.first_name} ${resident.middle_name || ''} ${resident.last_name}`;
  
  // Optional: clear filtered list after selecting
  this.filteredMasterlist = [];
}

  /** ===========================
   *  USERS LOGIC
   *  =========================== */
  loadUsers() {
    this.loadingUsers = true;
    this.userService.getUsers()
      .pipe(
        catchError(async (err) => {
          console.error('Error loading users, loading from IndexedDB...', err);
          const offlineUsers = await this.idb.getAllUsers();
          return offlineUsers;
        })
      )
      .subscribe((data: User[]) => {
        this.users = data.map(user => {
  const formattedDOB = user.dob 
    ? new Date(user.dob).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long', // full month name
        day: 'numeric'
      })
    : 'N/A';

  return { 
    ...user, 
    dob: formattedDOB 
  };
});

        this.currentPage = 1; // reset pagination
        this.updatePagination();
        setTimeout(() => (this.loadingUsers = false), 700);
      });
  }

  approveUser(id: number) {
    this.userService.updateUserStatus(id, 'Approved')
      .subscribe(() => this.loadUsers());
  }

  openRejectModal(id: number) {
    this.selectedRejectUserId = id;
    this.rejectionReasons = {
      noID: false,
      blurryPhoto: false,
      wrongZone: false,
      duplicate: false,
      notFound: false,
      other: ''
    };
    this.showRejectModal = true;
  }

  confirmReject() {
    if (this.selectedRejectUserId !== null) {
      const reason = Object.entries(this.rejectionReasons)
        .filter(([key, val]) => val && key !== 'other')
        .map(([key]) => key)
        .concat(this.rejectionReasons.other ? [this.rejectionReasons.other] : [])
        .join(', ');

      console.log('Reject reason:', reason);

      this.userService.updateUserStatus(this.selectedRejectUserId, 'Rejected')
        .subscribe(() => {
          this.loadUsers();
          this.showRejectModal = false;
          this.showUserModal = false;
          this.selectedRejectUserId = null;
        });
    }
  }

  cancelReject() {
    this.showRejectModal = false;
    this.selectedRejectUserId = null;
  }

  reReview(id: number) {
    this.userService.updateUserStatus(id, 'Pending')
      .subscribe(() => this.loadUsers());
  }


  // ======== FILTERED & PAGED USERS =========
get filteredUsersList(): User[] {
  return this.users.filter(user => {
    // Only show Pending users
    const matchesStatus = (user.status || 'Pending') === 'Pending';

    // Name search
    const matchesSearch =
      (user.first_name + ' ' + user.last_name)
        .toLowerCase()
        .includes(this.searchText.toLowerCase());

    // Purok filter
    const matchesPurok =
      !this.searchPurok || user.purok === this.searchPurok;

    // Gender filter
    const matchesGender =
      !this.searchGender || user.gender === this.searchGender;

    return matchesStatus && matchesSearch && matchesPurok && matchesGender;
  });
}

  get paginatedUsers(): User[] {
    if (this.rowsPerPage === 'All') return this.filteredUsersList;
    const startIndex = (this.currentPage - 1) * (this.rowsPerPage as number);
    const endIndex = startIndex + (this.rowsPerPage as number);
    return this.filteredUsersList.slice(startIndex, endIndex);
  }

  get totalPages(): number {
    if (this.rowsPerPage === 'All') return 1;
    return Math.ceil(this.filteredUsersList.length / (this.rowsPerPage as number));
  }

  get startItem(): number {
    if (this.filteredUsersList.length === 0) return 0;
    return this.rowsPerPage === 'All' ? 1 : (this.currentPage - 1) * (this.rowsPerPage as number) + 1;
  }

  get endItem(): number {
    if (this.filteredUsersList.length === 0) return 0;
    if (this.rowsPerPage === 'All') return this.filteredUsersList.length;
    const end = this.currentPage * (this.rowsPerPage as number);
    return end > this.filteredUsersList.length ? this.filteredUsersList.length : end;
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
    this.cd.detectChanges();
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

  /** ============================
   *  NOTIFICATIONS
   *  ============================ */
  async loadNotifications() {
    const container = document.querySelector('.notification-dropdown ul');
    const scrollPos = container ? container.scrollTop : 0;

    try {
      const notifs = await firstValueFrom(this.notificationService.getAllNotifications());
      if (!Array.isArray(notifs)) {
        this.notifications = [];
        this.notificationCount = 0;
        return;
      }

      const user_id = 1;
      const filteredNotifs = notifs.filter(n => n.user_id === user_id && (n.type === 'user_registration' || (n.title?.toLowerCase().includes('new user registration'))) );

      const newNotifications = filteredNotifs.map((n: any) => ({
        id: n.id,
        title: n.title || 'No title',
        message: n.message || '',
        timestamp: n.created_at ? new Date(n.created_at) : new Date(),
        is_read: n.is_read || false,
        userPhoto: this.convertPhoto(n.userPhoto),
        type: n.type || '',
      }));

      // Always reflect the current unread count from DB
      this.notificationCount = newNotifications.filter((n) => !n.is_read).length;

      // Only update notifications if new data differs
      if (JSON.stringify(newNotifications) !== JSON.stringify(this.previousNotifications)) {
        this.notifications = newNotifications;
        this.previousNotifications = [...newNotifications];
        this.cd.detectChanges();
      }

      if (container) container.scrollTop = scrollPos;
    } catch (err) {
      console.error('Failed to load notifications:', err);
      this.notifications = [];
      this.notificationCount = 0;
    }
  }

  async handleNotificationClick(notif: any) {
    if (notif.id && !notif.is_read) {
      try {
        await firstValueFrom(this.notificationService.markAsRead(notif.id));
        notif.is_read = true;
        // Update count from database to keep accuracy
        await this.loadNotifications();
      } catch (error) {
        console.error('Error marking notification as read:', error);
      }
    }

    const title = notif.title?.toLowerCase() || '';
    if (notif.type === 'user_registration' || title.includes('new user registration')) {
      this.router.navigate(['/user-registration']);
    } else if (notif.type === 'user_request' || title.includes('document request')) {
      this.router.navigate(['/user-request'], { queryParams: { id: notif.id || '' } });
    }
  }

  toggleNotifications() {
    this.showNotifications = !this.showNotifications;
    // Keep the unread count visible even when opened
    if (this.showNotifications) {
      this.cd.detectChanges();
    }
  }

  convertPhoto(photo?: string | null): string {
    if (!photo || photo.trim() === '') return 'assets/default-user.png';
    if (photo.startsWith('data:image')) return photo;
    if (/^[A-Za-z0-9+/=]+={0,2}$/.test(photo)) return `data:image/png;base64,${photo}`;
    if (photo.startsWith('http')) return photo;
    if (photo.match(/\.(jpg|jpeg|png|gif)$/i)) return `assets/${photo}`;
    return 'assets/default-user.png';
  }


  // ------------------------ Name Search & Suggestions for User Registration ------------------------
fullName: string = '';
suggestions: string[] = [];
loadingSuggestions = false;
selectedUserPreview: any = null;

onSearchName(ev: any) {
  const query = (ev?.target?.value ?? '').toLowerCase().trim();
  this.fullName = ev?.target?.value ?? '';
  this.selectedUserPreview = null; // reset preview when typing

  if (!query) {
    this.suggestions = [];
    return;
  }

  // Show suggestions that START with the typed letters
  this.suggestions = this.allMasterlist
    .map(r => `${r.first_name} ${r.middle_name || ''} ${r.last_name}`.replace(/\s+/g, ' ').trim())
    .filter(name => name.toLowerCase().startsWith(query))
    .slice(0, 8); // limit max 8 suggestions
}

generateSuggestions(query: string) {
    this.suggestions = this.allMasterlist
      .map(r => `${r.first_name} ${r.middle_name || ''} ${r.last_name}`.replace(/\s+/g, ' ').trim())
      .filter(name => name.toLowerCase().includes(query.toLowerCase()))
      .slice(0, 8);

    this.loadingSuggestions = false;
  }

selectName(name: string) {
  this.fullName = name;
  this.suggestions = [];

  const found = this.allMasterlist.find(r => {
    const n = `${r.first_name} ${r.middle_name || ''} ${r.last_name}`.replace(/\s+/g, ' ').trim();
    return n.toLowerCase() === name.toLowerCase();
  });

  if (found) {
    this.selectedUserPreview = { ...found };  // show all details
  }
}

  openNotifications() {
    this.showNotifications = !this.showNotifications;
    if (this.showNotifications) this.notificationCount = 0;
  }

  /** ===========================
   *  LOGOUT
   *  =========================== */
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

  navigateTo(path: string) {
    this.router.navigate(['/' + path]);
  }
  applySearch() {
  // your backend search logic
  console.log("Searching:", this.searchName, this.searchPurok, this.searchBirthdate);
}

openMenuId: number | null = null;
  
  toggleActionMenu(id: number) {
    this.openMenuId = this.openMenuId === id ? null : id;
  }

// ===================== HEADER 3-DOTS TOGGLE LOGIC =====================
  headerDropdownOpen = false;
  showRejectGlobal = false;

  toggleHeaderDropdown() {
    this.headerDropdownOpen = !this.headerDropdownOpen;
  }

  toggleRejectMode() {
    this.showRejectGlobal = !this.showRejectGlobal;
    this.headerDropdownOpen = false;
  }

  closeHeaderDropdown(event: any) {
    const clickedInside = event.target.closest('.action-menu-wrapper-header');
    if (!clickedInside) this.headerDropdownOpen = false;
  }
  // Add these inside your UserRegistrationPage class
rowDropdowns: { [key: number]: boolean } = {};  // track which row dropdown is open

toggleRowDropdown(userId: number) {
  this.rowDropdowns[userId] = !this.rowDropdowns[userId];
}

isRowDropdownOpen(userId: number) {
  return this.rowDropdowns[userId] || false;
}
selectedPhoto: string | null = null;

/*==============modal=====*/
openUserModal(user: any) {
  this.selectedUser = user;
  this.showUserModal = true;
}

closeUserModal() {
  this.showUserModal = false;
  this.selectedUser = null;
}

}