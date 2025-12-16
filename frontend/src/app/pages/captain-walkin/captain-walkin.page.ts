import {Component, OnInit, OnDestroy, HostListener, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import {
  IonContent, IonButton, IonIcon,
  IonItem, IonLabel, IonSelect, IonSelectOption, IonInput, IonSpinner
} from '@ionic/angular/standalone';
import { ResidentService } from 'src/app/services/resident.service';
import { TemplateService } from 'src/app/services/template.service';
import { lastValueFrom } from 'rxjs';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { OfficialsService, Official } from 'src/app/services/officials.service';
import { NotificationService } from 'src/app/services/notification.service';
import { firstValueFrom } from 'rxjs';
import { UserService } from 'src/app/services/user.service';
import { ViewChild } from '@angular/core';
import { IonDatetime } from '@ionic/angular';

@Component({
  selector: 'app-captain-walkin',
  templateUrl: './captain-walkin.page.html',
  styleUrls: ['./captain-walkin.page.scss'],
  standalone: true,
  imports: [
    IonContent, IonButton, IonIcon,
    IonItem, IonLabel, IonSelect, IonSelectOption, IonInput,
    CommonModule, FormsModule, IonSpinner
  ]
})
export class CaptainWalkinPage implements OnInit {

  today = new Date();
  isSidebarCollapsed = false;
  loading: boolean = false;
  selectedResident: any;

  selectedTemplate: number = 0;
  templates: any[] = [];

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


  // ---------------------- ADD GETTER HERE ----------------------
  get selectedTemplateTitle(): string {
    const t = this.templates.find(t => t.id === this.selectedTemplate);
    return t?.title || '';
  }

  get isBarangayClearance(): boolean {
  const t = this.templates.find(t => t.id === this.selectedTemplate);
  return (t?.title || '').toLowerCase().includes('barangay clearance');
  
}

get isResidencyTemplate(): boolean {
    const t = this.templates.find(t => t.id === this.selectedTemplate);
    return (t?.title || '').toLowerCase().includes('residency');
  }

  content: string = '';
  calamity: string = '';
 calamityDate: string = '';
formattedCalamityDate: string = '';
showDatePicker: boolean = false;


@ViewChild('hiddenDatePicker', { static: false }) hiddenDatePicker!: IonDatetime;


  fullName: string = '';
  purok: string | null = null;
  remarks: string = '';
  purpose: string = '';
  yearsOfStay: number = 0;
  isSaved = false;

  livePreviewHtml: SafeHtml = '';
  showDashed: boolean = false;
  underlineOffice: boolean = true;

  officials: Official[] = [];
  residents: any[] = [];
  suggestions: string[] = [];
  loadingSuggestions = false;

  ownedBy: string = '';
  taxNo: string = '';
  lotNo: string = '';
  oldLotNo: string = '';
  area: string = '';
  buildingName: string = '';
  grantedTo: string = '';

  get isBarangayCertification(): boolean {
  return (this.selectedTemplateTitle || '').toLowerCase().includes('certification');
}
get isConstructionClearance(): boolean {
  return (this.selectedTemplateTitle || '').toLowerCase().includes('construction');
}

get isFencingClearance(): boolean {
  return (this.selectedTemplateTitle || '').toLowerCase().includes('fencing');
}

businessName: string = '';

get isBusinessClearance() {
  return this.selectedTemplateTitle.toLowerCase().includes('business');
}

 installationName: string = '';
 isWaterInstallation: boolean = false;

  selectedRequestForTemplate: any = null;
  
templateOrder: string[] = [
  'clearance',
  'indigency',
  'residency',
  'certification',
  'business',
  'construction',
  'fencing',
  'water',
  'electrical'
];

specialRedTemplates = [
  'Barangay Clearance',
  'Business Clearance',
  'Construction Clearance',
  'Fencing Clearance',
  'Water Installation Clearance',
  'Electrical Installation Clearance'
];

  constructor(
    private sanitizer: DomSanitizer,
    private templateService: TemplateService,
    private router: Router,
    private alertController: AlertController,
    private residentService: ResidentService,
    private officialService: OfficialsService,
    private notificationService: NotificationService,
    private userService: UserService,
    private cd: ChangeDetectorRef
  ) {}

 async ngOnInit() {
    setInterval(() => (this.today = new Date()), 1000);

    this.loading = true;
    await this.loadResidents();
    await this.loadTemplates();
    await this.loadOfficials();
    this.loading = false;
  }

  ngOnDestroy() {
    if (this.notificationInterval) clearInterval(this.notificationInterval);
  }

   openDatePicker() {
  this.showDatePicker = true;
}

toggleDatePicker() {
  this.showDatePicker = !this.showDatePicker; // toggle visibility
}

onDateSelected(event: any) {
  this.showDatePicker = false; // hide after selection
  this.calamityDate = event.detail.value;

  this.formattedCalamityDate = new Date(this.calamityDate).toLocaleDateString('en-US', {
  month: 'long', // text month
  day: 'numeric', // numeric day
  year: 'numeric' // numeric year
});

}

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: any) {
    if (!event.target.closest('.notification-wrapper')) {
      this.showNotifications = false;
    }
  }

   
    convertPhoto(photo: string): string {
  if (!photo) return "assets/default-avatar.png";

  // Clean spaces and quotes
  let clean = photo.replace(/[\s\r\n]+/g, "").replace(/^"(.*)"$/, "$1");

  // If it's already a valid URL, return it
  if (clean.startsWith("http://") || clean.startsWith("https://")) {
    return clean;
  }

  // If it's already a data URL, return it
  if (clean.startsWith("data:image")) {
    return clean;
  }

  // Otherwise treat as raw base64
  return `data:image/jpeg;base64,${clean}`;
}


async loadOfficials() {
  try {
    this.officials = await lastValueFrom(this.officialService.getOfficials());
  } catch (err) {
    console.error('Failed to load officials:', err);
    this.officials = [];
  }
}
  // ------------------------ Templates ------------------------
async loadTemplates() {
  try {
    const data: any[] = await lastValueFrom(this.templateService.getTemplates());

    const usedIds = new Set<number>();
    const orderedTemplates: any[] = [];

    const titleMap: Record<string, string> = {
      clearance: 'Barangay Clearance',
      indigency: 'Certificate of Indigency',
      residency: 'Certificate of Residency',
      certification: 'Barangay Certification',
      business: 'Business Clearance',
      construction: 'Construction Clearance',
      fencing: 'Fencing Clearance',
      water: 'Water Installation Clearance',
      electrical: 'Electrical Installation Clearance'
    };

    this.templateOrder.forEach(key => {
      const exactTitle = titleMap[key];
      const match = data.find(
        t => !usedIds.has(t.id) && (t.title || t.name || '') === exactTitle
      );
      if (match) {
        orderedTemplates.push(match);
        usedIds.add(match.id);
      }
    });

    const remainingTemplates = data.filter(t => !usedIds.has(t.id));
    this.templates = [...orderedTemplates, ...remainingTemplates];

const defaultTemplate = this.templates.find(t => t.title === 'Barangay Clearance') || this.templates[0];
this.selectedTemplate = defaultTemplate.id;

if (!this.selectedRequestForTemplate) this.selectedRequestForTemplate = {};
this.selectedRequestForTemplate.templateId = defaultTemplate.id;
this.selectedRequestForTemplate.templateContent = defaultTemplate.content;

this.showDashed = defaultTemplate.title === 'Barangay Clearance';

this.underlineOffice = !this.showDashed;

this.updateLivePreview();

  } catch (err) {
    console.error('Failed to load templates:', err);
  }
}

onTemplateChange(templateId: number) {
  this.selectedTemplate = templateId;

  
  const templateObj = this.templates.find(t => t.id === templateId);
  if (templateObj) {
    if (!this.selectedRequestForTemplate) this.selectedRequestForTemplate = {};
    this.selectedRequestForTemplate.templateId = templateObj.id;
    this.selectedRequestForTemplate.templateContent = templateObj.content;

    this.showDashed = templateObj.title === 'Barangay Clearance';
    this.underlineOffice = !this.showDashed;

    if (!templateObj.title.toLowerCase().includes('residency')) {
      this.yearsOfStay = 0;
    }

    this.isWaterInstallation = templateObj.title === 'Water Installation Clearance';

    this.updateLivePreview();
  }
}
// ------------------------ LIVE PREVIEW ------------------------
  updateLivePreview() {
    const t = this.templates.find(t => t.id === this.selectedTemplate);
    if (!t) return;

    const user = this.selectedRequestForTemplate?.user;

    const name = user ? `${user.first_name} ${user.last_name}` : '';
    const purok = user?.purok || '';
    const photoUrl = user?.photo || '';
    const homeAddress = user ? `${purok}, ${user.barangay}, ${user.city}` : '';
    const issuedDateHtml = this.formatIssuedDate(new Date());
    const purposeText = (this.purpose || 'N/A').toUpperCase();
    const remarksText = (this.remarks || 'N/A').toUpperCase();


    const dob = user?.dob ? this.formatDob(user.dob).toUpperCase() : 'N/A';
    const pob = user?.place_of_birth ? user.place_of_birth.toUpperCase() : 'N/A';

    let content = t.content || '';


  // ---------------- Common Replacements ----------------
  content = content
    .replace(/NAME:/g, `NAME: <b>${name}</b>`)
    .replace(/HOME ADDRESS:/g, `HOME ADDRESS: <b>${homeAddress}</b>`)
     .replace(/\(purok\)/g, purok)
    .replace(/_________________/g, name);

// ---------------- Purpose & Remarks (ONLY for Barangay Clearance) ----------------
if ((t.title || '').toLowerCase().includes('barangay clearance')) {

  const user = this.selectedRequestForTemplate?.user;
  content = content.replace(/PURPOSE:/g, `PURPOSE: <b>${purposeText}</b>`);
  content = content.replace(/REMARKS:/g, `REMARKS: <b>${remarksText}</b>`);
  content = content.replace(/DATE OF BIRTH:/g, `DATE OF BIRTH: <b>${dob}</b>`);
  content = content.replace(/PLACE OF BIRTH:/g, `PLACE OF BIRTH: <b>${pob}</b>`);

  const today = new Date();
  const day = today.getDate();
  const month = today.toLocaleString('default', { month: 'long' });
  const year = today.getFullYear();
  content = content.replace(/Date Issued:/i, `Date Issued: <b>${month} ${day}, ${year}</b>`);

  // ✅ Step 6: Insert photo if available
      if (user?.photo) {
  const photoSrc = this.convertPhoto(user.photo);

  content = content.replace(
  /(insert\s*image\s*here|photo\s*here|insert\s*photo)/gi,
  `<img src="${photoSrc}" style="max-width:200px;max-height:150px;">`
);
      }

} else {
  content = content.replace(/REMARKS:\s*/g, '');
  content = content.replace(/\n\s*\n/g, '\n');
}

// ---------------- Certificate of Indigency-Specific Fixes ----------------
if ((t.title || '').toLowerCase().includes('indigency')) {
  const nameFormatted = `<b>${name}</b>`;
  const purokFormatted = purok?.toUpperCase() || '';
  const barangay = user?.barangay?.toUpperCase() || 'BARANGAY';
  const city = user?.city?.toUpperCase() || 'MUNICIPALITY/CITY';
  const purposeText = (this.purpose || 'state here where you ask for assistance').toUpperCase();

  content = content.replace(
    /(This is to certify that\s+)(.*?)(,)/i,
    `$1${nameFormatted}$3`
  );

  const addressLine = purokFormatted
    ? `${purokFormatted}, ${barangay}, ${city}`
    : `${barangay}, ${city}`;
  content = content.replace(
    /resident of\s+.*?,\s*Barangay/i,
    `resident of ${addressLine}`
  );

  content = content.replace(
    /(for\s+)(Financial\/Medical Assistance)/i,
    `$1<b>$2</b>`
  );

  content = content.replace(
    /\(state here where and the purpose\)/i,
    `<b>${purposeText}</b>`
  );

  const today = new Date();
  const day = today.getDate();
  const month = today.toLocaleString('default', { month: 'long' });
  const year = today.getFullYear();

  let suffix = 'th';
  if (day === 1 || day === 21 || day === 31) suffix = 'st';
  else if (day === 2 || day === 22) suffix = 'nd';
  else if (day === 3 || day === 23) suffix = 'rd';

const issuedDate = `<b>${day}<sup>${suffix}</sup> day</b> of <b>${month}, ${year}</b>`;
content = content.replace(/_+ day of _+,\s*\d{4}/, issuedDate);
}

// ---------------- Residency-Specific Fixes ---------------
if ((t.title || '').toLowerCase().includes('residency')) {
  const nameFormatted = `<b><u>${name.toUpperCase()}</u></b>`;

  content = content.replace(
    /This is to certify that\s+_{5,}/i,
    `This is to certify that ${nameFormatted}`
  );

  content = content.replace(
    /resident of\s+.*?,\s*Barangay/i,
    `resident of ${purok?.toUpperCase() || '___'}, BARANGAY`
  );

  content = content.replace(
    /for over___ years/i,
    `for over <b>${this.yearsOfStay || '___'}</b> years`
  );

  content = content.replace(
    /\(state here what calamity\)/i,
    `${this.calamity || '___'}`
  );

  content = content.replace(
    /\(date of the calamity happened\)/i,
    this.formattedCalamityDate || '___'
  );

const today = new Date();
const day = today.getDate();
const month = today.toLocaleString('default', { month: 'long' });
const year = today.getFullYear();

let suffix = 'th';
if (day === 1 || day === 21 || day === 31) suffix = 'st';
else if (day === 2 || day === 22) suffix = 'nd';
else if (day === 3 || day === 23) suffix = 'rd';

const issuedLine = `Issued this <b>${day}<sup>${suffix}</sup> day</b> of <b>${month}, ${year}</b> Barangay Tilha-ong, Consolacion, Cebu`;

content = content.replace(
  /Issued\s+this\s+__\s+day\s+of\s+_{5,},\s*2025\s+at\s+Barangay\s+Tilha-ong\s+Consolacion\s+Cebu/i,
  issuedLine
);

}

 // ---------------- Barangay Certification-Specific Fixes ----------------
if ((t.title || '').toLowerCase().includes('certification')) {

  
content = content.replace(
  /Lot owned by\s+_{2,}/i,
  `Lot owned by <b>${(this.ownedBy || 'N/A').toUpperCase()}</b>`
);

const purokFormatted = this.purok
  ? `Purok ${this.purok}` 
  : 'Purok N/A';

content = content.replace(
  /Purok\s+_{2,}/i, 
  purokFormatted
);

content = content.replace(
  /Tax Declaration No\.?\s*_{2,}/i,
  `<b>Tax Declaration No. ${(this.taxNo || 'N/A').toUpperCase()}</b>`
);
  
  content = content.replace(
    /Lot No\.?\s*_{2,}/i,
    `<b>Lot No. ${this.lotNo || 'N/A'}</b>`
  );
   
  content = content.replace(
    /area of\s+_{2,}/i,
    `area of <b>${this.area || 'N/A'}</b>`
  );

 content = content.replace(
  /request of\s+[A-Za-z\s.]*_+/i,
  `request of <b>${this.fullName || 'N/A'}</b>`
);

  content = content.replace(/has NO CLAIMS AND CONFLICT OR COMPLAINT FILED/i, 
                            `has <b>NO CLAIMS AND CONFLICT OR COMPLAINT FILED</b>`);
const today = new Date();
const day = today.getDate();
const month = today.toLocaleString('default', { month: 'long' });
const year = today.getFullYear();

let suffix = 'th';
if (day === 1 || day === 21 || day === 31) suffix = 'st';
else if (day === 2 || day === 22) suffix = 'nd';
else if (day === 3 || day === 23) suffix = 'rd';

const suffixHtml = `<sup>${suffix}</sup>`;
const issuedDateHtml = `Issued this <b>${day}${suffixHtml} day</b> of <b>${month}, ${year}</b> at Barangay Tilha-ong, Consolacion, Cebu.`;

content = content.replace(
  /Issued this\s+_{2,}\s+day of\s+_{2,},\s*2025/i,
  issuedDateHtml
);

}

 // ---------------- Business Clearance-Specific Fixes ----------------
if ((t.title || '').toLowerCase().includes('business')) {

  content = content.replace(
    /request of\s+_{5,}/i,
    `request of <b>${this.fullName || 'N/A'}</b>`
  );

content = content.replace(
  /\(name of business\)/i,
  `<b>${(this.businessName || 'NAME OF BUSINESS').toUpperCase()}</b>`
);

 content = content.replace(
    /Purok\s+_{5,}/i,
    `Purok ${this.purok || 'N/A'}`
  );
  

 const today = new Date();
const day = today.getDate();
const month = today.toLocaleString('default', { month: 'long' });
const year = today.getFullYear();

let suffix = 'th';
if (day === 1 || day === 21 || day === 31) suffix = 'st';
else if (day === 2 || day === 22) suffix = 'nd';
else if (day === 3 || day === 23) suffix = 'rd';

  const issuedDateHtml = `<b>${day}<sup>${suffix}</sup> day</b> of <b>${month}, ${year}</b>`;

  content = content.replace(
    /__ day of _____, 2025/i,
    issuedDateHtml
  );
}

 // ---------------- Barangay Certification-Specific Fixes ----------------
if ((t.title || '').toLowerCase().includes('certification')) {
  content = content.replace(
    /owned by\s+_{5,}/i,
    `owned by <b>${this.ownedBy || 'N/A'}</b>`
  );

  content = content.replace(
    /Purok\s+_{5,}/i,
    `Purok <b>${this.purok || 'N/A'}</b>`
  );

  content = content.replace(
    /Tax Declaration No\.\s*_{5,}/i,
    `Tax Declaration No.: <b>${this.taxNo || 'N/A'}</b>`
  );

  content = content.replace(
    /Lot No\.\s*_{5,}/i,
    `Lot No.: <b>${this.lotNo || 'N/A'}</b>`
  );

  content = content.replace(
    /area of\s+_{5,}/i,
    `area of <b>${this.area || 'N/A'}</b>`
  );

  // ✔ FIXED — properly replaces "request of ________"
  content = content.replace(
    /request of\s+[_A-Za-z\s]+/i,
    `request of <b>${this.fullName || 'N/A'}</b>`
  );

  const today = new Date();
  const day = today.getDate();
  const month = today.toLocaleString('default', { month: 'long' });
  const year = today.getFullYear();

  let suffix = 'th';
  if (day === 1 || day === 21 || day === 31) suffix = 'st';
  else if (day === 2 || day === 22) suffix = 'nd';
  else if (day === 3 || day === 23) suffix = 'rd';

  const issuedDateHtml = `<b>${day}<sup>${suffix}</sup> day</b> of <b>${month}, ${year}</b>`;

  content = content.replace(
    /___ day of _____, 2025/i,
    issuedDateHtml
  );
}

// ---------------- Construction Clearance-Specific Fixes ----------------
if ((t.title || '').toLowerCase().includes('construction')) {
  const grantedTo = (this.grantedTo || 'N/A').toUpperCase(); 
  const fullNameFormatted = (this.fullName || 'N/A').toUpperCase();
 const buildingNameFormatted = this.buildingName || 'N/A';
  const lotNoFormatted = (this.lotNo || 'N/A').toUpperCase();
  const oldLotNoFormatted = (this.oldLotNo || 'N/A').toUpperCase();
  const taxNoFormatted = (this.taxNo || 'N/A').toUpperCase();
  const areaFormatted = this.area || 'N/A';

content = content.replace(
  /granted to\s+_{3,}\s*\(SPS\)/i,
  `granted to <b>${this.grantedTo?.toUpperCase()} (SPS)</b>`
);

content = content.replace(
  /_______ Building/i,
  `<b>${buildingNameFormatted} Building</b>`
);

content = content.replace(
  /Lot No\.\s*_{2,}/i,
  `<b>Lot No. ${lotNoFormatted}</b>`
);

  content = content.replace(
    /\(__-old\)/i,
    `<b>(${oldLotNoFormatted}-old)</b>`
  );

  content = content.replace(
    /Tax Declaration No\.\s*_____/i,
    `<b>Tax Declaration No. ${taxNoFormatted}</b>`
  );

  content = content.replace(
    /total area of\s*_{3,}\s*square meters[\s\S]*personal request of\s*_{3,}/i,
    `total area of <b>${areaFormatted}</b> square meters\n\npersonal request of <b>${fullNameFormatted}</b>`
  );

  content = content.replace(
    /N\/A \(SPS\)/i,
    `<b>${fullNameFormatted} (SPS)</b>`
  );

const today = new Date();
const day = today.getDate();
const month = today.toLocaleString('default', { month: 'long' });
const year = today.getFullYear();

let suffix = 'th';
if (day === 1 || day === 21 || day === 31) suffix = 'st';
else if (day === 2 || day === 22) suffix = 'nd';
else if (day === 3 || day === 23) suffix = 'rd';

const suffixHtml = `<sup>${suffix}</sup>`;
const issuedDateHtml = `Given this <b>${day}${suffixHtml} day</b> of <b>${month}, ${year}</b>, at Barangay Tilha-ong Consolacion Cebu.`;

content = content.replace(
  /Given this\s+_{3}\s+day of\s+_{7}, 2025, at Barangay Tilha-ong Consolacion Cebu\./i,
  issuedDateHtml
);
}

// ---------------- Fencing Clearance-Specific Fixes ----------------
if ((t.title || '').toLowerCase().includes('fencing')) {
  const user = this.selectedRequestForTemplate?.user;

  const fullNameFormatted = user 
    ? `${user.first_name} ${user.last_name}`.toUpperCase()
    : 'N/A';
  
  const purokFormatted = (user?.purok || 'N/A');
  const taxNoFormatted = (this.taxNo || 'N/A').toUpperCase();
  const lotNoFormatted = (this.lotNo || 'N/A').toUpperCase();
  const areaFormatted = this.area || 'N/A';

  content = content.replace(
    /granted to\s+_{2,}/i,
    `granted to <b>${fullNameFormatted}</b>`
  );

   content = content.replace(
    /Purok\s+_{2,}/i,
    `${purokFormatted}`
  );

  content = content.replace(
    /Tax Declaration No\.\s*_{2,}/i,
    `<b>Tax Declaration No. ${taxNoFormatted}</b>`
  );

  content = content.replace(
    /Lot No\.\s*_{2,}/i,
    `<b>Lot No. ${lotNoFormatted}</b>`
  );

  content = content.replace(
    /area of\s+_{2,}/i,
    `area of <b>${areaFormatted}</b>`
  );

  // DATE FIX
  const today = new Date();
  const day = today.getDate();
  const month = today.toLocaleString('default', { month: 'long' });
  const year = today.getFullYear();

  let suffix = 'th';
  if ([1, 21, 31].includes(day)) suffix = 'st';
  else if ([2, 22].includes(day)) suffix = 'nd';
  else if ([3, 23].includes(day)) suffix = 'rd';

  // FIXED DATE PATTERN
  content = content.replace(
    /this\s+_{2,}\s+day\s+of\s+_{2,},\s*year\s*_{2,}/i,
    `this <b>${day}<sup>${suffix}</sup> day</b> of <b>${month}</b>, <b>${year}</b>`
  );
}

// ---------------- Electrical Installation Clearance-Specific Fixes ----------------
if ((t.title || '').toLowerCase().includes('electrical')) {

  const fullNameFormatted = (name || 'N/A').toUpperCase();
   const purokFormatted = (purok || 'N/A');

  content = content.replace(
    /granted to\s+_{2,}/i,
    `granted to <b>${fullNameFormatted}</b>`
  );

  // FIXED — correctly replace: Purok _________,
  content = content.replace(
    /Purok\s+_{2,},/i,
    `${purokFormatted},`
  );

 // DATE FIX
const today = new Date();
const day = today.getDate();
const month = today.toLocaleString('default', { month: 'long' });
const year = today.getFullYear();

let suffix = 'th';
if ([1, 21, 31].includes(day)) suffix = 'st';
else if ([2, 22].includes(day)) suffix = 'nd';
else if ([3, 23].includes(day)) suffix = 'rd';

const issuedDateHtml =
  `Given this <b>${day}<sup>${suffix}</sup> day</b> of <b>${month}, ${year}</b> ` +
  `at Barangay Tilha-ong, Consolacion, Cebu.`;

// ✔ MATCHES EXACT TEMPLATE: "Given this ___ day of ______, 2025"
content = content.replace(
  /Given this\s+_{3,}\s*day\s*of\s*_{3,},\s*2025/i,
  issuedDateHtml
);

// ✔ Remove any accidental duplication
content = content.replace(/Given this\s+Given this/i, 'Given this');

}

// ---------------- Water Installation Clearance Fix ----------------
if ((t.title || '').toLowerCase().includes('water')) {

  const fullNameFormatted = (name || 'N/A').toUpperCase();
  const installationNameFormatted = (this.installationName || 'N/A').toUpperCase();
  const purokFormatted = purok || 'N/A';

  const today = new Date();
  const day = today.getDate();
  const month = today.toLocaleString('default', { month: 'long' });
  const year = today.getFullYear();

  let suffix = 'th';
  if (day === 1 || day === 21 || day === 31) suffix = 'st';
  else if (day === 2 || day === 22) suffix = 'nd';
  else if (day === 3 || day === 23) suffix = 'rd';

  const suffixHtml = `<sup>${suffix}</sup>`;
  const issuedDateHtml = `Given this <b>${day}${suffixHtml} day</b> of <b>${month}</b>, year <b>${year}</b> at Barangay Tilha-ong, Consolacion Cebu`;

  content = content.replace(
    /granted to\s+_{5,}/i,
    `granted to <b>${fullNameFormatted}</b>`
  );

  content = content.replace(
    /installation of\s+_{5,}/i,
    `installation of <b>${installationNameFormatted}</b>`
  );

  content = content.replace(
    /at\s+_{5,},/i,
    `at ${purokFormatted},`
  );

  content = content.replace(
    /Given this\s+___ day of _________, year _____/i,
    issuedDateHtml
  );
}

  // ---------------- Insert purok for lines with "of Barangay" ----------------
  content = content.replace(
    /(of\s+)(Barangay)/i,
    `$1${purok}, $2`
  );

  // ---------------- Title Color ----------------
  const titleColor = this.specialRedTemplates.includes(t.title)
  ? 'red'
  : 'blue';

  this.livePreviewHtml = this.sanitizer.bypassSecurityTrustHtml(`
    <h1 style="color: ${titleColor}; text-align:center; text-transform:uppercase;">
      ${t.title}
    </h1>
    ${content}
  `);
}

formatIssuedDate(date: Date): string {
  const day = date.getDate();
  const month = date.toLocaleString('default', { month: 'long' });
  const year = date.getFullYear();

  let suffix = 'th';
  if (day === 1 || day === 21 || day === 31) suffix = 'st';
  else if (day === 2 || day === 22) suffix = 'nd';
  else if (day === 3 || day === 23) suffix = 'rd';

  return `<u>${day}<sup>${suffix}</sup></u> of <u>${month}</u>, ${year}`;
}

formatDob(dateString: string): string {
  if (!dateString) return 'N/A';

  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;

  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  };

  return date.toLocaleDateString('en-US', options);
}

