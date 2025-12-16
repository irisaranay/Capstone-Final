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
  selector: 'app-captain-request',
  templateUrl: './captain-request.page.html',
  styleUrls: ['./captain-request.page.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonContent, IonHeader, IonTitle, IonToolbar, IonButton, IonButtons,
    IonModal, IonItem, IonLabel, IonIcon,
    IonSpinner
  ]
})
export class CaptainRequestPage implements OnInit {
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
    this.loading = true; // show spinner

    const data = await this.requestService.getAllRequests();
    this.allRequests = [...data];

    // DEFAULT: show this month's data only
    this.requests = this.filterCurrentMonth(this.allRequests);


    // ✅ Make sure pagination starts properly
    if (!this.rowsPerPage) this.rowsPerPage = 5;
    this.currentPage = 1;

    this.updatePagination();
    this.cd.detectChanges(); // refresh UI
  } catch (err) {
    console.error('Error loading requests:', err);
  } finally {
    this.loading = false; // hide spinner
  }
}

  // ----- VIEW REQUEST MODAL -----
  viewRequestModal(req: DocumentRequestPayload) {
  this.selectedRequestForReview = req;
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
    message: `Are you sure you want to approve ${req.user?.first_name} ${req.user?.last_name}'s request?`,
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
  // If no date filters selected → show only THIS MONTH
  const baseData =
    !this.filterDateFrom && !this.filterDateTo
      ? this.filterCurrentMonth(this.allRequests)
      : this.allRequests;

  return baseData.filter(req => {
    const search = this.filterSearch.toLowerCase();
    const status = this.filterStatus.toLowerCase();
    const type = this.filterType.toLowerCase();
    const docType = req.documentType?.toLowerCase() || '';
    const resident = `${req.user?.first_name || ''} ${req.user?.middle_name || ''} ${req.user?.last_name || ''}`.toLowerCase();

    const matchesSearch =
      !search || resident.includes(search) || docType.includes(search);

    const matchesStatus =
      status === 'all' || status === 'All' ||
      (req.status?.toLowerCase() === status);

    const matchesType =
      type === 'all' || docType === type;

    const reqDate = req.created_at ? new Date(req.created_at) : null;
    const fromDate = this.filterDateFrom ? new Date(this.filterDateFrom) : null;
    const toDate = this.filterDateTo ? new Date(this.filterDateTo) : null;

    const matchesDate =
      (!fromDate || (reqDate && reqDate >= fromDate)) &&
      (!toDate || (reqDate && reqDate <= toDate));

    return matchesSearch && matchesStatus && matchesType && matchesDate;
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
      case 'Pending': return 'warning';
      case 'Approved': return 'success';
      case 'For Print': return 'primary';
      case 'For Pickup': return 'tertiary';
      case 'Completed': return 'dark';
      case 'Rejected': return 'danger';
      case 'Returned': return 'medium';
      case 'Expired': return 'danger';
      default: return 'medium';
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

  // ✅ Step 2: Load templates
  this.templateService.getTemplates().subscribe({
    next: (templates: Template[]) => {
      if (!templates || templates.length === 0) return;

      const user = this.selectedRequestForTemplate?.user;

      const matchedTemplate = templates.find(
        t => t.title.trim().toLowerCase() === req.documentType.trim().toLowerCase()
      );
      if (!matchedTemplate) return;

      this.templateTitle = matchedTemplate.title;
      let content = matchedTemplate.content;

      
      // ✅ Step 3: Determine pronouns
      const gender = (req.user?.gender || '').toLowerCase();
      const pronounSubject = gender === 'female' ? 'She' : 'He';
      const pronounObject = gender === 'female' ? 'her' : 'him';

      // ✅ Step 4: Safely get address components
      const purok = req.user?.purok || 'N/A';
      const barangay = req.user?.barangay || 'N/A';
      const city = req.user?.city || 'N/A';
      const homeAddress = `${purok}, ${barangay}, ${city}`;

      // Extract extras from request
      

      const today = new Date();
      const formattedDateIssued = today.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

      const day = today.getDate();
      const month = today.toLocaleString('en-US', { month: 'long' });

      // ✅ Step: Convert day to ordinal
      function toOrdinalSuperscript(n: number): string {
      const s = ["th", "st", "nd", "rd"];
      const v = n % 100;
      const suffix = s[(v - 20) % 10] || s[v] || s[0];
      return `${n}<sup>${suffix}</sup>`;
    }


      const dayOrdinalSup = toOrdinalSuperscript(day);

      let dobFormatted = 'N/A';
if (user?.dob) {
  const dobDate = new Date(user.dob);
  dobFormatted = dobDate.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

// Compute 1 year validity date
const validUntil = new Date(today);
validUntil.setFullYear(validUntil.getFullYear() + 1);

const formattedValidUntil = validUntil.toLocaleDateString('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric'
});

      // ✅ Step 5: Replace placeholders
      content = content
      // barangay clearance
        .replace(/NAME:/gi, `NAME: <b>${req.user?.first_name || ''} ${req.user?.last_name || ''}</b>`)
        .replace(/HOME ADDRESS:/gi, `HOME ADDRESS: <b>${homeAddress}</b>`)
        .replace(/PURPOSE:/gi, `PURPOSE: <b>${req.purpose || ''}</b>`)
        .replace(/has no complaints against him\/her/gi, `has no complaints against ${pronounObject}`)
        .replace(/She\/he is a law-abiding citizen/gi, `${pronounSubject} is a law-abiding citizen`)
        .replace(/DATE OF BIRTH:/gi, `DATE OF BIRTH: <b>${dobFormatted}</b>`)
        .replace(/PLACE OF BIRTH:/gi, `PLACE OF BIRTH: <b>${user?.place_of_birth || 'N/A'}</b>`)
        .replace(/DATE ISSUED:/gi, `DATE ISSUED: <b>${formattedDateIssued}</b>`)

        //residency
        .replace(/(This is to certify that )_{3,}/, `$1<b>${req.user?.first_name || ''} ${req.user?.last_name || ''}</b>`)
        .replace(
      /resident of\s+.*?,\s*Barangay/i,
      `resident of ${purok}, Barangay`
    )
        
        .replace(/Issued this _+ day of _+, 2025/gi, `Issued this ${dayOrdinalSup} day of ${month}, 2025`)

        // indigency
        .replace(/resident of\s+Barangay/i, `resident of ${purok}, Barangay`)

        //electrical
        // ELECTRICAL CLEARANCE — fill the blank after "granted to"
        .replace(
          /(is hereby granted to\s+)_{2,}/i,
          `$1<b>${req.user?.first_name || ''} ${req.user?.last_name || ''}</b>`
        )
        // ELECTRICAL CLEARANCE — insert purok after "located at "
        .replace(
          /located at\s*,\s*Barangay/i,
          `located at ${purok}, Barangay`
        )
        // ELECTRICAL CLEARANCE pronoun fix
        .replace(/her\/him|him\/her/gi, pronounObject)
        .replace(
        /Given this\s+_+\s+day of\s+_+, 2025/gi,
        `Given this ${dayOrdinalSup} day of ${month}, 2025`
      )

      //barangay certification
      .replace(
        /request of\s+_+/i,
        `request of ${req.user?.first_name || ''} ${req.user?.last_name || ''}`
      )

      //business
      .replace(/Issued On:\s*_*/i, `Issued On: ${formattedDateIssued}`)
      .replace(/\(date 1 year\)/i, formattedValidUntil)
      .replace(/his\/her/gi, pronounObject)
    

      //fencing
      .replace(
      /property situated in\s*,/i,
      `property situated in ${purok},`
    )
      .replace(
      /above-named person this\s+_+\s+day of\s+_+, year_+/i,
      `above-named person this ${dayOrdinalSup} day of ${month}, year ${today.getFullYear()}`
    );
      

      // ✅ Step 6: Insert photo if available
      if (req.user?.photo) {
        const photoSrc = this.convertPhoto(req.user.photo);
        content = content.replace(
          /Insert Image Here/gi,
          `<img src="${photoSrc}" alt="User Photo" style="max-width:200px; max-height:100px;" />`
        );
      }

      // ✅ Step 7: Render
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

  if (printWindow) {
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
        let printed = false;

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

        window.onbeforeprint = () => { printed = true; };
        window.onafterprint = () => {
          window.opener.postMessage({ printed }, "*");
          window.close();
        };
        window.onload = () => {
          fitOfficials(); // ensure all officials fit inside border
          window.print();
        };
      </script>
    </body>
  </html>
`);
printWindow.document.close();

}

const printListener = async (event: MessageEvent) => {
if (!event.data || event.data.printed === undefined) return;

window.removeEventListener("message", printListener);

if (event.data.printed) {
console.log("User clicked PRINT — now updating to For Pickup");

if (this.selectedRequestForTemplate) {
  this.selectedRequestForTemplate.status = 'For Pickup';
  const index = this.pagedRequests.findIndex(
    req => req.id === this.selectedRequestForTemplate!.id
  );
  if (index !== -1) {
    this.pagedRequests[index].status = 'For Pickup';
  }

  try {
    await this.documentRequestService.updateStatus({
      id: this.selectedRequestForTemplate.id!,
      status: 'For Pickup'
    });
    console.log("Status updated successfully.");
  } catch (err) {
    console.error("Failed to update backend", err);
  }
}

} else {
console.log("User canceled print — NO UPDATE.");
}
};

window.addEventListener("message", printListener);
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
