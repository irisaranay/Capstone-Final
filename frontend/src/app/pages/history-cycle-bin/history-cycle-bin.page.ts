import { Component, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent,
  IonButton,
  IonBackButton
} from '@ionic/angular/standalone';

@Component({
  selector: 'app-history-cycle-bin',
  templateUrl: './history-cycle-bin.page.html',
  styleUrls: ['./history-cycle-bin.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonButton,
    IonBackButton,
    CommonModule,
    FormsModule
  ]
})
export class HistoryCycleBinPage implements OnInit {

  // 🕒 Real-time clock
  today: Date = new Date();

  // 🔔 Notifications
  showNotifications = false;
  notificationCount = 3;
  notifications: any[] = [
    {
      userPhoto: 'assets/default-avatar.png',
      title: 'New Request',
      message: 'A user requested a certificate.',
      timestamp: new Date()
    },
    {
      userPhoto: 'assets/default-avatar.png',
      title: 'Reminder',
      message: 'You have pending approvals.',
      timestamp: new Date()
    }
  ];

  // 🔍 Filters
  filterSearch = '';
  typesFilter = 'random';
  genderFilter = 'all';
  purokFilter = 'all';

  // 📅 Date filter (calendar)
  dateFilter: string = '';

  // 🧍 Residents mock data
  residents = [
    {
      name: 'Juan Dela Cruz',
      gender: 'Male',
      purok: 'Centro',
      type: 'Request',
      date: '2025-10-28',
      photo: 'assets/default-avatar.png'
    },
    {
      name: 'Maria Santos',
      gender: 'Female',
      purok: 'Lubi',
      type: 'Registration',
      date: '2025-10-29',
      photo: 'assets/default-avatar.png'
    },
    {
      name: 'Pedro Reyes',
      gender: 'Male',
      purok: 'Mangga',
      type: 'Request',
      date: '2025-10-27',
      photo: 'assets/default-avatar.png'
    }
  ];

  currentPage = 0;

  constructor(private location: Location) {}

  ngOnInit() {
    // 🕒 Update clock every second
    setInterval(() => (this.today = new Date()), 1000);
  }

  // 🔙 Navigate back
  goBack() {
    this.location.back();
  }

  // 🔔 Toggle notifications dropdown
  toggleNotifications() {
    this.showNotifications = !this.showNotifications;
  }

  // 📨 Handle notification click
  handleNotificationClick(notif: any) {
    console.log('Notification clicked:', notif);
    this.showNotifications = false;
  }

  // 📅 Handle date selection change
  onDateChange() {
    console.log('Selected date:', this.dateFilter);
  }
  // ✅ Return only the items deleted today
recentResidents() {
  const todayDate = new Date().toISOString().split('T')[0]; // "YYYY-MM-DD"
  return this.residents.filter(resident => resident.date === todayDate);
}


  // ✅ Apply filters (search, gender, purok, types, and date)
  filteredResidents() {
    return this.residents.filter(resident => {
      const matchesSearch = resident.name
        .toLowerCase()
        .includes(this.filterSearch.toLowerCase());

      const matchesType =
        this.typesFilter === 'random' || resident.type === this.typesFilter;

      const matchesGender =
        this.genderFilter === 'all' || resident.gender === this.genderFilter;

      const matchesPurok =
        this.purokFilter === 'all' || resident.purok === this.purokFilter;

      const matchesDate =
        !this.dateFilter || resident.date === this.dateFilter;

      return (
        matchesSearch &&
        matchesType &&
        matchesGender &&
        matchesPurok &&
        matchesDate
      );
    });
  }
}
