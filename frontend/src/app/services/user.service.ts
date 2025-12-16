import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, from, of } from 'rxjs';
import { catchError, tap, map } from 'rxjs/operators';
import { IndexedDBService } from './indexed-db.service';

export interface User {
  id: number;
  first_name: string;
  middle_name?: string;
  last_name: string;
  dob: string;
  gender: string;
  civilStatus: string;
  contact: string;
  purok: string;
  barangay: string;
  city: string;
  province: string;
  placeOfBirth: string;
  postalCode: string;
  photo?: string;
  role: string;
  status: string;
  timestamp?: string;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private apiUrl = 'http://3.26.113.125:8000/users';
  private adminApiUrl = 'http://3.26.113.125:8000/admin';
  private usersCache: any[] | null = null;
  private usersCacheTime: number = 0;

  get cachedUsers(): any[] | null {
    return this.usersCache;
  }

  get cachedUsersTime(): number {
    return this.usersCacheTime;
  }
  constructor(private http: HttpClient, private idb: IndexedDBService) {}

  /** TOKEN HEADERS */
  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders({
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    });
  }

  /** GET USERS */
  getUsers(): Observable<any[]> {
  const now = Date.now();

  if (this.usersCache) {
    return of(this.usersCache);
  }

  return this.http.get<any[]>(`${this.apiUrl}/`).pipe(
    tap(data => {
      this.usersCache = data;
      this.usersCacheTime = Date.now();
    })
  );
}

clearUserCache() {
  this.usersCache = null;
  this.usersCacheTime = 0;
}

  /** UPDATE USER STATUS (APPROVE / REJECT) */
  updateUserStatus(id: number, status: string): Observable<any> {
  const headers = this.getAuthHeaders();

  return this.http.post(
    `${this.apiUrl}/${id}/status/`,
    {
      new_status: status,
      notes: ""  // FastAPI expects this field
    },
    { headers }
  ).pipe(
    tap(() => {
      this.idb.getAllUsers().then(users => {
        const user = users.find(u => u.id === id);
        if (user) {
          user.status = status;
          this.idb.saveUser(user);
        }
      });
    }),
    catchError(err => {
      console.error('Failed to update backend, saving to IndexedDB...', err);

      return from(
        this.idb.getAllUsers().then(users => {
          const user = users.find(u => u.id === id);
          if (user) {
            user.status = status;
            this.idb.saveUser(user);
          }
          return { success: true, id, status };
        })
      );
    })
  );
}

  /** REGISTER */
  register(user: Partial<User>): Observable<User> {
    const headers = this.getAuthHeaders();
    return this.http.post<User>(`${this.apiUrl}/`, user, { headers }).pipe(
      tap(u => this.idb.saveUser(u)),
      catchError(err => {
        console.error('Registration failed:', err);
        throw err;
      })
    );
  }

  /** LOGIN */
  login(contact: string, password: string): Observable<{ access_token?: string; user: User }> {
    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });

    return this.http.post<{ access_token?: string; user: User }>(
      `${this.apiUrl}/login`,
      { contact, password },
      { headers }
    ).pipe(
      tap(res => {
        if (res?.access_token) localStorage.setItem('token', res.access_token);
        if (res?.user) this.idb.saveUser(res.user);
      }),
      catchError(err => {
        console.error('Login failed:', err);
        throw err;
      })
    );
  }

  getUserById(id: number) {
  return this.http.get<any>(`${this.apiUrl}/${id}`);
}
getCurrentUser(): Observable<any> {
  return from(this.idb.getAllUsers()).pipe(
    map(users => users?.[0] || null)
  );
}
updateUser(payload: any, userId: number) {
  const headers = new HttpHeaders({ 'Content-Type': 'application/json' });
  const params = { user_id: userId.toString() }; // Angular will serialize as query param

  return this.http.post(`${this.adminApiUrl}/update-own-profile`, payload, { headers, params });
}

}
