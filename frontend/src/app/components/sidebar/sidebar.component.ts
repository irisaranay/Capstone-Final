import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { IonicModule, AlertController } from '@ionic/angular'; 
import { filter } from 'rxjs/operators';

@Component({
  selector: 'app-sidebar',
  imports: [CommonModule, IonicModule, RouterModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss'],
  standalone: true,
})
export class SidebarComponent {
  @Input() role: 'secretary' | 'captain' = 'secretary'; // receive role
  @Input() isSidebarCollapsed = false;
  @Output() isSidebarCollapsedChange = new EventEmitter<boolean>();
  @Output() toggleSidebarEvent = new EventEmitter<void>();

  activePage: string = '';

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
    this.isSidebarCollapsedChange.emit(this.isSidebarCollapsed);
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