formatCalamityDate(dateString: string): string {
  if (!dateString) return '___';

  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '___';

  const options: Intl.DateTimeFormatOptions = { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  };
  return date.toLocaleDateString('en-US', options);
}

  // ------------------------ Residents ------------------------
  async loadResidents() {
    try {
      const data: any[] = await this.residentService.getApprovedResidents();
      this.residents = (data || []).map(r => ({
        ...r,
        first_name: r.first_name || r.firstName || '',
        middle_name: r.middle_name || r.middleName || '',
        last_name: r.last_name || r.lastName || '',
        purok: r.purok || 'N/A',
        photo: (() => {
  if (!r.photo) return 'assets/default-avatar.png';

  const p = r.photo.trim();

  // If base64 → return as-is
  if (p.startsWith('data:image')) return p;

  // If already base64 but without prefix → add prefix
  if (/^[A-Za-z0-9+/=]+$/.test(p)) {
    return `data:image/jpeg;base64,${p}`;
  }

  // If a file path → append server URL
  return `http://3.27.16.239:8000/${p.replace(/^\/+/, '')}`;
})(),

        gender: r.gender || 'Male'
      }));

      if (this.fullName?.trim()) this.generateSuggestions(this.fullName);
    } catch (err) {
      console.error('Failed to load residents:', err);
    }
  }

  onSearchName(ev: any) {
    const q = (ev?.target?.value ?? '').toLowerCase().trim();
    this.fullName = ev?.target?.value ?? '';

    if (!q) {
      this.suggestions = [];
      this.loadingSuggestions = false;
      return;
    }

    this.loadingSuggestions = true;
    if (this.residents.length > 0) this.generateSuggestions(q);
  }

  generateSuggestions(query: string) {
    this.suggestions = this.residents
      .map(r => `${r.first_name} ${r.middle_name || ''} ${r.last_name}`.replace(/\s+/g, ' ').trim())
      .filter(name => name.toLowerCase().includes(query.toLowerCase()))
      .slice(0, 8);

    this.loadingSuggestions = false;
  }

  selectName(name: string) {
    this.fullName = name;
    this.suggestions = [];
    this.loadingSuggestions = false;

    const found = this.residents.find(r => {
      const n = `${r.first_name} ${r.middle_name || ''} ${r.last_name}`.replace(/\s+/g, ' ').trim();
      return n.toLowerCase() === name.toLowerCase();
    });

    if (found) this.setPreviewUser(found);
    else
      this.setPreviewUser({
        first_name: name.split(' ')[0] || '',
        middle_name: '',
        last_name: name.split(' ').slice(1).join(' ') || '',
        purok: this.purok || 'N/A',
        photo: 'assets/default-avatar.png',
        gender: 'Male'
      });

    this.updateLivePreview();
  }

  setPreviewUser(user: any) {
    if (!this.selectedRequestForTemplate) this.selectedRequestForTemplate = {};
    this.selectedRequestForTemplate.user = { ...user };
    this.selectedRequestForTemplate.user.purok = user.purok || this.purok || 'N/A';
    this.selectedRequestForTemplate.purpose = this.purpose;
    this.selectedRequestForTemplate.created_at = new Date().toISOString();

    this.updateLivePreview();
  }

  // ------------------------ Inputs ------------------------
  onPurokChange(value: string) {
    this.purok = value;
    if (!this.selectedRequestForTemplate) this.selectedRequestForTemplate = {};
    if (!this.selectedRequestForTemplate.user) this.selectedRequestForTemplate.user = {};
    this.selectedRequestForTemplate.user.purok = value;
    this.updateLivePreview();
  }

  onPurposeChange() {
    if (!this.selectedRequestForTemplate) this.selectedRequestForTemplate = {};
    this.selectedRequestForTemplate.purpose = this.purpose;
    this.updateLivePreview();
  }

  onRemarksChange() {
    if (!this.selectedRequestForTemplate) this.selectedRequestForTemplate = {};
    this.selectedRequestForTemplate.remarks = this.remarks;
    this.updateLivePreview();
  }
  // ------------------------ Sidebar & Navigation ------------------------
  toggleSidebar() { this.isSidebarCollapsed = !this.isSidebarCollapsed; }
  navigateTo(path: string) { this.router.navigate(['/' + path]); }

  async logout() {
    const alert = await this.alertController.create({
      header: 'Logout',
      message: 'Are you sure you want to logout?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Logout', handler: () => { localStorage.clear(); this.router.navigate(['/login']); } }
      ]
    });
    await alert.present();
  }

