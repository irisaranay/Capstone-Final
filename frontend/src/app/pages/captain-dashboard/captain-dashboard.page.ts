import { Component, OnInit, AfterViewInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import Chart from 'chart.js/auto';

import {
  IonContent,
  IonIcon,
} from '@ionic/angular/standalone';
import { Router } from '@angular/router';

@Component({
  selector: 'app-captain-dashboard',
  templateUrl: './captain-dashboard.page.html',
  styleUrls: ['./captain-dashboard.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonIcon,
    CommonModule,
    FormsModule
  ]
})
export class CaptainDashboardPage implements OnInit, AfterViewInit, OnDestroy {
  // Sidebar
  isSidebarCollapsed: boolean = false;

  // Date & Time
  today: Date = new Date();
  greetingMessage: string = '';
  timeOfDay: string = ''; // for "Good morning/afternoon/evening"
  formattedGreeting: string = '';

  // Notifications
  showNotifications: boolean = false;
  notifications: any[] = [];
  notificationCount: number = 0;
  notificationInterval: any;

  // Search
  searchText: string = '';

  // Chart-related
  @ViewChild('certificationChart', { static: false }) certificationChartRef!: ElementRef<HTMLCanvasElement>;
  selectedMonth: string = 'October';
  months: string[] = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  certificationChart: any;

  // Summary Data
  recentResidents = [
    { photo: 'assets/default-avatar.png', name: 'Juan Dela Cruz', sex: 'Male', purok: 'Manga' },
    { photo: 'assets/default-avatar.png', name: 'Maria Santos', sex: 'Female', purok: 'Centro' },
    { photo: 'assets/default-avatar.png', name: 'Jose Ramos', sex: 'Male', purok: 'Sapa' },
    { photo: 'assets/default-avatar.png', name: 'Ana Lopez', sex: 'Female', purok: 'Tagaytay' }
  ];

  purokStats = [
    { name: 'Manga', percent: 85 },
    { name: 'Gumamela', percent: 72 },
    { name: 'Centro', percent: 90 },
    { name: 'Tabok', percent: 64 },
    { name: 'Sapa', percent: 58 },
    { name: 'Tagaytay', percent: 77 },
    { name: 'Lubi', percent: 69 }
  ];

  // internal intervals to clear on destroy
  private clockInterval: any;

  constructor(private router: Router) {}

  ngOnInit() {
    // start clock and greeting updater (store interval so we can clear it)
    this.updateGreeting(); // initial
    this.clockInterval = setInterval(() => {
      this.today = new Date();
      this.updateGreeting();
    }, 1000);

    // load notifications and refresh periodically
    this.loadNotifications();
    this.notificationInterval = setInterval(() => this.loadNotifications(), 3000);
  }

  // initialize chart after view is ready
  ngAfterViewInit(): void {
    this.initializeChart();
  }

  // Greeting updater (keeps existing formattedGreeting logic)
  updateGreeting() {
    const hour = this.today.getHours();

    if (hour < 12) {
      this.timeOfDay = 'morning';
      this.greetingMessage = 'Good morning, <span class="captain">Captain!</span>';
    } else if (hour < 18) {
      this.timeOfDay = 'afternoon';
      this.greetingMessage = 'Good afternoon, <span class="captain">Captain!</span>';
    } else {
      this.timeOfDay = 'evening';
      this.greetingMessage = 'Good evening, <span class="captain">Captain!</span>';
    }

    this.formattedGreeting = this.greetingMessage;
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  navigateTo(page: string) {
    this.router.navigate([page]);
  }
  logout() {
    console.log('Logging out...');
    this.router.navigate(['/admin-login']);
  }

  loadNotifications() {
    // sample data — keep your existing structure
    this.notifications = [
      {
        title: 'New User Registered',
        message: 'Juan Dela Cruz has created an account.',
        timestamp: new Date(),
        userPhoto: 'assets/default-avatar.png'
      },
      {
        title: 'Request Submitted',
        message: 'Maria Santos submitted a document request.',
        timestamp: new Date(),
        userPhoto: 'assets/default-avatar.png'
      }
    ];
    this.notificationCount = this.notifications.length;
  }

  openNotifications() {
    this.showNotifications = !this.showNotifications;
  }

  handleNotificationClick(notif: any) {
    console.log('Notification clicked:', notif);
    this.router.navigate(['/user-request']);
    this.showNotifications = false;
  }

  // Chart init using ViewChild canvas
  initializeChart() {
    try {
      const canvas = this.certificationChartRef?.nativeElement;
      if (!canvas) return;

      // destroy existing chart if any
      if (this.certificationChart) {
        this.certificationChart.destroy();
      }

      this.certificationChart = new Chart(canvas, {
        type: 'bar',
        data: {
          labels: ['Indigency', 'Clearance', 'Building Permit', 'Residency'],
          datasets: [{
            label: 'Requests',
            data: [45, 30, 20, 35],
            backgroundColor: ['#6f42c1', '#ffc107', '#28a745', '#0d6efd'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            title: { display: false }
          },
          scales: {
            y: { beginAtZero: true }
          }
        }
      });
    } catch (err) {
      console.error('Chart initialization error:', err);
    }
  }

  // example update when month changes (keeps your random demo logic)
  updateChart() {
    if (!this.certificationChart) return;
    const randomData = Array.from({ length: 4 }, () => Math.floor(Math.random() * 50));
    this.certificationChart.data.datasets[0].data = randomData;
    this.certificationChart.update();
  }

  ngOnDestroy() {
    if (this.notificationInterval) {
      clearInterval(this.notificationInterval);
    }
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
    }
    if (this.certificationChart) {
      try {
        this.certificationChart.destroy();
      } catch (err) {
        // ignore
      }
    }
  }
  selectedPurok: string = 'Manga';

purokList: string[] = ['Manga', 'Gumamela', 'Centro', 'Tabok', 'Sapa', 'Tagaytay', 'Lubi'];

populationData: any = {
  Manga: { female: 120, male: 100, seniorFemale: 25, seniorMale: 20, pwdFemale: 5, pwdMale: 3 },
  Gumamela: { female: 95, male: 80, seniorFemale: 18, seniorMale: 15, pwdFemale: 4, pwdMale: 2 },
  Centro: { female: 150, male: 130, seniorFemale: 30, seniorMale: 25, pwdFemale: 6, pwdMale: 5 },
  Tabok: { female: 90, male: 75, seniorFemale: 20, seniorMale: 17, pwdFemale: 3, pwdMale: 2 },
  Sapa: { female: 85, male: 70, seniorFemale: 15, seniorMale: 12, pwdFemale: 2, pwdMale: 1 },
  Tagaytay: { female: 110, male: 95, seniorFemale: 22, seniorMale: 18, pwdFemale: 4, pwdMale: 3 },
  Lubi: { female: 100, male: 85, seniorFemale: 19, seniorMale: 14, pwdFemale: 3, pwdMale: 2 }
};

}
