import {
  Component,
  OnInit,
  OnDestroy,
  HostListener,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
import { IonicModule, AlertController } from '@ionic/angular';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import {
  DocumentRequestService,
  DocumentRequestPayload,
} from 'src/app/services/document-request.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ResidentService } from 'src/app/services/resident.service';

Chart.register(...registerables);

@Component({
  selector: 'app-secretary-dashboard',
  templateUrl: './secretary-dashboard.page.html',
  styleUrls: ['./secretary-dashboard.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule ],
})
export class SecretaryDashboardPage implements OnInit, OnDestroy {
  isStatsLoading = true;
  isTableLoading = true;
  requestData: DocumentRequestPayload[] = [];
  filteredData: DocumentRequestPayload[] = [];

  totalRequests = 0;
  pendingRequests = 0;
  completedRequests = 0;
  approvedCount = 0;
  rejectedCount = 0;
// internal intervals to clear on destroy
  private clockInterval: any;

 
  today: Date = new Date();
  selectedFilter = 'thisMonth';

  barChart!: Chart;
  pieChart!: Chart; // still exists in case you use it somewhere else
  statusChart!: Chart;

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

  // Sidebar
  isSidebarCollapsed: boolean = false;
  searchText: string = '';

  constructor(
    private router: Router,
    private alertController: AlertController,
    private documentRequestService: DocumentRequestService,
    private cd: ChangeDetectorRef,
    private notificationService: NotificationService,
    private residentService: ResidentService   
    
  ) {}

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

async ngOnInit() {
  await this.loadDashboardCounts();
  await this.loadNotifications();
  this.notificationInterval = setInterval(() => this.loadNotifications(), 1000);
  
  this.clockInterval = setInterval(() => {
    this.today = new Date();
    this.updateGreeting();
  }, 1000);
}

// ✅ must be OUTSIDE ngOnInit()
getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

// ✅ also required (to fix your earlier error)
updateGreeting() {
  this.cd.detectChanges();
}

  

  ngOnDestroy() {
    if (this.barChart) this.barChart.destroy();
    if (this.pieChart) this.pieChart.destroy();
    if (this.statusChart) this.statusChart.destroy();
    if (this.notificationInterval) clearInterval(this.notificationInterval);
  }




  
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: any) {
    const target = event.target;
    if (!event.target.closest('.notification-wrapper')) {
      this.showNotifications = false;
    }
  }


  /** ============================
   *  DASHBOARD STATISTICS
   *  ============================ */
 async loadDashboardCounts() {
  try {
    const [users, requests] = await Promise.all([
      this.residentService.getAllResidents(),
      this.documentRequestService.getAllRequests()
    ]);

    // Save requests
    this.requestData = requests;

    // ✅ Compute dashboard counts
    this.totalRequests = this.requestData.length;
    this.pendingRequests = this.requestData.filter(r => r.status === 'Pending').length;
    this.completedRequests = this.requestData.filter(r => r.status === 'Completed').length;

    // Bar chart → user statuses
    const userStatusCounts: Record<string, number> = {
      Pending: 0,
      Approved: 0,
      Rejected: 0
    };

    const filteredUsers = users.filter(u => u.role?.toLowerCase() === 'resident');

    filteredUsers.forEach(user => {
      const status = user.status || 'Pending';
      userStatusCounts[status] = (userStatusCounts[status] || 0) + 1;
    });

    this.renderBarChart(userStatusCounts);
    this.renderStatusChart();

  } catch (err) {
    console.error('Error loading dashboard counts:', err);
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
      const filteredNotifs = notifs.filter(n => n.user_id === user_id);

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

  openNotifications() {
    this.showNotifications = !this.showNotifications;
    if (this.showNotifications) this.notificationCount = 0;
  }

  /** ============================
   *  FILTERING
   *  ============================ */
  filterData(filter: string) {
    const now = new Date();
    let startDate: Date | null = null;
    let endDate: Date = now;

    switch (filter) {
      case 'thisWeek':
        startDate = new Date(now);
        startDate.setDate(now.getDate() - now.getDay());
        break;
      case 'lastWeek':
        startDate = new Date(now);
        startDate.setDate(now.getDate() - now.getDay() - 7);
        endDate = new Date(now);
        endDate.setDate(now.getDate() - now.getDay() - 1);
        break;
      case 'thisMonth':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'lastMonth':
        startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        endDate = new Date(now.getFullYear(), now.getMonth(), 0);
        break;
      default:
        startDate = null;
        break;
    }

    this.filteredData = this.requestData
      .filter(r => {
        if (!r.created_at) return true;
        const reqDate = new Date(r.created_at);
        if (!startDate) return true;
        return reqDate >= startDate && reqDate <= endDate;
      })
      .sort((a, b) => {
        const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return dateB - dateA;
      })
      .slice(0, 5);
  }

  /** ============================
   *  BAR CHART (Requests Summary)
   *  ============================ */
  renderBarChart(statusCounts: Record<string, number>) {
  const canvas = document.getElementById('barChart') as HTMLCanvasElement;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  if (this.barChart) this.barChart.destroy();

  const colorMap: Record<string, string> = {
    Pending: '#fdff9c',
    Approved: '#0073ff',
    Rejected: '#ff4d4d',
  };

  this.barChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: Object.keys(statusCounts),
      datasets: [{
        label: 'User Status Distribution',
        data: Object.values(statusCounts),
        backgroundColor: Object.keys(statusCounts).map(l => colorMap[l] || '#b4b3b3'),
        borderRadius: 8,
        borderSkipped: false
      }]
    },
    options: {
      responsive: true,
      plugins: { 
        legend: { display: false }, 
        tooltip: { enabled: true } 
      },
      scales: {
        y: { beginAtZero: true },
        x: {
          grid: { display: false },
          ticks: {
            callback: function(value: any, index: number, ticks: any) {
              const label = this.getLabelForValue(value); 
              // Split long label into two lines
              if (label === 'Pending Contact Verification') {
                return ['Pending Contact', 'Verification'];
              }
              return label;
            }
          }
        }
      }
    }
  });
}


  /** ============================
   *  HORIZONTAL BAR CHART (User Status)
   *  ============================ */
  renderStatusChart() {
    const canvas = document.getElementById('statusChart') as HTMLCanvasElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (this.statusChart) this.statusChart.destroy();

    const statusCounts: Record<string, number> = {};
    this.requestData.forEach(r => {
      const status = r.status || 'Unknown';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    });

    const labels = Object.keys(statusCounts);
    const data = Object.values(statusCounts);

    const colorMap: Record<string, string> = {
      Pending: '#f0d20bff',
      Approved: '#0073ffff',
      Rejected: '#f7192fff',
      Completed: '#4ee213ff',
      'For Pickup': '#ff7411ff',
      Unknown: '#b4b3b3ff'
    };

    this.statusChart = new Chart(ctx, {
      type: 'bar',           // Horizontal bar
      data: {
        labels,
        datasets: [{
          label: 'Request Summary',
          data,
          backgroundColor: labels.map(label => colorMap[label] || '#8fe3ffff'),
          borderRadius: 8,
          borderSkipped: false
        }]
      },
      options: {
        indexAxis: 'y',       // <-- makes it horizontal
        responsive: true,
        plugins: {
          legend: { display: false }, // optional
          tooltip: { enabled: true }
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { color: '#333', font: { size: 13 } },
            grid: { color: '#e0e0e0' }
          },
          y: {
            ticks: { color: '#333', font: { size: 13 } },
            grid: { display: false }
          }
        }
      }
    });
  }

  /** ============================
   *  UTILITIES
   *  ============================ */
  getStatusColor(status?: string): string {
    switch (status) {
      case 'Pending': return 'warning';
      case 'Approved': return 'success';
      case 'Rejected': return 'danger';
      case 'Completed': return 'medium';
      case 'For Pickup': return 'primary';
      default: return 'light';
    }
  }

  convertPhoto(photo: string | null | undefined): string {
    if (!photo || photo.trim() === '') return 'assets/default-user.png';
    if (photo.startsWith('data:image')) return photo;
    if (/^[A-Za-z0-9+/=]+={0,2}$/.test(photo)) return `data:image/png;base64,${photo}`;
    if (photo.startsWith('http')) return photo;
    if (photo.match(/\.(jpg|jpeg|png|gif)$/i)) return `assets/${photo}`;
    return 'assets/default-user.png';
  }

  goToUserRequest(req: DocumentRequestPayload) {
    this.router.navigate(['/user-request'], { queryParams: { id: req.id } });
  }

  async logout() {
    const alert = await this.alertController.create({
      header: 'Logout',
      message: 'Are you sure you want to logout?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Logout', handler: () => {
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
}


