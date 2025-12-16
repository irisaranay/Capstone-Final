import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AdminService {

  private baseUrl = 'http://3.26.113.125:8000/admin';

  constructor(private http: HttpClient) {}

  /** ------------------------- AUTH ------------------------- */

  login(username: string, password: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/login`, { username, password });
  }

  /** ------------------ FORGOT PASSWORD (SMS OTP) ------------------ */
 /** Step 1: Send OTP via SMS using USERNAME */
  requestAdminReset(username: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/forgot-password`, { username });
  }

  /** Step 2: Verify OTP */
  verifyOtp(userId: number, otp: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/verify-otp`, {
      user_id: userId,
      otp
    });
  }

  /** Step 3: Reset Password */
  resetPassword(userId: number, newPassword: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/reset-password`, {
      user_id: userId,
      new_password: newPassword
    });
  }

  /** ------------------------- OTHER ADMIN SERVICES ------------------------- */

  changePassword(userId: number, oldPassword: string, newPassword: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/change-password?user_id=${userId}`, {
      old_password: oldPassword,
      new_password: newPassword
    });
  }

  resetSecretaryPassword(captainId: number, newPassword: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/reset-secretary-password?captain_id=${captainId}`, {
      new_password: newPassword
    });
  }

  updateSecretaryContact(captainId: number, newContact: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/update-secretary-contact?captain_id=${captainId}`, {
      new_contact: newContact
    });
  }

  updateSecretaryProfile(
    captainId: number,
    firstName: string,
    middleName: string | null,
    lastName: string,
    username: string
  ): Observable<any> {
    return this.http.post(`${this.baseUrl}/update-secretary-profile?captain_id=${captainId}`, {
      first_name: firstName,
      middle_name: middleName,
      last_name: lastName,
      username: username
    });
  }

  getSecretaryInfo(): Observable<any> {
    return this.http.get(`${this.baseUrl}/secretary-info`);
  }

  updateOwnProfile(
    userId: number,
    firstName: string,
    middleName: string | null,
    lastName: string,
    username: string,
    contact: string
  ): Observable<any> {
    return this.http.post(`${this.baseUrl}/update-own-profile?user_id=${userId}`, {
      first_name: firstName,
      middle_name: middleName,
      last_name: lastName,
      username: username,
      contact: contact
    });
  }

  updateOwnPhoto(userId: number, file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post(`${this.baseUrl}/update-photo?user_id=${userId}`, formData);
  }

  updateOwnContact(userId: number, newContact: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/update-own-contact?user_id=${userId}&new_contact=${newContact}`,
      {}
    );
  }
}
