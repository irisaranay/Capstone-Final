import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButton, IonButtons,
  IonModal, IonItem, IonLabel,
  IonIcon
} from '@ionic/angular/standalone';

import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { DocumentRequestService, DocumentRequestPayload, RequestStatus } from '../../services/document-request.service';
import { NotificationService } from 'src/app/services/notification.service';
import { firstValueFrom } from 'rxjs';
import { ChangeDetectorRef } from '@angular/core';
import { IonSpinner } from '@ionic/angular/standalone'; // add this to imports
import { OfficialsService, Official } from 'src/app/services/officials.service';
import { SafeHtml } from '@angular/platform-browser';
import { lastValueFrom } from 'rxjs';
import { TemplateService, Template } from 'src/app/services/template.service';
import { DomSanitizer } from '@angular/platform-browser';
import { ResidentService } from 'src/app/services/resident.service';

@Component({
  selector: 'app-user-request',
  templateUrl: './user-request.page.html',
  styleUrls: ['./user-request.page.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonContent, IonHeader, IonTitle, IonToolbar, IonButton, IonButtons,
    IonModal, IonItem, IonLabel, IonIcon,
    IonSpinner
  ]
})
export class UserRequestPage implements OnInit {

  hasLoadedOnce = false;
  loading: boolean = false; // ✅ loading flag
  allRequests: DocumentRequestPayload[] = [];
  requests: DocumentRequestPayload[] = [];
  today: Date = new Date();
  selectedStatus = 'All';
  searchText = '';
  selectedRequestForTemplate: DocumentRequestPayload | null = null;
  selectedRequestForReview: DocumentRequestPayload | null = null;
  selectedRequestForView: DocumentRequestPayload | null = null;
  selectedRequestForResubmit: DocumentRequestPayload | null = null;
  selectedTemplate: string = '';
  officials: Official[] = [];
  livePreviewHtml: SafeHtml = '';
  underlineOffice: boolean = true; // default true
  showDashed: boolean = false;
  specialRedTemplates = ['clearance','business','construction','fencing','water','electrical'];
  templateTitle: string = ''; // <-- add this
  showUpdateForm: boolean = false;
  showRejectForm: boolean = false;
  
  // ---------- FILTERS ----------
  filterSearch: string = '';
  filterStatus: string = 'All';
  filterType: string = 'all';
  filterDateFrom: string = '';
  filterDateTo: string = '';

  requestData: any[] = [];    // all requests
  filteredData: any[] = [];   // filtered requests

  // ---------- PAGINATION ----------
  currentPage = 1;
  rowsPerPage: number | string = 5; // can be 'All'
  rowsOptions: (number | string)[] = [5, 10, 25, 50, 'All'];


  showRejectModal = false;
  showUpdateModal = false;

  rejectionReasons = {
    noID: false,
    blurryPhoto: false,
    wrongZone: false,
    duplicate: false,
    notFound: false,
    other: ''
  };

  updateReasons = {
    missingID: false,
    other: ''
  };

  // -------------------- NOTIFICATIONS --------------------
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


  constructor(
    private router: Router,
    private alertController: AlertController,
    private requestService: DocumentRequestService,
    private notificationService: NotificationService,
    private cd: ChangeDetectorRef,
    private officialService: OfficialsService,
    private sanitizer: DomSanitizer,
    private templateService: TemplateService,
    private residentService: ResidentService,
    private documentRequestService: DocumentRequestService
  ) {}

  getDocumentTitle(template: string): string {
  switch(template) {
    case 'clearance': return 'BARANGAY CLEARANCE';
    case 'indigency': return 'CERTIFICATE OF INDIGENCY';
    case 'residency': return 'CERTIFICATE OF RESIDENCY';
    case 'certification': return 'BARANGAY CERTIFICATION';
    case 'business': return 'BUSINESS CLEARANCE';
    case 'construction': return 'CONSTRUCTION CLEARANCE';
    case 'fencing': return 'FENCING CLEARANCE';
    case 'water': return 'WATER INSTALLATION CLEARANCE';
    case 'electrical': return 'ELECTRICAL INSTALLATION CLEARANCE';
    default: return '';
  }
}

