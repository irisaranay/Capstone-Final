import { Component } from '@angular/core';
import { Platform } from '@ionic/angular/standalone';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { UserService } from './services/user.service';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';

// IMPORT your standalone components
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { TopnavComponent } from './components/topnav/topnav.component';
import { CaptainSidebarComponent } from './components/captain-sidebar/captain-sidebar.component';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['./app.component.scss'],
  standalone: true,
  imports: [ SidebarComponent,
    TopnavComponent, RouterOutlet, CommonModule, CaptainSidebarComponent],
})
export class AppComponent {
  constructor(
    private platform: Platform,
    private userService: UserService,
     private router: Router
  ) {
    this.initializeApp();
    this.listenRouteChanges();
    this.startClock(); 
  }

  role: 'secretary' | 'captain' | null = null; // default null

  startClock() {
    setInterval(() => {
      this.today = new Date();
    }, 1000); // update every second
  }
  
  notifications: {
    id?: number;
    title: string;
    message: string;
    timestamp: Date;
    is_read?: boolean;
    userPhoto?: string;
    type?: string;
  }[] = [];

  today: Date = new Date();
  isSidebarCollapsed = false;
  notificationCount = 0;
  
  currentPageTitle = '';
  showLayout = true;

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  handleNotificationClick(notif: any) {
    console.log('Notification clicked', notif);
  }

  async initializeApp() {
    await this.platform.ready();

    // ❌ remove init() kay wala na siya sa UserService
    // await this.userService.init();

    const userRole = localStorage.getItem('userRole'); // 'secretary' or 'captain'
  this.role = userRole === 'captain' ? 'captain' : 'secretary';

    // optional: auto-check if user is logged in
    const token = localStorage.getItem('token');
    if (!token) {
      console.log('No token found, user needs to login');
    } else {
      console.log('Token found, user is logged in');
    }
  }
  listenRouteChanges() {
  this.router.events
    .pipe(filter(event => event instanceof NavigationEnd))
    .subscribe((event: NavigationEnd) => {
      const url = event.urlAfterRedirects;

      const pagesWithLayout = [
        '/secretary-dashboard',
        '/residents',
        '/user-registration',
        '/user-request',
        '/walk-in',
        '/template',
        '/history-admin',
        '/masterlist',
        '/reg-history',
        '/month-history',
        '/history-cycle-bin',
        '/captain-dashboard',  // ✅ add this
        '/captain-residents',
        '/captain-registration'
      ];

      // SHOW layout only if this is one of the allowed pages
      this.showLayout = pagesWithLayout.some(route => url.startsWith(route));

      // UPDATE TITLE
      if (url.includes('/secretary-dashboard')) this.currentPageTitle = 'Dashboard';
      else if (url.includes('/residents')) this.currentPageTitle = 'Residents';
      else if (url.includes('/user-registration')) this.currentPageTitle = 'Registration';
      else if (url.includes('/user-request')) this.currentPageTitle = 'Document Requests';
      else if (url.includes('/walk-in')) this.currentPageTitle = 'Walk-in';
      else if (url.includes('/template')) this.currentPageTitle = 'Template';
      else if (url.includes('/history-admin')) this.currentPageTitle = 'History';
      else if (url.includes('/masterlist')) this.currentPageTitle = 'Residents';
      else if (url.includes('/reg-history')) this.currentPageTitle = 'History';
      else if (url.includes('/month-history')) this.currentPageTitle = 'History';
      else if (url.includes('/history-cycle-bin')) this.currentPageTitle = 'History';
      else if (url.includes('/captain-dashboard')) this.currentPageTitle = 'Dashboard';
      else if (url.includes('/captain-residents')) this.currentPageTitle = 'Residents';
      else if (url.includes('/captain-registation')) this.currentPageTitle = 'Registration';
    });
}

}
