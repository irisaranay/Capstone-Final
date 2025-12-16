import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { 
  IonContent, IonButton, IonIcon,
  IonGrid, IonRow, IonCol
} from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';

@Component({
  selector: 'app-captain-history',
  templateUrl: './captain-history.page.html',
  styleUrls: ['./captain-history.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonIcon,
    IonButton,
    IonGrid,
    IonRow,
    IonCol,
    CommonModule,
    FormsModule
  ]
})
export class CaptainHistoryPage implements OnInit, OnDestroy {

  today = new Date();
  intervalId: any;

  // Sidebar
  isSidebarCollapsed = false;

  // Filters
  filterSearch: string = '';
  filterStatus: string = 'all';
  filterDateFrom: string = '';
  filterDateTo: string = '';
  filterType: string = 'all';
  filterDate: string = '';

  filterByDate() {
    console.log("Filtering by date:", this.filterDate);
    this.filteredUsers = this.users.filter(u => u.date === this.filterDate);
    this.updatePagination();
  }

  // Users and pagination
  users: any[] = [];
  filteredUsers: any[] = [];
  pagedUsers: any[] = [];
  currentPage: number = 0;
  rowsPerPage: number = 5;
  rowsOptions = [5, 10, 20];

  // Sorting
  sortColumn: string = '';
  sortDirection: string = 'asc';

  // Card counts
  todayCount = 0;
  lastMonthCount = 0;
  cycleBinCount = 0;
  registrationCount = 0;

  
  constructor(private router: Router, private alertController: AlertController) {}

  ngOnInit() {
    // Sample data
    this.users = [];

    this.updateCardCounts();
    this.applyFilters();

    this.intervalId = setInterval(() => {
      this.today = new Date();
    }, 1000);
  }

  ngOnDestroy() {
    if (this.intervalId) clearInterval(this.intervalId);
  }

  // ---------------- Sidebar Toggle ----------------
  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
    const container = document.querySelector('.container');
    if (this.isSidebarCollapsed) {
      container?.classList.add('sidebar-collapsed');
      document.querySelector('.sidebar')?.classList.add('collapsed');
    } else {
      container?.classList.remove('sidebar-collapsed');
      document.querySelector('.sidebar')?.classList.remove('collapsed');
    }
  }

  // ---------------- Filters ----------------
  applyFilters() {
    this.filteredUsers = this.users.filter(user => {
      const matchesSearch = user.name.toLowerCase().includes(this.filterSearch.toLowerCase());
      const matchesStatus = this.filterStatus === 'all' || user.status === this.filterStatus;
      const matchesType = this.filterType === 'all' || user.type === this.filterType;
      const matchesDateFrom = !this.filterDateFrom || user.date >= this.filterDateFrom;
      const matchesDateTo = !this.filterDateTo || user.date <= this.filterDateTo;
      return matchesSearch && matchesStatus && matchesType && matchesDateFrom && matchesDateTo;
    });

    this.sortTable(this.sortColumn);
    this.currentPage = 0;
    this.updatePagination();
    this.updateCardCounts();
  }

  // ---------------- Pagination ----------------
  updatePagination() {
    const start = this.currentPage * this.rowsPerPage;
    const end = start + this.rowsPerPage;
    this.pagedUsers = this.filteredUsers.slice(start, end);
  }

  prevPage() {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.updatePagination();
    }
  }

  nextPage() {
    if ((this.currentPage + 1) * this.rowsPerPage < this.filteredUsers.length) {
      this.currentPage++;
      this.updatePagination();
    }
  }

  getMin(a: number, b: number) { return Math.min(a, b); }

  // ---------------- Sorting ----------------
  sortTable(column: string) {
    if (!column) return;
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }

    this.filteredUsers.sort((a, b) => {
      const valA = a[column]?.toString().toLowerCase() || '';
      const valB = b[column]?.toString().toLowerCase() || '';
      if (valA < valB) return this.sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return this.sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    this.updatePagination();
  }

  getSortIcon(column: string) {
    if (this.sortColumn === column) return this.sortDirection === 'asc' ? 'sort-asc' : 'sort-desc';
    return '';
  }

  // ---------------- Card Counts ----------------
  updateCardCounts() {
    const todayStr = new Date().toISOString().split('T')[0];
    const now = new Date();
    const lastMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;

    this.todayCount = this.users.filter(u => u.date === todayStr).length;
    this.lastMonthCount = this.users.filter(u => new Date(u.date).getMonth() === lastMonth && !u.deleted).length;
    this.cycleBinCount = this.users.filter(u => u.deleted).length;
    this.registrationCount = this.users.filter(u => u.action === 'Registered').length;
  }

  // ---------------- Recent Today Table ----------------
  get recentToday() {
  const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  return this.users.filter(entry => entry.date.split('T')[0] === todayStr);
}


  viewEntry(entry: any) {
    console.log('Viewing entry:', entry);
    // You can add modal or navigation here
  }

 // ---------------- Navigation ----------------
activePage: string = 'history-admin'; // default / current page

navigateTo(route: string) {
  this.activePage = route;                // highlight the active sidebar item
  this.router.navigate([`/${route}`]);    // navigate normally
}

goToDashboard() { this.navigateTo('secretary-dashboard'); }
goToHistory() { this.navigateTo('history-admin'); }
goToRegistration() { this.navigateTo('registration'); }
goToRegDashboard() { this.navigateTo('registration-dashboard'); }
goToUserRequest() { this.navigateTo('user-request'); }
goToLastMonth() { this.navigateTo('month-history'); }
goToCycleBin() { this.navigateTo('history-cycle-bin'); }
goToRegHistory() { this.navigateTo('reg-history'); }


  // ---------------- Logout ----------------
  async logout() {
    const alert = await this.alertController.create({
      header: 'Logout',
      message: 'Are you sure you want to logout?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Logout', handler: () => {
            localStorage.clear();
            this.router.navigate(['/splash']).then(() => {
              setTimeout(() => this.router.navigate(['/login']), 1500);
            });
          }
        }
      ]
    });
    await alert.present();
  }
}
