import { Component, OnInit, OnDestroy, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { 
  IonContent, IonButton, IonIcon,
  IonCard, IonCardHeader, IonCardTitle, IonCardContent
} from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { ResidentService, User } from '../../services/resident.service';
import { Chart, registerables } from 'chart.js';
import { DocumentRequestService } from 'src/app/services/document-request.service';


Chart.register(...registerables);

type AgeGroup = '18-25' | '26-35' | '36-45' | '46-60' | '60+';

@Component({
  selector: 'app-history-admin',
  templateUrl: './history-admin.page.html',
  styleUrls: ['./history-admin.page.scss'],
  standalone: true,
  imports: [
    IonContent, IonIcon, IonButton,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent,
    CommonModule, FormsModule
  ]
})
export class HistoryAdminPage implements OnInit, OnDestroy, AfterViewInit {
  
  today = new Date();
  intervalId: any;

  // ---------------- Sidebar ----------------
  isSidebarCollapsed = false;

  // ---------------- Filters ----------------
  filterSearch: string = '';
  filterStatus: string = 'all';
  filterDateFrom: string = '';
  filterDateTo: string = '';
  filterType: string = 'all';
  selectedMonthYear: string = '';
  selectedMonthName: string = '';
  selectedMonth: string = '';
  months: string[] = [
    'January','February','March','April','May','June',
    'July','August','September','October','November','December'
  ];
  years: number[] = [];
  selectedYear: number = new Date().getFullYear();
  
  // ---------------- Users ----------------
  users: User[] = [];
  filteredUsers: User[] = [];
  pagedUsers: User[] = [];
  currentPage: number = 0;
  rowsPerPage: number = 5;
  rowsOptions = [5, 10, 20];
  sortColumn: string = '';
  sortDirection: string = 'asc';

  // ---------------- Stats ----------------
  registrationCount = 0;
  stats: { male: Record<AgeGroup, number>, female: Record<AgeGroup, number> } = {
    male: { '18-25':0,'26-35':0,'36-45':0,'46-60':0,'60+':0 },
    female: { '18-25':0,'26-35':0,'36-45':0,'46-60':0,'60+':0 }
  };

  // ---------------- Charts ----------------
  documentChartData: { type: string, count: number }[] = [];
  purokChartData: { purok: string, count: number }[] = [];
  monthlyChart: Chart | undefined;
  dailyChartInstance: Chart | undefined;

  @ViewChild("ageGenderChart") ageGenderChart!: ElementRef<HTMLCanvasElement>;
  ageGenderChartInstance: Chart | undefined;

  @ViewChild("certificationChart") certificationChart!: ElementRef<HTMLCanvasElement>;
  chart: Chart | undefined;
  
  lastMonthCount: number = 0;
  
  constructor(
    private router: Router,
    private alertController: AlertController,
    private documentRequestService: DocumentRequestService,
    private residentService: ResidentService
  ) {}

  // ---------------- Lifecycle ----------------
  async ngOnInit() {
    const now = new Date();
    this.selectedMonthYear = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    this.selectedMonthName = now.toLocaleString('default',{month:'long'});
    this.selectedMonth = this.selectedMonthName;

    this.populateYears();
    await this.loadUsers();
    this.updateStats();
    await this.updateExtraCounts();
  }

  ngAfterViewInit() {
    this.initMonthlyChart();
    this.buildCertificationChart();
    this.buildAgeGenderChart();
  }

  ngOnDestroy() {
    if (this.intervalId) clearInterval(this.intervalId);
  }

  // ---------------- Sidebar ----------------
  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
    const container = document.querySelector('.container');
    container?.classList.toggle('sidebar-collapsed', this.isSidebarCollapsed);
    document.querySelector('.sidebar')?.classList.toggle('collapsed', this.isSidebarCollapsed);
  }

  // ---------------- Users & Filters ----------------
async loadUsers() {
  try {
    const residents = await this.residentService.getAllResidents();
    console.log('Residents from DB:', residents); // <-- check this

    this.users = residents
      .filter(r => r.role === 'resident' && r.dob && r.gender)
      .map(u => ({ ...u, name: `${u.first_name} ${u.last_name}` }));


    this.applyFilters();
  } catch (e) {
    console.error('Error loading residents:', e);
  }
}


  applyFilters() {
    this.filteredUsers = this.users.filter(u => {
      const matchesSearch = u.name.toLowerCase().includes(this.filterSearch.toLowerCase());
      const matchesStatus = this.filterStatus==='all' || u.status===this.filterStatus;
      const matchesType = this.filterType==='all' || u.type===this.filterType;
      const matchesDateFrom = !this.filterDateFrom || (u.created_at && u.created_at>=this.filterDateFrom);
      const matchesDateTo = !this.filterDateTo || (u.created_at && u.created_at<=this.filterDateTo);
      return matchesSearch && matchesStatus && matchesType && matchesDateFrom && matchesDateTo;
    });

    this.sortTable(this.sortColumn as keyof User);
    this.currentPage = 0;
    this.updatePagination();
    this.updateStats();
    this.calculateChartData();
    this.buildAgeGenderChart();
    this.buildCertificationChart();
  }

  // ---------------- Pagination ----------------
  updatePagination() {
    const start = this.currentPage*this.rowsPerPage;
    const end = start+this.rowsPerPage;
    this.pagedUsers = this.filteredUsers.slice(start,end);
  }
  prevPage() { if(this.currentPage>0){this.currentPage--; this.updatePagination();} }
  nextPage() { if((this.currentPage+1)*this.rowsPerPage<this.filteredUsers.length){this.currentPage++; this.updatePagination();} }

  // ---------------- Sorting ----------------
  sortTable(column: keyof User) {
    if(!column) return;
    this.sortDirection = (this.sortColumn===column) ? (this.sortDirection==='asc'?'desc':'asc') : 'asc';
    this.sortColumn = column;
    this.filteredUsers.sort((a,b)=>{
      const valA=(a[column]||'').toString().toLowerCase();
      const valB=(b[column]||'').toString().toLowerCase();
      return valA<valB ? (this.sortDirection==='asc'?-1:1) : valA>valB ? (this.sortDirection==='asc'?1:-1) : 0;
    });
    this.updatePagination();
  }
  getSortIcon(column:string){ return this.sortColumn===column ? (this.sortDirection==='asc'?'sort-asc':'sort-desc') : ''; }

  // ---------------- Stats ----------------
  updateStats() {
    this.registrationCount = this.filterByMonth(this.filteredUsers,this.selectedMonthYear).length;
    this.calculateStatsForUsers(this.filteredUsers);
  }

 private calculateStatsForUsers(users: User[], filterApproved = true) {
  this.stats = {
    male: { '18-25':0,'26-35':0,'36-45':0,'46-60':0,'60+':0 },
    female: { '18-25':0,'26-35':0,'36-45':0,'46-60':0,'60+':0 }
  };

  const yearNow = new Date().getFullYear();
  const filteredUsers = filterApproved ? users.filter(u => u.status?.toLowerCase() === 'approved') : users;

  filteredUsers.forEach(u => {
    if (!u.dob || !u.gender) return;

    const age = yearNow - new Date(u.dob).getFullYear();
    let ageGroup: AgeGroup | null = null;

    if (age >= 18 && age <= 25) ageGroup = '18-25';
    else if (age >= 26 && age <= 35) ageGroup = '26-35';
    else if (age >= 36 && age <= 45) ageGroup = '36-45';
    else if (age >= 46 && age <= 60) ageGroup = '46-60';
    else if (age > 60) ageGroup = '60+';

    const genderKey = u.gender.toLowerCase().startsWith('f') ? 'female' : 'male';
    if (ageGroup) this.stats[genderKey][ageGroup]++;
  });
}

  private filterByMonth(users:User[],monthYear:string){
    if(!monthYear) return users;
    const [y,m]=monthYear.split('-').map(Number);
    return users.filter(u=>u.created_at && new Date(u.created_at).getFullYear()===y && new Date(u.created_at).getMonth()+1===m);
  }

  // ---------------- Chart Data ----------------
  calculateChartData(){
    const docMap:Record<string,number>={};
    this.filteredUsers.forEach(u=>{if(u.type) docMap[u.type]=(docMap[u.type]||0)+1});
    this.documentChartData=Object.keys(docMap).map(k=>({type:k,count:docMap[k]}));

    const purokMap:Record<string,number>={};
    this.filteredUsers.forEach(u=>{if(u.purok) purokMap[u.purok]=(purokMap[u.purok]||0)+1});
    this.purokChartData=Object.keys(purokMap).map(k=>({purok:k,count:purokMap[k]}));
  }

 buildAgeGenderChart() {
  if (!this.ageGenderChart) return;
  if (this.ageGenderChartInstance) this.ageGenderChartInstance.destroy();

  const labels: AgeGroup[] = ['18-25','26-35','36-45','46-60','60+'];
  const maleCounts = labels.map(l => this.stats.male[l]);
  const femaleCounts = labels.map(l => this.stats.female[l]);

  this.ageGenderChartInstance = new Chart(this.ageGenderChart.nativeElement, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Male', data: maleCounts, backgroundColor: '#4C8DFF' },
        { label: 'Female', data: femaleCounts, backgroundColor: '#FF6B6B' }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { x: { stacked:true }, y: { stacked:true, beginAtZero:true } },
      plugins: { legend: { position:'top' }, tooltip: { mode:'index', intersect:false } }
    }
  });
}