  isSidebarCollapsed: boolean = false;
  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  filterCurrentMonth(data: any[]) {
  const today = new Date();
  const currentMonth = today.getMonth();  // 0 = January
  const currentYear = today.getFullYear();

  return data.filter(req => {
    const reqDate = new Date(req.created_at);
    return (
      reqDate.getMonth() === currentMonth &&
      reqDate.getFullYear() === currentYear
    );
  });
}

isLotBasedDocument(): boolean {
  const type = this.selectedRequestForReview?.documentType
    ?.trim()
    .toUpperCase();

  return [
    'CONSTRUCTION CLEARANCE',
    'FENCING CLEARANCE',
    'BARANGAY CERTIFICATION'
  ].includes(type || '');
}

isBarangayClearance(): boolean {
  const type = this.selectedRequestForReview?.documentType
    ?.trim()
    .toUpperCase();

  return type === 'BARANGAY CLEARANCE';
}
isBusinessClearance(): boolean {
  const type = this.selectedRequestForReview?.documentType
    ?.trim()
    .toUpperCase();

  return type === 'BUSINESS CLEARANCE';
}
isWaterInstallationClearance(): boolean {
  const type = this.selectedRequestForReview?.documentType?.trim().toUpperCase();
  return type === 'WATER INSTALLATION CLEARANCE';
}
isCertificateOfResidency(): boolean {
  const type = this.selectedRequestForReview?.documentType
    ?.trim()
    .toUpperCase();

  return type === 'CERTIFICATE OF RESIDENCY';
}
isCertificateOfIndigency(): boolean {
  const type = this.selectedRequestForReview?.documentType
    ?.trim()
    .toUpperCase();

  return type === 'CERTIFICATE OF INDIGENCY';
}
isPurposeApplicable(): boolean {
  const type = this.selectedRequestForReview?.documentType
    ?.trim()
    .toUpperCase();

  return (
    type === 'BARANGAY CLEARANCE' ||
    type === 'BARANGAY CERTIFICATION' ||
    type === 'CONSTRUCTION CLEARANCE'
  );
}
isRejectBarangayClearance(): boolean {
  return this.selectedRequestForReview?.documentType === 'Barangay Clearance';
}

 async ngOnInit() {
  // Update live clock
  setInterval(() => { 
    this.today = new Date(); 
  }, 1000);

  // Set default date range for current month
  this.filterDateFrom  = this.getFirstDayOfMonth();
  this.filterDateTo  = this.getToday();

  // Load requests using the correct date range
  await this.loadRequests();

  // Existing functionalities
  await this.loadOfficials();
  this.notificationInterval = setInterval(() => this.loadNotifications(), 500);
}


async ionViewWillEnter() {
  if (!this.hasLoadedOnce) {
    await this.loadRequests();
    this.hasLoadedOnce = true;
  }
}

getFirstDayOfMonth(): string {
  const now = new Date(); 
  return new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .split("T")[0];
}

getToday(): string {
  return new Date().toISOString().split("T")[0];
}

  async loadOfficials() {
    try {
      this.officials = await lastValueFrom(this.officialService.getOfficials());
    } catch (err) {
      console.error('Failed to load officials:', err);
      this.officials = [];
    }
  }
  async loadRequests() {
  try {
    this.loading = true;

    // ✅ Directly await the Promise, no need for firstValueFrom
    const data: DocumentRequestPayload[] = await this.requestService.getAllRequests();

    // Assign to your existing arrays
    this.allRequests = [...data];
    this.requests = this.filterCurrentMonth(this.allRequests);

    // Pagination
    if (!this.rowsPerPage) this.rowsPerPage = 5;
    this.currentPage = 1;

    this.updatePagination();
    this.cd.detectChanges(); // refresh UI
  } catch (err) {
    console.error('Error loading requests:', err);
  } finally {
    this.loading = false;
  }
}


  // ----- VIEW REQUEST MODAL -----
  viewRequestModal(req: DocumentRequestPayload) {
  this.selectedRequestForReview = req;
  console.log(this.selectedRequestForReview); // should now log the object
}

  getActionButtons(req: DocumentRequestPayload) {
  const buttons: any[] = [];
  const status = req.status || 'Pending';

  if (status === 'Pending') {
    buttons.push(
      { text: 'Approve', handler: () => this.confirmApprove(req) },
      { text: 'Request Update', handler: () => this.openUpdateModal(req) },
      { text: 'Reject', handler: () => this.openRejectModal(req) }
    );
  } else if (status === 'Approved') {
    buttons.push({ text: 'For Print', handler: () => this.nextAction(req) });
  } else if (status === 'For Print') {
    buttons.push({ text: 'For Pickup', handler: () => this.nextAction(req) });
  } else if (status === 'For Pickup') {
    buttons.push({ text: 'Mark as Released', handler: () => this.nextAction(req) });
  } else if (['Returned', 'Completed', 'Rejected', 'Expired'].includes(status)) {
    buttons.push({ text: 'View Details', role: 'cancel' });
  }

  buttons.push({ text: 'Close', role: 'cancel' });
  return buttons;
}


