import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent,
  IonBackButton
} from '@ionic/angular/standalone';
import { UserService } from 'src/app/services/user.service';

@Component({
  selector: 'app-reg-history',
  templateUrl: './reg-history.page.html',
  styleUrls: ['./reg-history.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonBackButton
  ]
})
export class RegHistoryPage {
  today: Date = new Date();
  notifications: any[] = [
    {
      title: 'New Registration',
      message: 'A new resident has registered.',
      timestamp: new Date(),
      userPhoto: 'assets/default-avatar.png'
    },
    {
      title: 'Rejected Application',
      message: 'Maria Santos’ application was rejected.',
      timestamp: new Date(),
      userPhoto: 'assets/default-avatar.png'
    }
  ];
  notificationCount = this.notifications.length;
  showNotifications = false;

  toggleNotifications() {
    this.showNotifications = !this.showNotifications;
  }

  handleNotificationClick(notif: any) {
    alert(`Notification clicked:\n${notif.title}\n${notif.message}`);
    this.notificationCount = Math.max(0, this.notificationCount - 1);
  }

  constructor(private userService: UserService) {
    setInterval(() => { this.today = new Date(); }, 1000);
    this.updateCounts();
    this.updatePurokStats();
  }

  goBack() {
    window.history.back();
  }

  ngOnInit() {
    this.fetchUsers();
  }

  fetchUsers() {
    this.userService.getUsers().subscribe({
      next: (users) => {
        // 1️⃣ Filter residents only
        const residents = users.filter(u => u.role === 'resident');

        // 2️⃣ Reformat and filter for approved/rejected only
        this.registrations = residents
          .filter(u => u.status?.toLowerCase() === 'approved' || u.status?.toLowerCase() === 'rejected')
          .map(u => ({
            name: `${u.first_name} ${u.last_name}`,
            gender: u.gender,
            purok: u.purok,
            date: u.timestamp ? u.timestamp.split('T')[0] : '',
            status: u.status?.toLowerCase() || 'approved',
            reason: u.status?.toLowerCase() === 'rejected' ? 'No reason provided' : ''
          }));

        // 3️⃣ Apply to filtered data initially
        this.filteredData = [...this.registrations];

        // 4️⃣ Update counts & stats
        this.updateCounts();
        this.updatePurokStats();
      },
      error: (err) => {
        console.error('Error fetching users:', err);
      }
    });
  }

  // ======= FILTER & SEARCH VARIABLES =======
  filterSearch: string = '';
  sortOption: string = 'random';
  genderFilter: string = 'all';
  purokFilter: string = 'all';
  currentPage: number = 0;
  pendingCount = 0;
  purokStats: { name: string; percent: number }[] = [];

  registrations: any[] = [];
  filteredData: any[] = [];

  registeredCount = 0;
  rejectedCount = 0;

  // ================= FILTER PROCESS =================
  ngDoCheck() {
    this.applyAllFilters();
  }

  applyAllFilters() {
    let data = [...this.registrations];

    // === SEARCH FILTER ===
    if (this.filterSearch.trim() !== '') {
      const search = this.filterSearch.toLowerCase();
      data = data.filter(r =>
        r.name.toLowerCase().includes(search) ||
        r.purok.toLowerCase().includes(search)
      );
    }

    // === GENDER FILTER ===
    if (this.genderFilter !== 'all') {
      data = data.filter(r => r.gender.toLowerCase() === this.genderFilter);
    }

    // === PUROK FILTER ===
    if (this.purokFilter !== 'all') {
      data = data.filter(r => r.purok.toLowerCase() === this.purokFilter);
    }

    // === SORT OPTION ===
    if (this.sortOption === 'az') {
      data = data.sort((a, b) => a.name.localeCompare(b.name));
    }

    // Assign filtered data
    this.filteredData = data;

    // Update counts & stats
    this.updateCounts();
    this.updatePurokStats();
  }

  // ================= COUNTS & PUROK STATS =================
  updateCounts() {
    this.registeredCount = this.registrations.filter(r => r.status === 'approved').length;
    this.rejectedCount = this.registrations.filter(r => r.status === 'rejected').length;
    this.pendingCount = 0; // No pending should be counted
  }

  updatePurokStats() {
    // Only consider approved registrations for stats
    const approvedResidents = this.registrations.filter(r => r.status === 'approved');
    const purokList = Array.from(new Set(approvedResidents.map(r => r.purok?.trim()).filter(p => !!p)));
    const totalApproved = approvedResidents.length || 1;

    this.purokStats = purokList.map(purok => {
      const count = approvedResidents.filter(r => r.purok?.trim() === purok).length;
      const percent = Math.round((count / totalApproved) * 100);
      return { name: purok, percent };
    });
  }

  viewReason(record: any) {
    if (record.reason) alert(`Reason: ${record.reason}`);
    else alert('No reason available.');
  }
}
