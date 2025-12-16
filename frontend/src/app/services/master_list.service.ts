import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Resident {
  id: number;
  first_name: string;
  middle_name?: string | null;
  last_name: string;
  dob: string;
  gender: string;
  purok?: string | null;
  barangay?: string | null;
  city?: string | null;
  province?: string | null;
  number_of_years?: number | null;
}

@Injectable({
  providedIn: 'root'
})
export class MasterlistResidentService {
  private apiUrl = 'http://3.26.113.125:8000';

  constructor(private http: HttpClient) {}

  addResident(user_id: number, resident: any) {
    const payload = {
      first_name: resident.firstName,
      middle_name: resident.middleName,
      last_name: resident.lastName,
      dob: resident.birthday,
      gender: resident.gender,
      purok: resident.purok,
      barangay: resident.barangay || '',
      city: resident.city || '',
      province: resident.province || '',
      number_of_years: Number(resident.yearsLiving) || 0
    };

    return this.http.post(`${this.apiUrl}/secretary/residents`, payload, {
      params: { user_id: user_id.toString() }
    });
  }

  updateResident(user_id: number, resident_id: number, resident: any, residentPayload: any) {
    const payload = {
      first_name: resident.firstName,
      middle_name: resident.middleName,
      last_name: resident.lastName,
      dob: resident.birthday,
      gender: resident.gender,
      purok: resident.purok,
      barangay: resident.barangay || '',
      city: resident.city || '',
      province: resident.province || '',
      number_of_years: Number(resident.yearsLiving) || 0
    };

    return this.http.put(`${this.apiUrl}/secretary/residents/${resident_id}`, residentPayload, {
    params: { user_id: user_id.toString() }
  });
  }

  getMasterlistResidents(name: string, purok: string, barangay: string, user_id: number): Observable<Resident[]> {
    return this.http.get<Resident[]>(`${this.apiUrl}/secretary/residents`, {
      params: {
        query: name,
        purok: purok,
        barangay: barangay,
        user_id: user_id.toString()
      }
    });
  }
  deleteResident(residentId: number, userId: number) {
  return this.http.delete<string>(`${this.apiUrl}/secretary/residents/${residentId}`, {
    params: { user_id: userId.toString() }
  });
}

}