  // ----- APPROVE -----
  async confirmApprove(req: DocumentRequestPayload) {
  const alert = await this.alertController.create({
    header: 'Confirm Approval',
    message: `Are you sure you want to approve ${req.user?.last_name} ${req.user?.first_name}'s request?`,
    buttons: [
      { text: 'Cancel', role: 'cancel' },
      {
        text: 'Approve',
        handler: () => {
          if (req.id != null) {
            this.requestService.updateStatus({
              id: req.id,
              status: 'Approved' as RequestStatus,
              action: 'Review'
            }).then(() => {
              // Close the review modal
              this.selectedRequestForReview = null;

              // Reload requests
              this.loadRequests();

              this.closeReviewModal();

              // Optional: show a success alert
              this.alertController.create({
                header: 'Approved',
                message: 'Request has been approved successfully.',
                buttons: ['OK']
              }).then(a => a.present());
            }).catch(err => console.error(err));
          }
        }
      }
    ]
  });

  await alert.present();
}

  async nextAction(req: DocumentRequestPayload) {
    if (!req.id) return;
    let newStatus: RequestStatus | null = null;
    let newAction: string = '';

    switch (req.status) {
      case 'Approved':
newStatus = 'For Print';
newAction = 'For Print';
break;
      case 'For Print':
newStatus = 'For Pickup';
newAction = 'Mark as Released';
break;
      case 'For Pickup':
newStatus = 'Completed';
newAction = 'View Details';
break;

    }

    if (newStatus) {
      await this.requestService.updateStatus({ id: req.id, status: newStatus, action: newAction });
      await this.loadRequests();
    }
  }

  openUpdateModal(req: DocumentRequestPayload) {
    this.selectedRequestForReview = req;
    this.showUpdateModal = true;
  }

  cancelUpdate() {
    this.showUpdateModal = false;
    this.updateReasons = { missingID: false, other: '' };
  }

  confirmUpdate() {
  if (!this.selectedRequestForReview?.id) return;

  const reason = [
    this.updateReasons.missingID && 'Missing valid ID',
    this.updateReasons.other
  ].filter(Boolean).join(', ') || 'Update required';

  this.requestService.updateStatus({
    id: this.selectedRequestForReview.id,
    status: 'Returned',
    action: 'Update Request',
    notes: reason
  }).then(() => this.loadRequests());

  this.updateReasons = { missingID: false, other: '' };
  this.showUpdateForm = false;  // hide form
  this.closeReviewModal();

    this.cancelUpdate();
  }

  openRejectModal(req: DocumentRequestPayload) {
    this.selectedRequestForReview = req;
    this.showRejectModal = true;
  }

  cancelReject() {
    this.showRejectModal = false;
    this.rejectionReasons = { noID:false, blurryPhoto:false, wrongZone:false, duplicate:false, notFound:false, other:'' };
  }

