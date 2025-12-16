import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { IonicModule, AlertController } from '@ionic/angular'; 
import { filter } from 'rxjs/operators';

@Component({
  selector: 'app-captain-sidebar',
  templateUrl: './captain-sidebar.component.html',
  styleUrls: ['./captain-sidebar.component.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule],
})
export class CaptainSidebarComponent implements OnChanges {
  @Input() isSidebarCollapsed = false; 
  @Input() role: 'secretary' | 'captain' = 'captain'; // receive role
  @Output() isSidebarCollapsedChange = new EventEmitter<boolean>();
  @Output() toggleSidebarEvent = new EventEmitter<void>();

  activePage: string = '';

  ngOnChanges(changes: SimpleChanges) {
    if (changes['role']) {
      // kung naay change sa role gikan sa parent, ma-update ni
      console.log('Role updated:', this.role);
    }
  }
  
  constructor(private router: Router, private alertController: AlertController) { }

  ngOnInit() {
    this.setActiveFromUrl(this.router.url);

    // Keep highlight when navigating to other pages
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: any) => {
        this.setActiveFromUrl(event.urlAfterRedirects);
      });
  }

  setActiveFromUrl(url: string) {
    this.activePage = url.replace('/', '');
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
    this.isSidebarCollapsedChange.emit(this.isSidebarCollapsed);
  }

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
              setTimeout(() => { this.router.navigate(['/admin-login']); }, 1500);
            });
          } 
        }
      ]
    });
    await alert.present();
  }

  navigateTo(route: string) {
    this.router.navigate([route]);
  }
}
