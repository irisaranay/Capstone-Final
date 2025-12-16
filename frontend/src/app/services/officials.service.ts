import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { map } from 'rxjs/operators';

export interface Official {
  id?: number;        // DB id (optional for newly created)
  name: string;
  position: string;
}

@Injectable({
  providedIn: 'root'
})
export class OfficialsService {
  private apiUrl = 'http://3.26.113.125:8000/barangay_officials';

  // Live officials for template page
  private officialsSubject = new BehaviorSubject<Official[]>([]);
  officials$ = this.officialsSubject.asObservable();

  // Latest official for walk-in page
  private latestOfficialSubject = new BehaviorSubject<Official | null>(null);
  latestOfficial$ = this.latestOfficialSubject.asObservable();

  constructor(private http: HttpClient) {
    this.loadOfficials();
  }

  private headers() {
    return { headers: new HttpHeaders({ 'Content-Type': 'application/json' }) };
  }

  // -------------------
  // Load all officials
  // -------------------
  loadOfficials() {
    this.http.get<Official[]>(this.apiUrl).subscribe(officials => {
      this.officialsSubject.next(officials);

      // update latest official automatically
      if (officials.length > 0) {
        this.latestOfficialSubject.next(officials[officials.length - 1]);
      }
    });
  }

  getOfficials(): Observable<Official[]> {
  return this.http.get<Official[]>(this.apiUrl).pipe(
    // sort by id safely, undefined IDs go to the end
    map(officials => officials.sort((a, b) => {
      if (a.id == null) return 1;
      if (b.id == null) return -1;
      return a.id - b.id;
    })),
    tap(officials => {
      // update your BehaviorSubjects like before
      this.officialsSubject.next(officials);
      if (officials.length > 0) {
        this.latestOfficialSubject.next(officials[officials.length - 1]);
      }
    })
  );
}

  getOfficial(id: number): Observable<Official> {
    return this.http.get<Official>(`${this.apiUrl}/${id}`);
  }

  createOfficial(official: Partial<Official>): Observable<Official> {
    return this.http.post<Official>(this.apiUrl, official, this.headers()).pipe(
      tap(newOfficial => {
        const current = this.officialsSubject.value;
        this.officialsSubject.next([newOfficial, ...current]);

        // update latest official
        this.latestOfficialSubject.next(newOfficial);
      })
    );
  }

  updateOfficial(official: Official): Observable<Official> {
    return this.http.put<Official>(`${this.apiUrl}/${official.id}`, official, this.headers()).pipe(
      tap(updated => {
        const current = this.officialsSubject.value;
        const index = current.findIndex(o => o.id === updated.id);
        if (index > -1) {
          current[index] = updated; // replace existing
        } else {
          current.unshift(updated); // fallback: add if not exists
        }
        this.officialsSubject.next([...current]);

        // update latest if this is the newest
        const latest = current[current.length - 1];
        this.latestOfficialSubject.next(latest);
      })
    );
  }

  deleteOfficial(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`, this.headers()).pipe(
      tap(() => {
        const updated = this.officialsSubject.value.filter(o => o.id !== id);
        this.officialsSubject.next(updated);

        // update latest
        if (updated.length > 0) {
          this.latestOfficialSubject.next(updated[updated.length - 1]);
        } else {
          this.latestOfficialSubject.next(null);
        }
      })
    );
  }

  // -------------------
  // Latest official for walk-in page
  // -------------------
  getLatestOfficial(): Observable<Official | null> {
    return this.latestOfficial$;
  }
}
