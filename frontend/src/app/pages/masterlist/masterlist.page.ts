import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonItem,
  IonInput,
  IonButton,
  IonSelect,
  IonSelectOption,
  IonIcon,
  IonModal,
  IonLabel,
  IonText
} from '@ionic/angular/standalone';
import { MasterlistResidentService } from 'src/app/services/master_list.service';

@Component({
  selector: 'app-masterlist',
  templateUrl: './masterlist.page.html',
  styleUrls: ['./masterlist.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonItem,
    IonInput,
    IonButton,
    IonSelect,
    IonSelectOption,
    IonIcon,
    IonModal,
    IonLabel,
    IonText,
    CommonModule,
    FormsModule
  ]
})
export class MasterlistPage implements OnInit {

  @ViewChild('addResidentModal', { static: true }) addResidentModal!: IonModal;
  @ViewChild('detailsModal', { static: true }) detailsModal!: IonModal;
  @ViewChild('editResidentModal', { static: true }) editResidentModal!: IonModal;

  selectedResident: any = {}; // For Details Modal
  editData: any = {}; // For Edit Modal

  resident = {
    firstName: '',
    middleName: '',
    lastName: '',
    suffix: '',
    gender: '',
    age: null,
    purok: '',
    yearsLiving: '',
    birthday: ''
  };

  birthdayFilter: string = '';

  residents: any[] = [
    {
      firstName: '',
      middleName: '',
      lastName: '',
      suffix: '',
      gender: '',
      age: '',
      purok: '',
      yearsLiving: '',
      birthday: ''
    }
  ];

  editingResident: any = null; // Track resident being edited

  filteredResidents: any[] = [];

  searchTerm: string = '';
  selectedPurok: string = 'all';
  currentPage: number = 1;
  rowsPerPage: any = 10;
  rowsOptions: any[] = [5, 10, 20, 'All'];
  pagedResidents: any[] = [];
  totalPages: number = 1;
  startItem: number = 1;
  endItem: number = 1;

  constructor(private masterlistResidentService: MasterlistResidentService) {}

  ngOnInit() {
    this.loadResidents();
    this.filteredResidents = this.residents;
    this.updatePagination();
  }

  loadResidents() {
  // example: user_id 1, no filters yet
  const userId = 1;

  this.masterlistResidentService.getMasterlistResidents('', '', '', userId).subscribe({
    next: (res) => {
      // Map API fields to your table model
      this.residents = res
  .map(r => ({
    firstName: r.first_name,
    middleName: r.middle_name,
    lastName: r.last_name,
    suffix: '',
    gender: r.gender,
    age: this.calculateAge(r.dob),
    purok: r.purok || '',
    yearsLiving: r.number_of_years != null ? r.number_of_years + ' yrs' : '',
    birthday: this.formatBirthdate(r.dob),
    id: r.id
  }))

      // Apply search/filter
      this.applyFilter();
      this.updatePagination();
    },
    error: (err) => {
      console.error('Error loading residents:', err);
    }
  });
} 

sortByLastName(residents: any[]): any[] {
  return residents.sort((a, b) => {
    const last = a.lastName.localeCompare(b.lastName, 'en', { sensitivity: 'base' });
    if (last !== 0) return last;

    return a.firstName.localeCompare(b.firstName, 'en', { sensitivity: 'base' });
  });
}

formatBirthdate(dateString: string): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  const options: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric' };
  return date.toLocaleDateString('en-US', options);
}


