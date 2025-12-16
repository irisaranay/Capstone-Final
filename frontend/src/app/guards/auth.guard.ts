import { Injectable } from '@angular/core';
import { CanActivate, Router, ActivatedRouteSnapshot } from '@angular/router';

@Injectable({
  providedIn: 'root',
})
export class AuthGuard implements CanActivate {
  constructor(private router: Router) {}

  canActivate(route: ActivatedRouteSnapshot): boolean {
    const token = localStorage.getItem('userToken'); // ✅ check localStorage
    const userRole = localStorage.getItem('userRole'); // store role on login
    if (!token) {
      // Not logged in
      this.router.navigate(['/admin-login']);
      return false;
    }

    // Optional: restrict pages by role
    const allowedRoles = route.data['roles'] as Array<string>;
    if (allowedRoles && !allowedRoles.includes(userRole!)) {
      // User not allowed for this page
      // Redirect based on role
      switch (userRole) {
        case 'bhw':
          this.router.navigate(['/bhw']);
          break;
        case 'secretary':
          this.router.navigate(['/secretary-dashboard']);
          break;
        case 'captain':
          this.router.navigate(['/captain-dashboard']);
          break;
        case 'resident':
          this.router.navigate(['/resident-dashboard']);
          break;
      }
      return false;
    }

    return true; // allowed
  }
}
