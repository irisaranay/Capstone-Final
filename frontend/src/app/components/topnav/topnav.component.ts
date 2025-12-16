import { Component, Input, Output, EventEmitter, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ModalController } from '@ionic/angular';
import { NotificationService } from '../../services/notification.service';
import { UserService } from '../../services/user.service';
import { DocumentRequestService } from 'src/app/services/document-request.service';
import { firstValueFrom } from 'rxjs';
import { Router } from '@angular/router';
import { ChangePasswordPage } from 'src/app/pages/change-password/change-password.page';

@Component({
  selector: 'app-topnav',
  imports: [CommonModule, IonicModule],
  templateUrl: './topnav.component.html',
  styleUrls: ['./topnav.component.scss'],
  standalone: true,
})
export class TopnavComponent {

  @Input() notificationTypes: string[] = [];
  @Input() userId: number = 1;

  @Input() notifications: any[] = [];
  previousNotifications: any[] = [];
  @Input() notificationCount = 0;
  showNotifications = false;

  isDropdownOpen = false;
  showSettings = false;

  @Input() today: Date = new Date();
  @Input() title = '';
  todayNotifs: any[] = [];
  earlierNotifs: any[] = [];

  @Output() toggleSidebarEvent = new EventEmitter<void>();
  @Output() handleNotificationClickEvent = new EventEmitter<any>();

  private cd: ChangeDetectorRef;
  private router: Router;
  private modalCtrl: ModalController;

  constructor(
    private notificationService: NotificationService,
    private userService: UserService,
    private documentRequestService: DocumentRequestService,
    cd: ChangeDetectorRef,
    router: Router,
    modalCtrl: ModalController
  ) {
    this.cd = cd;
    this.router = router;
    this.modalCtrl = modalCtrl;
  }

  ngOnInit() {
    this.loadNotifications();
    setInterval(() => this.loadNotifications(), 5000); // auto-refresh every 5 sec
  }

  toggleSidebar() {
    this.toggleSidebarEvent.emit();
  }

  toggleNotificationDropdown() {
    this.showNotifications = !this.showNotifications;
    this.showSettings = false;
  }

  toggleSettingsDropdown() {
    this.showSettings = !this.showSettings;
    this.showNotifications = false;
  }

  async goToProfile() {
    this.showSettings = false;
    const { SettingsPage } = await import('src/app/pages/settings/settings.page');
    const modal = await this.modalCtrl.create({
      component: SettingsPage,
      cssClass: 'settings-modal-class'
    });
    await modal.present();
  }

  async goToChangePassword() {
    this.showSettings = false;
    const modal = await this.modalCtrl.create({
      component: ChangePasswordPage,
      cssClass: 'small-modal'
    });
    await modal.present();
  }

  async loadNotifications() {
    try {
      const notifs = await firstValueFrom(this.notificationService.getAllNotifications());

      if (!Array.isArray(notifs)) {
        this.notifications = [];
        this.notificationCount = 0;
        return;
      }

      const filtered = notifs.filter(n => n.user_id === this.userId);

      const mapped = filtered.map((n: any) => ({
        id: n.id,
        title: n.title || 'No title',
        message: n.message || '',
        // ✅ FIX: Convert server timestamp (assume UTC) to local time
        timestamp: n.created_at ? new Date(n.created_at + 'Z') : new Date(),
        is_read: !!n.is_read,
        userPhoto: this.convertPhoto(n.userPhoto),
        type: n.type || '',
        swiped: false,
        showOptions: false,
      }));

      this.notificationCount = mapped.filter(n => !n.is_read).length;

      if (JSON.stringify(mapped) !== JSON.stringify(this.previousNotifications)) {
        this.notifications = mapped;
        this.previousNotifications = [...mapped];
        this.splitNotifications();
        this.cd.detectChanges();
      }
    } catch (err) {
      console.error('Failed to load notifications:', err);
      this.notifications = [];
      this.notificationCount = 0;
    }
  }

  private splitNotifications() {
    const todayDate = new Date();
    this.todayNotifs = [];
    this.earlierNotifs = [];

    this.notifications.forEach(notif => {
      const notifDate = new Date(notif.timestamp);
      if (
        notifDate.getFullYear() === todayDate.getFullYear() &&
        notifDate.getMonth() === todayDate.getMonth() &&
        notifDate.getDate() === todayDate.getDate()
      ) {
        this.todayNotifs.push(notif);
      } else {
        this.earlierNotifs.push(notif);
      }
    });
  }

  async markAllAsRead() {
    const unread = this.notifications.filter(n => !n.is_read);
    for (const notif of unread) {
      if (notif.id) {
        await firstValueFrom(this.notificationService.markAsRead(notif.id));
        notif.is_read = true;
      }
    }
    this.notificationCount = 0;
    this.splitNotifications();
    this.cd.detectChanges();
  }

  async markAsRead(notif: any) {
    if (!notif.is_read && notif.id) {
      await firstValueFrom(this.notificationService.markAsRead(notif.id));
      notif.is_read = true;
      this.notificationCount = Math.max(0, this.notificationCount - 1);
      this.splitNotifications();
      this.cd.detectChanges();
    }
    notif.showOptions = false;
  }

  deleteNotification(index: number) {
    const notif = this.notifications[index];
    if (notif?.id) {
      this.notificationService.deleteNotification(notif.id).subscribe({
        next: () => {
          this.notifications.splice(index, 1);
          this.notificationCount = this.notifications.filter(n => !n.is_read).length;
          this.splitNotifications();
          this.cd.detectChanges();
        },
        error: err => console.error('Error deleting notification:', err)
      });
    }
  }

  async handleNotificationClick(notif: any) {
    if (notif.id && !notif.is_read) {
      await firstValueFrom(this.notificationService.markAsRead(notif.id));
      notif.is_read = true;
      this.notificationCount = Math.max(0, this.notificationCount - 1);
    }

    const title = notif.title?.toLowerCase() || '';

    if (notif.type === 'user_registration' || title.includes('registration')) {
      this.router.navigate(['/user-registration']);
    } else if (notif.type === 'user_request' || title.includes('document request')) {
      this.router.navigate(['/user-request'], { queryParams: { id: notif.id || '' } });
    }

    notif.swiped = false;
  }

  convertPhoto(photo?: string | null): string {
    if (!photo || photo.trim() === '') return 'assets/default-user.png';
    if (photo.startsWith('data:image')) return photo;
    if (/^[A-Za-z0-9+/=]+={0,2}$/.test(photo)) return `data:image/png;base64,${photo}`;
    if (photo.startsWith('http')) return photo;
    if (photo.match(/\.(jpg|jpeg|png|gif)$/i)) return `assets/${photo}`;
    return 'assets/default-user.png';
  }
}