calculateAge(dob: string): number {
  if (!dob) return 0;
  const birthDate = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

  // ===== MODAL =====
  openAddModal() {
    this.addResidentModal.present();
  }

  closeModal() {
  this.resident = {
    firstName: '',
    middleName: '',
    lastName: '',
    suffix: '',
    gender: '',
    age: null,
    purok: '',
    yearsLiving: '',
    birthday: ''
  };
  this.editingResident = null;
  this.addResidentModal.dismiss();
}

  saveResident() {
  if (!this.resident.firstName || !this.resident.lastName) return;
  const userId = 1; // current user ID

  if (this.editingResident) {
    // Update existing resident
    this.masterlistResidentService.updateResident(userId, this.editingResident.id, this.editingResident, this.resident)
      .subscribe({
        next: (res: any) => {
          Object.assign(this.editingResident, {
            firstName: res.first_name,
            middleName: res.middle_name,
            lastName: res.last_name,
            birthday: this.formatBirthdate(res.dob),
            age: this.calculateAge(res.dob),
            gender: res.gender,
            purok: res.purok,
            yearsLiving: res.number_of_years + ' yrs'
          });
          this.applyFilter();
          this.updatePagination();
          this.closeModal();
        },
        error: (err) => console.error('Error updating resident:', err)
      });
  } else {
    // Add new resident
    this.masterlistResidentService.addResident(userId, this.resident)
      .subscribe({
        next: (res: any) => {
          this.residents.push({
            firstName: res.first_name,
            middleName: res.middle_name,
            lastName: res.last_name,
            birthday: this.formatBirthdate(res.dob),
            age: this.calculateAge(res.dob),
            gender: res.gender,
            purok: res.purok,
            yearsLiving: res.number_of_years + ' yrs',
            id: res.id
          });
          this.applyFilter();
          this.updatePagination();
          this.closeModal();
        },
        error: (err) => console.error('Error adding resident:', err)
      });
  }
}

  // ===== DATE HANDLER =====
  updateBirthday(event: any) {
    const value = event.detail.value;
    if (typeof value === 'string') {
      this.resident.birthday = value;
    }
  }

  formatDate(dateString: string): string {
    if (!dateString) return '';
    const date = new Date(dateString);
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    const yy = date.getFullYear();
    return `${mm}/${dd}/${yy}`;
  }

  applyFilter() {
  let filtered = this.residents;

  // Birthday filter
  if (this.birthdayFilter) {
    filtered = filtered.filter(r => r.birthday === this.birthdayFilter);
  }

  // Name search: starting letter only
  if (this.searchTerm) {
    const term = this.searchTerm.toLowerCase();
    filtered = filtered.filter(r =>
      r.lastName.toLowerCase().startsWith(term) ||
      r.firstName.toLowerCase().startsWith(term)
    );
  }

  // Purok filter (partial match)
  if (this.selectedPurok && this.selectedPurok.toLowerCase() !== 'all') {
    filtered = filtered.filter(r =>
      r.purok.toLowerCase().includes(this.selectedPurok.toLowerCase())
    );
  }

   // ✅ SORT LAST NAME → FIRST NAME
  this.filteredResidents = this.sortByLastName(filtered);
  this.updatePagination();
}


  applySearchAndPurok() {
  let filtered = this.filteredResidents;

  // Search by name
  if (this.searchTerm) {
    filtered = filtered.filter(r =>
      (r.firstName + ' ' + r.lastName)
        .toLowerCase()
        .includes(this.searchTerm.toLowerCase())
    );
  }

  // Filter by Purok
  if (this.selectedPurok && this.selectedPurok.toLowerCase() !== 'all') {
    filtered = filtered.filter(r => r.purok.toLowerCase() === this.selectedPurok.toLowerCase());
  }

  this.filteredResidents = filtered;
}

  updatePagination() {
    const filtered = this.filteredResidents;

    if (this.rowsPerPage === 'All') {
      this.pagedResidents = filtered;
      this.totalPages = 1;
      this.startItem = filtered.length > 0 ? 1 : 0;
      this.endItem = filtered.length;
    } else {
      const perPage = Number(this.rowsPerPage);
      this.totalPages = Math.ceil(filtered.length / perPage);
      if (this.currentPage > this.totalPages)
        this.currentPage = this.totalPages;

      const start = (this.currentPage - 1) * perPage;
      const end = start + perPage;

      this.pagedResidents = filtered.slice(start, end);
      this.startItem = start + 1;
      this.endItem = Math.min(end, filtered.length);
    }
  }

  prevPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.updatePagination();
    }
  }

  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.updatePagination();
    }
  }

  editResident(resident: any) {
    console.log('Edit resident:', resident);
  }

  // ================= DETAILS MODAL =================
  openDetailsModal(resident: any) {
    this.selectedResident = resident;
    this.detailsModal.present();
  }

  // ================= EDIT MODAL =================
  openEditModal(resident: any) {
  // Prepare editable data for modal
  this.editData = {
    ...resident,
    // Convert "yrs" to number for input
    yearsLiving: resident.yearsLiving ? parseInt(resident.yearsLiving) : 0,
    // Convert birthday string to yyyy-MM-dd format for date input
    birthday: resident.birthday ? this.toDateInputFormat(resident.birthday) : ''
  };
  this.editingResident = resident;
  this.editResidentModal.present();
}