async buildCertificationChart() {
  if (!this.certificationChart) return;
  if (this.chart) this.chart.destroy();

  // Fetch all document requests from DB
  const requests = await this.documentRequestService.getAllRequests();

  // Filter by selected month if any
  let filtered = requests;
  if (this.selectedMonth) {
    const monthIndex = this.months.indexOf(this.selectedMonth); // 0-based
    filtered = requests.filter(r => {
      if (!r.created_at) return false;
      const date = new Date(r.created_at);
      return date.getMonth() === monthIndex;
    });
  }

  // Count requests per document type
  const docCounts: Record<string, number> = {};
  filtered.forEach(r => {
    if (r.documentType) docCounts[r.documentType] = (docCounts[r.documentType] || 0) + 1;
  });

  // Prepare labels and data
  const labels = Object.keys(docCounts);
  const data = Object.values(docCounts);

  // Optional: generate colors for each bar
  const colors = labels.map((_, i) => `hsl(${(i * 50) % 360}, 70%, 50%)`);

  this.chart = new Chart(this.certificationChart.nativeElement, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Document Requests',
        data,
        backgroundColor: colors
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true } },
      plugins: { legend: { display: false } }
    }
  });
}


 async initMonthlyChart() {
  const ctx = document.getElementById('monthlyChart') as HTMLCanvasElement;
  if (!ctx) return;

  const labels = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const requests = await this.documentRequestService.getAllRequests(); // <-- DB connection

  const year = new Date().getFullYear();
  const counts = new Array(12).fill(0);

  requests.forEach(req => {
    if (!req.created_at) return;
    const date = new Date(req.created_at);
    if (date.getFullYear() === year) {
      counts[date.getMonth()]++; // increment count for that month
    }
  });

  // Highlight month with highest requests
  const maxRequests = Math.max(...counts);
  const maxMonthIndex = counts.indexOf(maxRequests);
  const pointColors = counts.map((c, i) => i === maxMonthIndex ? '#FF6B6B' : '#6c63ff');

  if (this.monthlyChart) this.monthlyChart.destroy();

  this.monthlyChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Document Requests',
        data: counts,
        borderColor: '#6c63ff',
        backgroundColor: 'rgba(108,99,255,0.2)',
        fill: true,
        tension: 0.3,
        pointBackgroundColor: pointColors,
        pointRadius: 5
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true }, x: { grid: { display: false } } },
      plugins: { legend: { display: true }, tooltip: { enabled: true } }
    }
  });
}



  hideDailyChart(){ this.dailyChartInstance?.destroy(); }

 async onStatsMonthChange() {
  if (!this.selectedMonthYear) return;

  // Update selectedMonthName dynamically
  const [yearStr, monthStr] = this.selectedMonthYear.split('-');
  const monthIndex = Number(monthStr) - 1;
  const year = Number(yearStr);
  this.selectedMonthName = this.months[monthIndex]; // update display name

  // Filter users by selected month
  const usersThisMonth = this.filterByMonth(this.users, this.selectedMonthYear);

  // Update registration count & stats
  this.registrationCount = usersThisMonth.filter(u => u.status?.toLowerCase() === 'approved').length;
  this.updateStatsAndChart(usersThisMonth);

  // Update lastMonthCount (optional)
  await this.updateLastMonthCount();
}

