// ---------------- Imports ----------------
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Platform } from '@ionic/angular';
import { throwError, firstValueFrom, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { HTTP } from '@awesome-cordova-plugins/http/ngx';

// ---------------- Interfaces ----------------
export interface UserInfo {
  first_name: string;
  middle_name?: string;
  last_name: string;
  photo?: string;
  authorizationPhoto?: string;
  purok?: string;
  gender?: string;
  dob?: string;
  place_of_birth?: string;
  barangay?: string;
  city?: string;
  contact?: string;
}

export interface DocumentRequestPayload {
  id?: number;
  documentType: string;
  purpose: string;
  copies: number;
  requirements?: string;
  photo?: string | null;
  authorizationPhoto?: string;
  contact: string;
  notes?: string;
  status: RequestStatus;
  action?: string;
  created_at: Date;
  updated_at?: Date | null;
  pickup_date?: string | null;
  user?: UserInfo;
  pending_updates?: Record<string, any> | null;
  extra?: Record<string, any> | null;
  rejectionReasons?: {
    noID?: boolean;
    blurryPhoto?: boolean;
    wrongZone?: boolean;
    duplicate?: boolean;
    notFound?: boolean;
    other?: string;
  };
}

export interface AddRequestPayload {
  documentType: string;
  purpose: string;
  copies: number;
  requirements?: string;
  photo?: string;
  contact: string;
  notes?: string;
  purok?: string;
  gender?: string;
  barangay?: string;
  city?: string;
  place_of_birth?: string;
  authorization_photo?: string;
  extra?: Record<string, any>;
}

export interface UpdateStatusPayload {
  id: number;
  status: RequestStatus;
  action?: string;
  notes?: string;
  performedById?: number;
}

export type RequestStatus =
  | 'Pending'
  | 'Returned'
  | 'Approved'
  | 'For Print'
  | 'For Pickup'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled'
  | 'Expired'
  | 'Released';

// ---------------- Service ----------------
@Injectable({ providedIn: 'root' })
export class DocumentRequestService {
  private API_URL = 'http://3.26.113.125:8000';
  private DOCUMENT_REQUEST_URL = `${this.API_URL}/document-requests`;

  private requestCache: DocumentRequestPayload[] | null = null;
  private lastFetchTime = 0;
  private cacheDuration = 1000 * 60 * 2; // 2 minutes cache

  constructor(
    private http: HttpClient,
    private nativeHttp: HTTP,
    private platform: Platform
  ) {}

  private cache: any = null;   // 🔥 Add this (cache holder)

invalidateCache() {
  this.requestCache  = null;
}

  // ---------------- Helpers ----------------
  private normalizeContact(contact: string): string {
    contact = (contact || '').trim();
    if (contact.startsWith('+63')) contact = '0' + contact.slice(3);
    else if (contact.startsWith('63')) contact = '0' + contact.slice(2);
    return contact;
  }

  private getHeaders(): any {
    return { 'Content-Type': 'application/json', Accept: 'application/json' };
  }

  private handleError(error: HttpErrorResponse) {
    console.error('HTTP Error:', error);
    let message = 'An unknown error occurred';
    if (error.status === 0) message = 'Cannot connect to server. Check network/server.';
    else if (error.status === 500) message = 'Server error. Please try again later.';
    else if (error.status === 409) message = error.error?.detail || 'Conflict error occurred.';
    else if (error.error?.detail) message = error.error.detail;
    return throwError(() => new Error(message));
  }

  private async request<T>(method: 'get' | 'post' | 'delete', url: string, body: any = {}): Promise<T> {
    const headers = this.getHeaders();

    if (this.platform.is('hybrid')) {
      try {
        this.nativeHttp.setDataSerializer('json');
        const res =
          method === 'get'
            ? await this.nativeHttp.get(url, {}, headers)
            : method === 'post'
            ? await this.nativeHttp.post(url, body, headers)
            : await this.nativeHttp.delete(url, {}, headers);
        return JSON.parse(res.data);
      } catch (err) {
        console.error('❌ Native HTTP error:', err);
        throw err;
      }
    } else {
      try {
        const options = { headers: new HttpHeaders(headers) };
        return await firstValueFrom(
  (method === 'get'
    ? this.http.get<T>(url, options)
    : method === 'post'
    ? this.http.post<T>(url, body, options)
    : this.http.delete<T>(url, options)
  ).pipe(catchError(err => this.handleError(err))) // ✅ pipe here
);

      } catch (err) {
        console.error('❌ Web HTTP error:', err);
        throw err;
      }
    }
  }

  // ---------------- Normalization ----------------
  private normalizeRequest(req?: DocumentRequestPayload): DocumentRequestPayload {
    if (!req) {
      return {
        id: 0,
        documentType: 'Unknown',
        purpose: '',
        copies: 1,
        requirements: '',
        photo: null,
        contact: '',
        notes: '',
        status: 'Pending',
        action: 'Review',
        created_at: new Date(),
        updated_at: null,
        pickup_date: null,
        user: { first_name: '', middle_name: '', last_name: '', photo: '', purok: '', gender: '', barangay: '', city: '', place_of_birth: '' },
        pending_updates: null,
        extra: null
      };
    }

    return {
      id: req.id ?? 0,
      documentType: req.documentType ?? 'Unknown',
      purpose: req.purpose ?? '',
      copies: req.copies ?? 1,
      requirements: req.requirements ?? '',
      photo: req.photo ?? '',
      contact: req.contact ?? '',
      notes: req.notes ?? '',
      status: req.status ?? 'Pending',
      action: req.action ?? 'Review',
      created_at: req.created_at ? new Date(req.created_at) : new Date(),
      updated_at: req.updated_at ? new Date(req.updated_at) : null,
      pickup_date: req.pickup_date ?? null,
      user: req.user
        ? { 
            first_name: req.user.first_name ?? '',
            middle_name: req.user.middle_name ?? '',
            last_name: req.user.last_name ?? '',
            photo: req.user.photo ?? '',
            purok: req.user.purok ?? '',
            gender: req.user.gender ?? '',
            barangay: req.user.barangay ?? '',
            city: req.user.city ?? '',
            place_of_birth: req.user.place_of_birth ?? ''
          }
        : { first_name: '', middle_name: '', last_name: '', photo: '', purok: '', gender: '', barangay: '', city: '', place_of_birth: '' },
      pending_updates: req.pending_updates ?? null,
      extra: req.extra ? { ...req.extra } : null
    };
  }

  // ---------------- Merge helper ----------------
  public getMergedExtra(req: DocumentRequestPayload): Record<string, any> {
    return { ...(req.extra || {}), ...(req.pending_updates || {}) };
  }

  // ---------------- Caching ----------------
  

  // ---------------- API Methods ----------------
async getAllRequests(): Promise<DocumentRequestPayload[]> {
  // ✅ Return cached data if it exists
  if (this.requestCache) return this.requestCache;

  try {
    const data = await firstValueFrom(
      this.http.get<DocumentRequestPayload[]>(`${this.DOCUMENT_REQUEST_URL}`)
    );

    // ✅ Cache the data for future use
    this.requestCache = data?.map(req => this.normalizeRequest(req)) || [];
    return this.requestCache;
  } catch (err) {
    console.error('Error fetching requests:', err);
    return [];
  }
}

// Optional: manually clear cache if needed
clearCache() {
  this.requestCache = null;
}
  async getReleasedDocuments(): Promise<DocumentRequestPayload[]> {
    const url = `${this.DOCUMENT_REQUEST_URL}?status=Released`;
    const res = await this.request<DocumentRequestPayload[]>('get', url);
    return (res || []).map(r => this.normalizeRequest(r));
  }

  async getRequestsByContact(contact: string): Promise<DocumentRequestPayload[]> {
    const url = `${this.DOCUMENT_REQUEST_URL}?contact=${this.normalizeContact(contact)}`;
    const res = await this.request<DocumentRequestPayload[]>('get', url);
    return (res || []).map(r => this.normalizeRequest(r));
  }

  async getRequestsByContactAndStatus(contact: string, status: string): Promise<DocumentRequestPayload[]> {
    const url = `${this.DOCUMENT_REQUEST_URL}?contact=${this.normalizeContact(contact)}&status=${status}`;
    const res = await this.request<DocumentRequestPayload[]>('get', url);
    return (res || []).map(r => this.normalizeRequest(r));
  }

  async getRequestById(id: number): Promise<DocumentRequestPayload> {
    const url = `${this.DOCUMENT_REQUEST_URL}/${id}`;
    const res = await this.request<DocumentRequestPayload>('get', url);
    return this.normalizeRequest(res);
  }

  async addRequest(data: AddRequestPayload): Promise<DocumentRequestPayload> {
    const payload = {
      ...data,
      contact: this.normalizeContact(data.contact),
      requirements: data.requirements ?? '',
      photo: data.photo ?? '',
      notes: data.notes ?? '',
      extra: data.extra ?? null
    };
    const res = await this.request<DocumentRequestPayload>('post', `${this.DOCUMENT_REQUEST_URL}/`, payload);
    return this.normalizeRequest(res);
  }

  async updateRequest(data: Partial<DocumentRequestPayload>): Promise<DocumentRequestPayload> {
    if (!data.id) throw new Error('Request ID is required for update');
    const payload = { ...data, extra: data.extra ?? null };
    const url = `${this.DOCUMENT_REQUEST_URL}/${data.id}/update`;
    const res = await this.request<DocumentRequestPayload>('post', url, payload);
    this.requestCache = null; // invalidate cache
    return this.normalizeRequest(res);
  }

  async updateStatus(data: UpdateStatusPayload): Promise<DocumentRequestPayload> {
    if (!data.id) throw new Error('Request ID is required');
    const body = { payload: { id: data.id, status: data.status, action: data.action || '', notes: data.notes || '' }, performed_by_id: data.performedById || 1 };
    const res = await this.request<DocumentRequestPayload>('post', `${this.DOCUMENT_REQUEST_URL}/status`, body);
    this.requestCache = null; // invalidate cache
    return this.normalizeRequest(res);
  }

  async cancelRequestById(id: number): Promise<DocumentRequestPayload> {
    const url = `${this.DOCUMENT_REQUEST_URL}/${id}`;
    const res = await this.request<DocumentRequestPayload>('delete', url);
    this.requestCache = null; // invalidate cache
    return this.normalizeRequest(res);
  }

  async deleteRequestById(id: number): Promise<any> {
    const url = `${this.DOCUMENT_REQUEST_URL}/${id}`;
    this.requestCache = null; // invalidate cache
    return await this.request<any>('delete', url);
  }

  filterPreviousRequests(requests: DocumentRequestPayload[], monthYear: string) {
  if (!monthYear) return [];
  const [yearStr, monthStr] = monthYear.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr); // 1-based

  return requests.filter(r => {
    if (!r.created_at) return false;
    const date = new Date(r.created_at);
    const status = r.status?.toLowerCase();
    return date.getFullYear() === year &&
           date.getMonth() + 1 === month &&
           ['completed','cancelled','rejected'].includes(status || '');
  });
}

}