printCertificate() {
  const printArea = document.getElementById('walkinPrintArea');
  if (!printArea) return;

  const printWindow = window.open('', '_blank', 'width=900,height=1200');
  if (!printWindow) return;

  // Clone full HTML of your preview
  const content = printArea.innerHTML;

  // IMPORTANT: clone EXACT CSS so layout matches 100% on print
  const styles = `
    <style>
      * { font-family: "Times New Roman", serif; box-sizing: border-box; }

      body, html {
            font-family: "Times New Roman", serif;
            margin:0;
            padding:0;
            background:#fff;
          }
      @media print {
            body, html { -webkit-print-color-adjust:exact; print-color-adjust:exact; }

      a4-page { page-break-after: always; }
      }
      a4-page {
            position: relative;
            width:210mm;
            min-height:297mm;
            background: white;
            margin: 0 auto;
            box-shadow: 0 0 10px rgba(0,0,0,0.2);
            font-family: "Times New Roman", serif;
            display:flex;
            color: #000;
            overflow: hidden;
            box-sizing: border-box;
            page-break-after: always;
          }

       .inner-border {
            width: 200mm;
            height: 287mm;
            position: absolute;
            top: 0.2in;
            left: 0.2in;
            bottom: 0.2in;
            right: 0.2in;
            border:4px solid rgb(86,186,225);
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
          }

        .inner-border::before {
            content:"";
            position:absolute;
            top:0;
            left:180px; /* adjust to align with left-side */
            width:2px;
            height:100%;
            background-color:#56baf1;
          }

     .header { display:flex; justify-content:space-between; align-items:center; text-align: center; margin-bottom:12px; }
     .header-left { width:25%; text-align:center; flex-direction: column; display: flex; align-items: center; padding-top: 10px; }
     .header-logo { width:160px; height:160px; object-fit: contain; margin-top: 3mm; margin-bottom: 12px; }
     .header-left-h2 { font-size:14px; font-weight:bold; color:red; text-transform:uppercase; margin-top: 1px; text-align: center; margin-bottom: 40px; }
     .header-text { flex:1; text-align:center; }
     .header-text p, .header-text h1 { margin:0; font-size:14px; font-weight:bold; }
     .header-text h1 { font-size:18px; margin-top:6px; }
     .dashed-line {
            width: 100%;
            margin: 10px auto 0;
            border-top: 3px solid transparent;
            border-image: repeating-linear-gradient(
              to right,
              rgb(9,136,215) 0 12px,
              transparent 12px 20px
            ) 1;
          }
          .blue-text { color: blue; }
          .red-text { color: red; }
          .green-text { color: green; }
          .black-text { color: black; }

     .body-container { display:flex; gap:10px; height: 100%; }
     .left-side { width:25%; padding-right: 8px; text-align:center; display:flex; flex-direction:column; align-items:center; margin-top: 0; }
     .left-side ul { list-style:none; padding:0; margin:0; text-align: center; }
     .left-side li { margin-bottom:4px; font-size: 4px; line-height:1.6; }
     .left-side strong { display:block; font-size:10px; color:black; margin-bottom:2px; display: inline; }
     .left-side span { display:block; font-size:12px; color:#000; margin-bottom:6px; }
     .right-side { width:70%; padding-left:10px; }
    </style>
  `;

  printWindow.document.open();
  printWindow.document.write(`
    <html>
      <head>
        <title>Print Certificate</title>
        ${styles}
      </head>
      <body>
        ${content}
      </body>
    </html>
  `);
  printWindow.document.close();

  setTimeout(() => {
    printWindow.print();
    printWindow.close();
  }, 350);
}


}

