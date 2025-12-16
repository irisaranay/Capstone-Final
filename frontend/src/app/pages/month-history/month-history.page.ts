import { Component, OnInit, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonIcon, IonSelect,
  IonSelectOption, IonBackButton
} from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { DocumentRequestService, DocumentRequestPayload } from 'src/app/services/document-request.service';

@Component({
  selector: 'app-month-history',
  templateUrl: './month-history.page.html',
  styleUrls: ['./month-history.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonIcon,
    IonSelect,
    IonSelectOption,
    IonBackButton
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class MonthHistoryPage implements OnInit {
  selectedRequestForReview: DocumentRequestPayload | null = null;
  searchText: string = '';
  currentType: string = 'all';
  customStartDate: string = '';
  customEndDate: string = '';
  customDate: string = '';
  filteredRecords: DocumentRequestPayload[] = [];
  allRecords: DocumentRequestPayload[] = [];
  today: Date = new Date();
  allowedStatuses: string[] = ['completed', 'cancelled', 'rejected'];
  currentStatus: string = 'all';
  


  // ---------- PAGINATION ----------
  currentPage = 1;
  rowsPerPage: number | string = 10; // can be 'All'
  rowsOptions: (number | string)[] = [5, 10, 25, 50, 'All'];
  paginatedRecords: DocumentRequestPayload[] = [];
  startItem = 1;
  endItem = 1;
  totalPages = 1;

  constructor(private router: Router, private requestService: DocumentRequestService) {}

  async ngOnInit() {
    await this.loadAllRequests();
    setInterval(() => (this.today = new Date()), 1000);
  }

  // =================== LOAD ALL REQUESTS ===================
 async loadAllRequests() {
  try {
    const data = await this.requestService.getAllRequests();

    // ✅ COMPLETED, CANCELLED, REJECTED RA
    this.allRecords = data.filter(r =>
      this.allowedStatuses.includes(r.status?.toLowerCase())
    );

    this.filteredRecords = [...this.allRecords];
    this.updatePagination();
  } catch (err) {
    console.error('Failed to load requests:', err);
  }
}


  // =================== SEARCH & FILTER ===================
 filterAllRecords() {
  const search = this.searchText.toLowerCase();
  const start = this.customStartDate ? new Date(this.customStartDate) : null;
  const end = this.customEndDate ? new Date(this.customEndDate) : null;

  this.filteredRecords = this.allRecords.filter(r => {
    const status = r.status?.toLowerCase();

    // ✅ STATUS FILTER
    const matchesStatus =
      this.currentStatus === 'all' || status === this.currentStatus;

    const recordDate = new Date(
      r.pickup_date || r.updated_at || r.created_at
    );

    const matchesType =
      this.currentType === 'all' ||
      r.documentType?.toLowerCase() === this.currentType.toLowerCase();

    const matchesSearch =
      !search ||
      r.user?.first_name?.toLowerCase().includes(search) ||
      r.user?.last_name?.toLowerCase().includes(search);

    const matchesDate =
      (!start || recordDate >= start) &&
      (!end || recordDate <= end);

    return matchesStatus && matchesType && matchesSearch && matchesDate;
  });

  this.currentPage = 1;
  this.updatePagination();
}

  selectType(type: string) {
    this.currentType = type || 'all';
    this.filterAllRecords();
  }

  openDatePicker() {
    const input = document.getElementById('hiddenDateInput') as HTMLInputElement;
    if (input) {
      input.showPicker?.();
      input.click();
    }
  }

  onDateSelected(event: any) {
    this.customStartDate = event.target.value;
    this.customEndDate = event.target.value;
    this.filterAllRecords();
  }

  convertPhoto(photo?: string): string {
    if (!photo) return 'assets/default-user.png';
    if (photo.startsWith('data:image')) return photo;
    return `data:image/png;base64,${photo}`;
  }

  goBack() {
    this.router.navigate(['/history-admin']);
  }

  // =================== PAGINATION LOGIC ===================
  updatePagination() {
    if (this.rowsPerPage === 'All') {
      this.paginatedRecords = [...this.filteredRecords];
      this.startItem = 1;
      this.endItem = this.filteredRecords.length;
      this.totalPages = 1;
      this.currentPage = 1;
      return;
    }

    const rows = Number(this.rowsPerPage);
    this.totalPages = Math.ceil(this.filteredRecords.length / rows);
    this.currentPage = Math.min(this.currentPage, this.totalPages) || 1;

    const startIndex = (this.currentPage - 1) * rows;
    const endIndex = startIndex + rows;
    this.paginatedRecords = this.filteredRecords.slice(startIndex, endIndex);

    this.startItem = this.filteredRecords.length === 0 ? 0 : startIndex + 1;
    this.endItem = Math.min(endIndex, this.filteredRecords.length);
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
}