updateStatsAndChart(users: User[]) {
  this.calculateStatsForUsers(users, false); // pass flag to skip approved filter
  this.buildAgeGenderChart();
}



  updateChart(){
    this.calculateChartData();
    this.buildAgeGenderChart();
    this.buildCertificationChart();
  }

  // ---------------- Stats ----------------
cycleBinCount: number = 0;

// ---------------- In ngOnInit or in a method ----------------
async updateExtraCounts() {
  const users = await this.residentService.getAllResidents();

  // Last month count
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthYear = lastMonth.getFullYear();
  const lastMonthMonth = lastMonth.getMonth() + 1;

  this.lastMonthCount = users.filter(u => {
    if (!u.created_at) return false;
    const date = new Date(u.created_at);
    return date.getFullYear() === lastMonthYear && (date.getMonth() + 1) === lastMonthMonth;
  }).length;

  // Cycle Bin count (assuming 'status' === 'deleted' for cycle bin)
  this.cycleBinCount = users.filter(u => u.status?.toLowerCase() === 'deleted').length;
}

async updateLastMonthCount() {
    try {
      const requests = await this.documentRequestService.getAllRequests();
      if (!this.selectedMonthYear) return;

      const [yearStr, monthStr] = this.selectedMonthYear.split('-');
      const year = Number(yearStr);
      const month = Number(monthStr);

      this.lastMonthCount = requests.filter(r => r.created_at &&
        new Date(r.created_at).getFullYear() === year &&
        (new Date(r.created_at).getMonth()+1) === month &&
        ['completed','cancelled','rejected'].includes(r.status?.toLowerCase() || '')
      ).length;

    } catch (err) {
      console.error('Failed to update last month count:', err);
    }
  }


  // ---------------- Navigation ----------------
  activePage: string='history-admin';
  navigateTo(route:string){ this.activePage=route; this.router.navigate([`/${route}`]); }
  goToDashboard(){ this.navigateTo('secretary-dashboard'); }
  goToHistory(){ this.navigateTo('history-admin'); }
  goToRegistration(){ this.navigateTo('registration'); }
  goToRegDashboard(){ this.navigateTo('registration-dashboard'); }
  goToUserRequest(){ this.navigateTo('user-request'); }
  goToLastMonth(){ this.navigateTo('month-history'); }
  goToCycleBin(){ this.navigateTo('history-cycle-bin'); }
  goToRegHistory(){ this.navigateTo('reg-history'); }

  async logout(){
    const alert = await this.alertController.create({
      header:'Logout',
      message:'Are you sure you want to logout?',
      buttons:[
        {text:'Cancel',role:'cancel'},
        {text:'Logout',handler:()=>{localStorage.clear(); this.router.navigate(['/splash']).then(()=>{setTimeout(()=>this.router.navigate(['/login']),1500);});}}
      ]
    });
    await alert.present();
  }

  // ---------------- Helpers ----------------
  populateYears(){
    const currentYear = new Date().getFullYear();
    for(let y=2025;y<=currentYear;y++) this.years.push(y);
    this.selectedYear=currentYear;
  }

  get totalResidentsThisMonth(): number {
  const maleTotal = Object.values(this.stats.male).reduce((sum, val) => sum + val, 0);
  const femaleTotal = Object.values(this.stats.female).reduce((sum, val) => sum + val, 0);
  return maleTotal + femaleTotal;
}


}

