// data.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class DataService {
  private residentsCache: any[] | null = null;

  constructor(private http: HttpClient) {}

  async getResidents() {
    if (this.residentsCache) {
      return this.residentsCache;
    }
    const data = await firstValueFrom(this.http.get<any[]>('/api/residents'));
    this.residentsCache = data;
    return data;
  }

  clearCache() {
    this.residentsCache = null;
  }
}
