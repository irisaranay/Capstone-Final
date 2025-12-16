import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

type AgeGroup = '18-25' | '26-35' | '36-45' | '46-60' | '60+'; // ✅ ADD THIS

export interface User {
  first_name: string;
  last_name: string;
  gender: string;
  dob?: string;
  place_of_birth?: string;
  purok?: string;
  barangay?: string;
  city?: string;
  photo?: string;
  contact?: string;
  status?: string; 
  role?: string;
  created_at?: string;
  name: string;         // add this
  type?: string;        // add this if you track resident type or document type
  document_type?: string; // optional, if you track document requests
}

@Injectable({ providedIn: 'root' })

export class ResidentService {

  private API_URL = 'http://3.26.113.125:8000'; // your backend
  private USERS_URL = `${this.API_URL}/users`;
  
  private approvedResidentsCache: User[] | null = null;
  private allResidentsCache: User[] | null = null;

  constructor(private http: HttpClient) {}

  // ✅ Cached approved residents
  async getApprovedResidents(): Promise<User[]> {
    if (this.approvedResidentsCache) return this.approvedResidentsCache;

    try {
      const res = await firstValueFrom(this.http.get<User[]>(`${this.USERS_URL}`));
      this.approvedResidentsCache = (res || []).filter(u => u.status === 'Approved');
      return this.approvedResidentsCache;
    } catch (error) {
      console.error('ResidentService.getApprovedResidents error:', error);
      return [];
    }
  }

  // ✅ Cached all residents
  async getAllResidents(): Promise<User[]> {
    if (this.allResidentsCache) return this.allResidentsCache;

    try {
      const res = await firstValueFrom(this.http.get<User[]>(`${this.USERS_URL}`));
      this.allResidentsCache = res || [];
      return this.allResidentsCache;
    } catch (error) {
      console.error('ResidentService.getAllResidents error:', error);
      return [];
    }
  }

  // Clear caches manually (if needed)
  clearCache() {
    this.approvedResidentsCache = null;
    this.allResidentsCache = null;
  }

  async getResidentDocumentRequests(contact: string) {
    try {
      const allRequests: any = await firstValueFrom(
        this.http.get(`${this.API_URL}/document-requests`)
      );

      // Filter by resident’s contact number
      return allRequests.filter((req: any) =>
        req.contact?.replace('+63', '0').trim() === contact.trim()
      );
    } catch (error) {
      console.error('❌ Error fetching document requests:', error);
      return [];
    }
  }
  
  updateResident(residentId: number, data: any) {
  const url = `${this.USERS_URL}/${residentId}`; // ✅ USERS_URL already has /users
  return this.http.put(url, data);
}


async getUserByContact(contact: string): Promise<User | null> {
  try {
    const response: any = await firstValueFrom(
      this.http.get(`${this.API_URL}/users?contact=${contact}`)
    );

    const userData = Array.isArray(response) ? response[0] : response;
    if (!userData) return null;

    return {
      first_name: userData.first_name,
      last_name: userData.last_name,
      gender: userData.gender,
      dob: userData.dob ? new Date(userData.dob).toLocaleDateString() : '',  // format properly
      place_of_birth: userData.place_of_birth,
      purok: userData.purok || '',
      barangay: userData.barangay || '',
      city: userData.city || '',
      photo: userData.photo || '',
      contact: userData.contact,
      status: userData.status,
      role: userData.role,
      created_at: userData.created_at,
      name: `${userData.first_name} ${userData.last_name}`,  // ✅ required
      type: userData.type || '',                              // optional
      document_type: userData.document_type || ''      
    };
  } catch (error) {
    console.error('ResidentService.getUserByContact error:', error);
    return null;
  }
}

// ---------------- Monthly counts for charts ----------------
async getMonthlyCounts(year: number): Promise<number[]> {
  const users = await this.getAllResidents();
  const counts = new Array(12).fill(0); // Index 0 = Jan, 11 = Dec

  users.forEach(u => {
    if (u.created_at) {
      const date = new Date(u.created_at);
      if (date.getFullYear() === year) {
        counts[date.getMonth()]++; // month index 0-11
      }
    }
  });

  return counts;
}

async getAgeGenderStats(month: number, year: number): Promise<{
  total: number,
  stats: {
    male: Record<AgeGroup, number>,
    female: Record<AgeGroup, number>
  }
}> {
  const res: any = await firstValueFrom(
    this.http.get(`${this.API_URL}/stats/age-gender`, {
      params: { month, year }
    })
  );
  return res;
}


}

