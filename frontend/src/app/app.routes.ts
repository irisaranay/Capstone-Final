import { Routes } from '@angular/router';
import { AuthGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: 'splash',
    loadComponent: () => import('./pages/splash/splash.page').then((m) => m.SplashPage),
  },
  {
    path: '',
    redirectTo: 'splash',
    pathMatch: 'full',
  },
  {
    path: 'registration',
    loadComponent: () => import('./pages/registration/registration/registration.page').then( m => m.RegistrationPage),
    canActivate: [AuthGuard],
    data: { roles: ['secretary'] }
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.page').then( m => m.LoginPage)
  },
  {
  path: 'forgot-password',
  loadComponent: () => import('./pages/forgot-password/forgot-password.page').then(m => m.ForgotPasswordPage)
  },
  {
  path: 'verify-code',
  loadComponent: () => import('./pages/verify-code/verify-code.page').then(m => m.VerifyCodePage)
},
  {
  path: 'resident-dashboard',
  loadComponent: () => import('./pages/resident-dashboard/resident-dashboard.page').then(m => m.ResidentDashboardPage), 
  canActivate: [AuthGuard],
  data: { roles: ['resident'] } 
},
{
  path: 'secretary-dashboard',
  loadComponent: () => import('./pages/secretary-dashboard/secretary-dashboard.page').then(m => m.SecretaryDashboardPage),
  canActivate: [AuthGuard],
  data: { roles: ['secretary'] }
},
{
  path: 'captain-dashboard',
  loadComponent: () => import('./pages/captain-dashboard/captain-dashboard.page').then(m => m.CaptainDashboardPage)
},
{
  path: 'profile',
  loadComponent: () => import('./pages/profile/profile.page').then(m => m.ProfilePage), 
  canActivate: [AuthGuard],
  data: { roles: ['resident'] } 
},
{
  path: 'request-document',
  loadComponent: () => import('./pages/request-document/request-document.page').then(m => m.RequestDocumentPage), 
  canActivate: [AuthGuard],
  data: { roles: ['resident'] } 
},
{
  path: 'template',
  loadComponent: () => import('./pages/template/template.page').then(m => m.TemplatePage),
  canActivate: [AuthGuard],
  data: { roles: ['secretary'] }
},
{
  path: 'user-registration',
  loadComponent: () => import('./pages/user-registration/user-registration.page').then(m => m.UserRegistrationPage),
  canActivate: [AuthGuard],
  data: { roles: ['secretary'] }
},
  {
    path: 'user-request',
    loadComponent: () => import('./pages/user-request/user-request.page').then( m => m.UserRequestPage),
    canActivate: [AuthGuard],
    data: { roles: ['secretary'] }
  },

  {
    path: 'request-log',
    loadComponent: () => import('./pages/request-log/request-log.page').then( m => m.RequestLogPage), 
    canActivate: [AuthGuard],
    data: { roles: ['resident'] } 
  },
  {
    path: 'history-admin',
    loadComponent: () => import('./pages/history-admin/history-admin.page').then( m => m.HistoryAdminPage),
    canActivate: [AuthGuard],
    data: { roles: ['secretary'] }
  },
  {
    path: 'residents',
    loadComponent: () => import('./pages/residents/residents.page').then( m => m.ResidentsPage),
    canActivate: [AuthGuard],
    data: { roles: ['secretary'] }
  },
  {
    path: 'walk-in',
    loadComponent: () => import('./pages/walk-in/walk-in.page').then( m => m.WalkInPage),
    canActivate: [AuthGuard],
    data: { roles: ['secretary'] }
  },
  {
    path: 'resident-profile',
    loadComponent: () => import('./pages/resident-profile/resident-profile.page').then( m => m.ResidentProfilePage),
    canActivate: [AuthGuard],
    data: { roles: ['secretary'] }
  },
  {
    path: 'admin-login',
    loadComponent: () => import('./pages/admin-login/admin-login.page').then( m => m.AdminLoginPage)
  },
  {
    path: 'month-history',
    loadComponent: () => import('./pages/month-history/month-history.page').then( m => m.MonthHistoryPage),
    canActivate: [AuthGuard],
    data: { roles: ['secretary'] }
  },
  {
    path: 'reg-history',
    loadComponent: () => import('./pages/reg-history/reg-history.page').then( m => m.RegHistoryPage),
    canActivate: [AuthGuard],
    data: { roles: ['secretary'] }
  },
  {
    path: 'history-cycle-bin',
    loadComponent: () => import('./pages/history-cycle-bin/history-cycle-bin.page').then( m => m.HistoryCycleBinPage),
    canActivate: [AuthGuard],
    data: { roles: ['secretary'] }
  },
  {
    path: 'settings',
    loadComponent: () => import('./pages/settings/settings.page').then( m => m.SettingsPage),
    canActivate: [AuthGuard],
    data: { roles: ['secretary'] }
  },
  {
    path: 'profile-update',
    loadComponent: () => import('./pages/profile-update/profile-update.page').then( m => m.ProfileUpdatePage), 
    canActivate: [AuthGuard],
    data: { roles: ['resident'] }   
  },
  {
    path: 'masterlist',
    loadComponent: () => import('./pages/masterlist/masterlist.page').then( m => m.MasterlistPage),
    canActivate: [AuthGuard],
    data: { roles: ['secretary'] }
  },
  {
    path: 'admin-forgot-otp',
    loadComponent: () => import('./pages/admin-forgot-otp/admin-forgot-otp.page').then( m => m.AdminForgotOtpPage)
  },
  {
    path: 'admin-forgot-password',
    loadComponent: () => import('./pages/admin-forgot-password/admin-forgot-password.page').then( m => m.AdminForgotPasswordPage)
  },
  {
    path: 'admin-reset-password',
    loadComponent: () => import('./pages/admin-reset-password/admin-reset-password.page').then( m => m.AdminResetPasswordPage)
  },
  {
    path: 'captain-registration',
    loadComponent: () => import('./pages/captain-registration/captain-registration.page').then( m => m.CaptainRegistrationPage)
  },
  {
    path: 'captain-residents',
    loadComponent: () => import('./pages/captain-residents/captain-residents.page').then( m => m.CaptainResidentsPage)
  },
  {
    path: 'captain-request',
    loadComponent: () => import('./pages/captain-request/captain-request.page').then( m => m.CaptainRequestPage)
  },
  {
    path: 'captain-walkin',
    loadComponent: () => import('./pages/captain-walkin/captain-walkin.page').then( m => m.CaptainWalkinPage)
  },
  {
    path: 'captain-template',
    loadComponent: () => import('./pages/captain-template/captain-template.page').then( m => m.CaptainTemplatePage)
  },
  {
    path: 'captain-history',
    loadComponent: () => import('./pages/captain-history/captain-history.page').then( m => m.CaptainHistoryPage)
  },
  {
    path: 'change-password',
    loadComponent: () => import('./pages/change-password/change-password.page').then( m => m.ChangePasswordPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'bhw',
    loadComponent: () => import('./pages/bhw/bhw.page').then( m => m.BhwPage),
    canActivate: [AuthGuard], 
    data: { roles: ['bhw'] } 
  },
  {
    path: 'bhw-profile',
    loadComponent: () => import('./pages/bhw-profile/bhw-profile.page').then( m => m.BhwProfilePage),
    canActivate: [AuthGuard], 
    data: { roles: ['bhw'] } 
  },
  {
    path: 'bhw-password',
    loadComponent: () => import('./pages/bhw-password/bhw-password.page').then( m => m.BhwPasswordPage),
    canActivate: [AuthGuard], 
    data: { roles: ['bhw'] } 
  },
  

];