  confirmReject() {
    if (!this.selectedRequestForReview?.id) return;

    const reason = [
      this.rejectionReasons.noID && 'No ID',
      this.rejectionReasons.blurryPhoto && 'Blurry Photo',
      this.rejectionReasons.wrongZone && 'Wrong Zone',
      this.rejectionReasons.duplicate && 'Duplicate',
      this.rejectionReasons.notFound && 'Not Found',
      this.rejectionReasons.other
    ].filter(Boolean).join(', ') || 'Rejected';

    this.requestService.updateStatus({
      id: this.selectedRequestForReview.id,
      status: 'Rejected',
      action: 'Reject',
      notes: reason
    }).then(() => this.loadRequests());

    this.rejectionReasons = { noID:false, blurryPhoto:false, wrongZone:false, duplicate:false, notFound:false, other:'' };
  this.showRejectForm = false;  // hide form
    this.closeReviewModal();
    this.cancelReject();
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
      const filteredNotifs = notifs.filter(n => n.user_id === user_id && ( n.type === 'user_request' || n.type === 'staff_action' || (n.title?.toLowerCase().includes('document request')) ) );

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


  get filteredRequests(): DocumentRequestPayload[] {
  // Prepare date range
  const fromDate = this.filterDateFrom 
    ? new Date(this.filterDateFrom) 
    : new Date(new Date().getFullYear(), new Date().getMonth(), 1); // first day of month

  const toDate = this.filterDateTo 
    ? new Date(this.filterDateTo) 
    : new Date(); // today

  // Set toDate to end-of-day so all requests today are included
  toDate.setHours(23, 59, 59, 999);

  return this.allRequests.filter(req => {
    const reqDate = req.created_at ? new Date(req.created_at) : null;

    if (!reqDate) return false;

    // Date filter
    const matchesDate = reqDate >= fromDate && reqDate <= toDate;

    // Search filter
    const search = this.filterSearch.toLowerCase();
    const docType = req.documentType?.toLowerCase() || '';
    const resident = `${req.user?.first_name || ''} ${req.user?.middle_name || ''} ${req.user?.last_name || ''}`.toLowerCase();
    const matchesSearch = !search || resident.includes(search) || docType.includes(search);

    // Status filter
    const status = this.filterStatus.toLowerCase();
    const matchesStatus = status === 'all' || (req.status?.toLowerCase() === status);

    // Type filter
    const type = this.filterType.toLowerCase();
    const matchesType = type === 'all' || docType === type;

    return matchesDate && matchesSearch && matchesStatus && matchesType;
  });
}

  // ==================== PAGINATION ====================

  get totalPages(): number {
    if (this.rowsPerPage === 'All') return 1;
    return Math.ceil(this.filteredRequests.length / (this.rowsPerPage as number));
  }

  get startItem(): number {
    if (this.filteredRequests.length === 0) return 0;
    if (this.rowsPerPage === 'All') return 1;
    return (this.currentPage - 1) * (this.rowsPerPage as number) + 1;
  }

  get endItem(): number {
    if (this.rowsPerPage === 'All') return this.filteredRequests.length;
    const end = this.currentPage * (this.rowsPerPage as number);
    return end > this.filteredRequests.length ? this.filteredRequests.length : end;
  }

  get pagedRequests(): any[] {
    if (!this.filteredRequests || this.filteredRequests.length === 0) return [];

    if (this.rowsPerPage === 'All') {
      return this.filteredRequests;
    }

    const startIndex = (this.currentPage - 1) * (this.rowsPerPage as number);
    const endIndex = startIndex + (this.rowsPerPage as number);
    return this.filteredRequests.slice(startIndex, endIndex);
  }

  updatePagination() {
  if (this.rowsPerPage === 'All') {
    this.currentPage = 1;
  } else {
    const totalPages = this.totalPages;
    if (this.currentPage > totalPages) {
      this.currentPage = totalPages || 1;
    }
  }

  this.cd.detectChanges(); // ✅ make sure pagedRequests updates visually
}

  nextPage() {
    if (this.rowsPerPage !== 'All' && this.currentPage < this.totalPages) {
      this.currentPage++;
    }
  }

  prevPage() {
    if (this.rowsPerPage !== 'All' && this.currentPage > 1) {
      this.currentPage--;
    }
  }

  onFilterChange() {
  this.currentPage = 1; // reset page
  this.updatePagination(); // refresh the displayed rows
  this.cd.detectChanges(); // make sure UI updates immediately

  if (this.filterType === 'all') {
    this.filteredData = [...this.requestData];
  } else {
    this.filteredData = this.requestData.filter(req => req.type === this.filterType);
  }
}

  convertPhoto(photo?: string): string {
    if (!photo) return 'assets/default-user.png';
    if (photo.startsWith('data:image')) return photo;
    return `data:image/png;base64,${photo}`;
  }

  navigateTo(path: string) { this.router.navigate(['/' + path]); }

 getStatusColor(status: string) {
  switch (status) {
    case 'Pending': 
      return '#dfa802'; // yellow color
    case 'Completed': 
      return '#58608a';   // blue color
    case 'Rejected': 
      return '#e74c3c';    // red color
    case 'Approved':
      return 'green';  // optional, example
    default: 
      return 'black';  // fallback color
  }
}

 async resubmitRequest(req: DocumentRequestPayload) {
  if (!req.id) return;

  try {
    await this.requestService.updateStatus({
      id: req.id,
      status: 'Pending',
      action: 'Review',   // <<< IMPORTANT FIX
      notes: ''
    });

    await this.loadRequests();

    const alert = await this.alertController.create({
      header: 'Resubmitted',
      message: 'Your request has been resubmitted successfully.',
      buttons: ['OK']
    });

    await alert.present();

  } catch (err) {
    console.error('Resubmit failed:', err);
  }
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
              setTimeout(() => this.router.navigate(['/admin-login']), 1500);
            });
          }
        }
      ]
    });
    await alert.present();
  }

  // ✅ FIXED OPEN TEMPLATE (shows title correctly)
  openTemplate(req: DocumentRequestPayload) {
  this.selectedRequestForTemplate = req;
  
  
  this.templateService.getTemplates().subscribe({
    next: (templates: Template[]) => {
      if (!templates || templates.length === 0) return;

      const user = req.user;

      const matchedTemplate = templates.find(
        t => t.title.trim().toLowerCase() === req.documentType.trim().toLowerCase()
      );
      if (!matchedTemplate) return;

      this.templateTitle = matchedTemplate.title;
      let content = matchedTemplate.content;

      // ---------- Full Name ----------
      const fullName = user?.first_name && user?.last_name
        ? `${user.first_name} ${user.last_name}`
        : 'N/A';

      // ---------- Pronouns ----------
      const gender = (user?.gender || '').toLowerCase();
      const pronounSubject = gender === 'female' ? 'She' : 'He';
      const pronounObject = gender === 'female' ? 'her' : 'him';

      // ---------- Address ----------
      // const purok = user?.purok || 'N/A';
      const purokRaw = user?.purok || 'N/A';
const purok = purokRaw.replace(/^\s*Purok\s+/i, '').trim();

      const barangay = user?.barangay || 'N/A';
      const city = user?.city || 'N/A';
      const homeAddress = `${purokRaw}, ${barangay}, ${city}`;

      // ---------- Dates ----------
      const today = new Date();
      const formattedDateIssued = today.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      const day = today.getDate();
      const month = today.toLocaleString('en-US', { month: 'long' });
      const toOrdinalSuperscript = (n: number) => {
        const s = ["th", "st", "nd", "rd"];
        const v = n % 100;
        const suffix = s[(v - 20) % 10] || s[v] || s[0];
        return `${n}<sup>${suffix}</sup>`;
      };
      const dayOrdinalSup = toOrdinalSuperscript(day);

console.log('user object:', user);  // tan-awa kung naa ba gyud dob

      console.log('DOB RAW:', user?.dob);

const dobFormatted = user?.dob
  ? new Date(user.dob).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  : 'N/A';

console.log('DOB FORMATTED:', dobFormatted);


console.log('DOB FORMATTED:', dobFormatted);
console.log('CONTENT BEFORE:', matchedTemplate.content);

      const validUntil = new Date(today);
      validUntil.setFullYear(validUntil.getFullYear() + 1);
      const formattedValidUntil = validUntil.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      // ---------- Extras ----------
      const extras = req.extra || {};
      const getExtra = (key: string) => extras[key] || 'N/A';

      // ---------- Replace placeholders ----------
      content = content
        // General
        .replace(/NAME:/gi, `NAME: <b>${fullName}</b>`)
        .replace(/HOME ADDRESS:/gi, `HOME ADDRESS: <b>${homeAddress}</b>`)
        .replace(/REMARKS:/gi, `REMARKS: <b>NO DEROGATORY RECORD</b>`)
        .replace(/PURPOSE:/gi, `PURPOSE: <b>${req.purpose || 'N/A'}</b>`)
        .replace(/has no complaints against him\/her/gi, `has no complaints against ${pronounObject}`)
        .replace(/She\/he is a law-abiding citizen/gi, `${pronounSubject} is a law-abiding citizen`)
        
        .replace(
        /PLACE OF BIRTH:\s*[_\w\s,.-]*/gi,
        user?.place_of_birth
          ? `PLACE OF BIRTH: <b>${user.place_of_birth}</b>`
          : `PLACE OF BIRTH:`
      )
      .replace(/DATE OF BIRTH:\s*:\s*(N\/A|_+)?/gi, `DATE OF BIRTH: <b>${dobFormatted}</b>`)

        .replace(/DATE ISSUED:/gi, `DATE ISSUED: <b>${formattedDateIssued}</b>`)

     // ---------- Fencing Clearance ----------
.replace(
  /(is hereby granted to\s+)_{2,}/i,
  `$1<b>${req.user?.first_name || ''} ${req.user?.last_name || ''}</b>`
)

.replace(
  /property situated in\s+Purok\s+[_]+,/i,
  `property situated in Purok <b>${purok}</b>,`
)

.replace(
  /Tax Declaration No\.\s*[A-Za-z0-9/.-]+/i,
  `Tax Declaration No. <b>${getExtra('fence_tax_dec') || 'N/A'}</b>`
)

// Replace Lot No section (fixes "N/Afnjfjf and")
.replace(
  /Lot No\.\s*[A-Za-z0-9/.-]+/i,
  `Lot No. <b>${getExtra('fence_lot_no') || 'N/A'}</b>`
)


// Replace Area


.replace(
  /above-named person this\s+_+\s+day of\s+_+, year_+/i,
  `above-named person this <b>${dayOrdinalSup}</b> day of <b>${month}</b>, year <b>${today.getFullYear()}</b>`
)

.replace(/his\/her/gi, pronounObject)
.replace(/her\/him|him\/her/gi, pronounObject)

.replace(
  /request of\s+_+/i,
  `request of <b>${fullName}</b>`
)


        // ---------- Residency / Indigency ----------
.replace(/(This is to certify that )_{3,}/, `$1<b>${fullName}</b>`)
.replace(/resident of\s+.*?,\s*Barangay/i, `resident of <b>${getExtra('purok') || purok}</b>, Barangay`)
.replace(/has been staying in this barangay for over\s*___\s*years/i, 
         `has been staying in this barangay for over <b>${getExtra('years_residency') || 'N/A'}</b> years`)
.replace(/is totally affected severe \(state here what calamity\)/i, 
         `is totally affected by <b>${getExtra('calamity') || 'N/A'}</b>`)
.replace(/on last\s*\(date of the calamity happened\)/i, 
         `on last <b>${getExtra('calamity_date') || 'N/A'}</b>`)
.replace(/Issued this _+ day of _+, 2025/gi, 
         `Issued this <b>${dayOrdinalSup}</b> day of <b>${month}</b>, 2025 `)


        // ---------- Water Installation ----------
        .replace(/(is hereby granted to\s+)_{2,}/i, `$1<b>${fullName}</b>`)
  
  // Replace "for the installation of _____"
  .replace(/for the installation of\s+_{2,}/i, `for the installation of <b>${getExtra('water_installation_type')}</b>`)
  
  // Replace "located at Purok __________"
.replace(/located at Purok\s+_{2,}/i, `located at Purok ${getExtra('water_location')}`)
  
  // Replace the date placeholders
  .replace(/Given this\s+_{2,}\s+day of\s+_{2,}, year\s+_{2,}/i,
           `Given this <b>${dayOrdinalSup}</b> day of <b>${month}</b>, year <b>${today.getFullYear()}</b> `)

        // ---------- Electrical ----------
        .replace(/located at\s*,\s*Barangay/i, `located at ${purok}, Barangay`)
        .replace(/her\/him|him\/her/gi, pronounObject)
        .replace(/Given this\s+_+\s+day of\s+_+, 2025/gi, `Given this ${dayOrdinalSup} day of ${month}, 2025`)
        
        //barangay certification
.replace(/Lot owned by\s*(.*?)\s*situated/i, 
           `Lot owned by <b>${(getExtra('lot_owned_by') || '').trim()}</b> situated`)
  .replace(
    /situated at Purok\s*[_\w\s]*,/i,
    `situated at Purok <b>${purok}</b>,`
  )
  // Tax Declaration No.
  .replace(
    /Tax Declaration No\.\s*[_\s\d\w.]*/i,
    `Tax Declaration No. <b>${(getExtra('tax_dec_no') || '').trim()}</b>`
  )
// Remove ANY existing Lot No., even if it's on a new line
.replace(/Lot No\.\s*[\s\S]*?(?=(\n|$))/i, '')

// Insert new Lot No. after Tax Declaration No.
.replace(
  /(Tax Declaration No\.\s*<b>.*?<\/b>)/i,
  `$1<br>Lot No. <b>${(getExtra('lot_no') || '').trim()}</b>`
)



  // Area
 .replace(
  /with an area of\s*[^ ]*\s*Square Meters/i,
  `with an area of <b>${(getExtra('area_sqm') || '').toString().trim()}</b> Square Meters`
)
  // Date Issued
  .replace(/Issued this\s+[_\s]*day of\s+[_\s]*,\s+year\s+[_\s]*/i,
           `Issued this <b>${dayOrdinalSup}</b> day of <b>${month}</b>, year <b>${today.getFullYear()}</b>`)

       
           // ---------- Construction Clearance ----------
.replace(/(is hereby granted to\s+)_{2,}/i, `$1<b>${fullName}</b>`)
  
  // Replace building type / construction type
.replace(
  /to construct a\s+[_\-\.•<>\w]*_{2,}/i,
  `to construct a <b>${(getExtra('building_name') || '').trim()}</b>`
)
  // Replace Lot No. (New/Old)
.replace(
  /covered by Lot No\.\s*[_]+/i,
  `covered by Lot No. <b>${getExtra('construction_lot_no_new') || 'N/A'}New (${getExtra('construction_lot_no_old') || 'N/A'}-old)</b>`
)
  
  // Replace Tax Declaration No.
  .replace(/and Tax Declaration No\.\s*_{2,}/i, `and Tax Declaration No. <b>${getExtra('construction_tax_dec') || 'N/A'}</b>`)
  
  // Replace total area
  .replace(/with the total area of\s*_{2,}\s*square meters/i, `with the total area of <b>${getExtra('construction_area_sqm') || 'N/A'}</b> square meters`)
  
  
  // Replace the date placeholders
  .replace(/Given this\s+_+ day of _+, at Barangay Tilha-ong Consolacion Cebu/i,
           `Given this <b>${dayOrdinalSup}</b> day of <b>${month}</b>, <b>${today.getFullYear()}</b> `)

           //business clearance 

           .replace(
    /This is to certify that ________ is a registered\s+.*?(?=\s+is)/i,
  `This is to certify that ________ is a registered <b>${getExtra('business_name') || 'N/A'}</b> 
)
`
  )
  .replace(/within the jurisdiction of Purok\s+[_]+/i, 
           `within the jurisdiction of Purok <b>${getExtra('purok') || 'N/A'}</b>`);


      // ---------- Insert photo ----------
      if (user?.photo) {
        const photoSrc = this.convertPhoto(user.photo);
        content = content.replace(
          /Insert Image Here/gi,
          `<img src="${photoSrc}" alt="User Photo" style="max-width:200px; max-height:100px;" />`
        );
      }

      // ---------- Render ----------
      this.livePreviewHtml = this.sanitizer.bypassSecurityTrustHtml(content);
      this.cd.detectChanges();
    },
    error: (err) => {
      console.error('Failed to load templates:', err);
      this.templateTitle = '';
      this.livePreviewHtml = this.sanitizer.bypassSecurityTrustHtml('<p>Error loading templates.</p>');
      this.cd.detectChanges();
    }
  });
}

  closeTemplate() {
    this.selectedRequestForTemplate = null;
    this.selectedTemplate = '';
  }

  // 🖨 Print Function (1-page only fix)