// Helper: convert "Month day, year" to yyyy-MM-dd for input[type=date]
toDateInputFormat(dateStr: string): string {
  const date = new Date(dateStr);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${yyyy}-${mm}-${dd}`;
}

updateResident() {
  if (!this.editData || !this.editingResident) return;

  const userId = 1;
  const original = this.editingResident;

  // Convert birthday to ISO string for backend
  const dobIso = this.editData.birthday ? new Date(this.editData.birthday).toISOString() : '';

  const payload: any = {
    first_name: this.editData.firstName,
    middle_name: this.editData.middleName || '',
    last_name: this.editData.lastName,
    dob: dobIso,
    gender: this.editData.gender || '',
    purok: this.editData.purok || '',
    barangay: this.editData.barangay || '',
    city: this.editData.city || '',
    province: this.editData.province || '',
    number_of_years: this.editData.yearsLiving // number, direct
  };

  // Send update request to backend
  this.masterlistResidentService.updateResident(userId, original.id, this.editingResident, payload)
    .subscribe({
      next: (res: any) => {
        // Update table & modal with backend response
        const index = this.residents.findIndex(r => r.id === original.id);
        if (index !== -1) {
          const updated = {
            ...original,
            firstName: res.first_name,
            middleName: res.middle_name || '',
            lastName: res.last_name,
            suffix: res.suffix || '',
            gender: res.gender,
            birthday: this.formatBirthdate(res.dob),
            age: this.calculateAge(res.dob),
            purok: res.purok || '',
            yearsLiving: res.number_of_years != null ? res.number_of_years + ' yrs' : '',
            barangay: res.barangay || '',
            city: res.city || '',
            province: res.province || ''
          };
          this.residents[index] = updated;

          if (this.selectedResident && this.selectedResident.id === updated.id) {
            this.selectedResident = updated;
          }
        }

        this.applyFilter();
        this.updatePagination();
        this.editResidentModal.dismiss();
      },
      error: (err) => console.error('Error updating resident:', err)
    });
}

deleteResident(resident: any) {
  if (!resident?.id) return;

  const confirmDelete = window.confirm(`Are you sure you want to delete ${resident.lastName}, ${resident.firstName}?`);
  if (!confirmDelete) return;

  const userId = 1;

  this.masterlistResidentService.deleteResident(resident.id, userId).subscribe({
    next: () => {
      // Remove from arrays
      this.residents = this.residents.filter(r => r.id !== resident.id);
      this.filteredResidents = [...this.residents]; // refresh filtered list
      this.updatePagination();

      // Clear details modal if needed
      if (this.selectedResident?.id === resident.id) {
        this.selectedResident = {};
        this.detailsModal.dismiss();
      }

      console.log(`Deleted ${resident.firstName} ${resident.lastName}`);
    },
    error: (err) => console.error('Error deleting resident:', err)
  });
}

}
