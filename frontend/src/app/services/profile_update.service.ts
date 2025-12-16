import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ProfileUpdateSensitive {
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  dob?: string;
  gender?: string;
  civil_status?: string;
  photo?: string;
  contact?: string;
  require_photo_update?: string;
}

export interface ProfileUpdateDirect {
  purok?: string;
  barangay?: string;
  city?: string;
  province?: string;
  password?: string;
}

export interface ProfileUpdateResponse {
  request_id: number;
  user_id: number;
  applied_updates: { [key: string]: any };
  pending_updates: { [key: string]: any };
  require_photo_update?: string;
  status: string;
  updated_at: string;
}

@Injectable({
  providedIn: 'root'
})
export class ProfileUpdateService {
  private baseUrl = 'http://3.26.113.125:8000/profile_updates';
  private userUrl = 'http://3.26.113.125:8000/users';

  constructor(private http: HttpClient) {}

  submitSensitiveUpdate(userId: number, data: ProfileUpdateSensitive): Observable<ProfileUpdateResponse> {
    return this.http.post<ProfileUpdateResponse>(
      `${this.baseUrl}/sensitive?user_id=${userId}`,
      data
    );
  }

  directUpdate(userId: number, data: ProfileUpdateDirect): Observable<ProfileUpdateResponse> {
    return this.http.put<ProfileUpdateResponse>(
      `${this.baseUrl}/direct?user_id=${userId}`,
      data
    );
  }

  getPendingUpdates(): Observable<ProfileUpdateResponse[]> {
    return this.http.get<ProfileUpdateResponse[]>(`${this.baseUrl}/pending`);
  }

  reviewUpdate(requestId: number, approve: boolean): Observable<ProfileUpdateResponse> {
    return this.http.put<ProfileUpdateResponse>(
      `${this.baseUrl}/${requestId}/review?approve=${approve}`,
      {}
    );
  }

  updateContact(userId: number, newContact: string, otpCode: string): Observable<ProfileUpdateResponse> {
  return this.http.post<ProfileUpdateResponse>(
    `${this.baseUrl}/contact?user_id=${userId}&new_contact=${newContact}&otp_code=${otpCode}`,
    {}
  );
}

requestOtp(userId: number, newContact: string): Observable<any> {
  return this.http.post(
    `${this.baseUrl}/request_otp?user_id=${userId}&new_contact=${newContact}`,
    {}
  );
}


getResidentById(id: number) {
  return this.http.get(`${this.userUrl}/${id}`);
}


}