async printTemplate() {
  const printArea = document.getElementById('printArea');
  if (!printArea) return;

  const printContents = printArea.innerHTML;
  const printWindow = window.open('', '_blank', 'width=900,height=1200');

   if (!printWindow) return;

    // 🔔 Listener ONLY reacts when PRINT is confirmed
  const printListener = async (event: MessageEvent) => {
    if (event.data !== 'PRINT_SUCCESS') return;

    window.removeEventListener('message', printListener);

    if (!this.selectedRequestForTemplate) return;

    // Update UI
    this.selectedRequestForTemplate.status = 'For Pickup';
    const index = this.pagedRequests.findIndex(
      req => req.id === this.selectedRequestForTemplate!.id
    );
    if (index !== -1) {
      this.pagedRequests[index].status = 'For Pickup';
    }

    // Update backend
    try {
      await this.documentRequestService.updateStatus({
        id: this.selectedRequestForTemplate.id!,
        status: 'For Pickup'
      });
      console.log('✅ Status updated to For Pickup');
    } catch (err) {
      console.error('❌ Failed to update backend', err);
    }
  };

  window.addEventListener('message', printListener);
  
    printWindow.document.open();
    printWindow.document.write(`
      <html>
        <head>
          <style>
            /* ===================== CLONE SCSS FOR PRINT ===================== */
body, html {
margin: 0;
padding: 0;
width: 100%;
height: 100%;
font-family: "Times New Roman", serif;
background: white;
color: #000;
overflow: hidden;
}

.print-container {
  display: flex;
  justify-content: center;
  width: 100%;
  padding: 0.5in; /* ensures the border starts at page margin */
  box-sizing: border-box;
}

 .a4-page {
  width: 100%;
  max-width: 100%;
  background: white;
  margin: 0.5";
  position: relative;
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

.inner-border {
  width: 100%;
  height: 100%; /* fill the container including padding */
  position: relative;
  border: 4px solid rgb(86, 186, 225); /* blue border */
  display: flex;
  flex-direction: column;
  padding: 16px;
  box-sizing: border-box;
  overflow: hidden;
}

        .inner-border::before {
          content: "";
          position: absolute;
          top: 0;
          left: 180px;
          width: 2px;
          height: 100%;
          background-color: #56baf1;
        }

        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          text-align: center;
          margin-bottom: 10mm;
        }

        .header-left {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 25%;
          overflow: hidden;
        }

        .header-left .header-logo {
          width: 160px;
          height: 160px;
          object-fit: contain;
          margin-top: 3mm;
        }

        .header-left-h2 {
          font-size: 13px;
          font-weight: bold;
          text-transform: uppercase;
          color: red;
          margin-top: 1px;
          text-align: center;
        }

        .header-text {
          flex: 1;
          text-align: center;
        }

        .header-text p {
          margin: 0;
          font-size: 14px;
        }

        .header-text h1 {
          font-size: 18px;
          font-weight: bold;
          margin-top: 4px;
          text-transform: uppercase;
          text-decoration: underline;
          color: black;
        }

        .body-container {
          display: flex;
          flex: 1;
          gap: 1px;
          overflow: hidden;
        }

        .left-side {
          width: 25%;
          padding-right: 8px;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          overflow: hidden;
        }

        .left-side ul {
          list-style: none;
          padding: 0;
          margin: 0;
          text-align: center;
        }

        .left-side li {
          margin-bottom: 4px;
          line-height: 1.2;
        }

        .left-side li strong {
          display: block;
          font-size: 10px;
          color: black;
          margin-bottom: 2px;
        }

        .left-side li span {
          display: block;
          font-size: 12px;
          color: #000;
          margin-bottom: 6px;
        }

        .right-side {
          width: 70%;
          padding-left: 10px;
          font-size: 14px;
          line-height: 1.6;
          overflow-wrap: break-word;
        }
      </style>
    </head>
    <body>
      <div class="print-container">
        ${printContents}
      </div>
      <script>
        function fitOfficials() {
          const container = document.querySelector('.left-side');
          const ul = container?.querySelector('ul');
          if (!ul) return;

          let maxFont = 10;
          let minFont = 6;
          let font = maxFont;

          ul.querySelectorAll('li strong').forEach(el => el.style.fontSize = font + 'px');
          ul.querySelectorAll('li span').forEach(el => el.style.fontSize = font + 2 + 'px');

          while (ul.scrollHeight > container.clientHeight && font > minFont) {
            font -= 0.5;
            ul.querySelectorAll('li strong').forEach(el => el.style.fontSize = font + 'px');
            ul.querySelectorAll('li span').forEach(el => el.style.fontSize = font + 2 + 'px');
          }
        }

        let printed = false;
window.onload = () => {
            fitOfficials();
            window.print();
          };

          // ✅ Fires ONLY if Print button is clicked
          window.onafterprint = () => {
            window.opener.postMessage('PRINT_SUCCESS', '*');
            window.close();
          };
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();

    }
  // 📜 Template List
  templates = [
    { id: 'clearance', name: 'Barangay Clearance' },
    { id: 'indigency', name: 'Certificate of Indigency' },
    { id: 'residency', name: 'Certificate of Residency' },
    { id: 'certification', name: 'Barangay Certification' },
  ];

 closeReviewModal() {
  this.selectedRequestForReview = null;
}

formatIssuedDate(date: Date): string {
  const day = date.getDate();
  const month = date.toLocaleString('default', { month: 'long' });
  const year = date.getFullYear();

  // Determine suffix
  let suffix = 'th';
  if (day === 1 || day === 21 || day === 31) suffix = 'st';
  else if (day === 2 || day === 22) suffix = 'nd';
  else if (day === 3 || day === 23) suffix = 'rd';

  // Return HTML with superscript for suffix
  return `Issued this <u>${day}<sup>${suffix}</sup></u> of <u>${month}</u>, ${year}`;
}

}
