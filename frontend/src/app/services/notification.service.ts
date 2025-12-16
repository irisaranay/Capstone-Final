import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { HTTP } from '@awesome-cordova-plugins/http/ngx';
import { Platform } from '@ionic/angular';
import { from, Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private baseUrl = 'http://3.26.113.125:8000/notifications';

  constructor(
    private http: HttpClient,
    private nativeHttp: HTTP,
    private platform: Platform
  ) {}

  /** Get all notifications (pass userId for residents) */
  getAllNotifications(userId?: number): Observable<any[]> {
    let url = this.baseUrl;
    if (userId) url += `?user_id=${userId}`;

    if (this.platform.is('hybrid')) {
      return from(
        this.nativeHttp.get(url, {}, {})
          .then(res => JSON.parse(res.data))
          .catch(err => {
            console.error('Native HTTP error:', err);
            throw err;
          })
      );
    } else {
      return this.http.get<any[]>(url).pipe(
        catchError(err => {
          console.error('Web HTTP error:', err);
          return throwError(() => err);
        })
      );
    }
  }

  /** Mark a notification as read */
  markAsRead(id: number): Observable<any> {
    const url = `${this.baseUrl}/${id}/read`;

    if (this.platform.is('hybrid')) {
      return from(
        this.nativeHttp.put(url, {}, {})
          .then(res => JSON.parse(res.data))
          .catch(err => {
            console.error('Native HTTP PUT error:', err);
            throw err;
          })
      );
    } else {
      return this.http.put(url, {}).pipe(
        catchError(err => {
          console.error('Web PUT error:', err);
          return throwError(() => err);
        })
      );
    }
  }

  // Delete a single notification
  deleteNotification(notifId: number): Observable<string> {
    return this.http.delete<string>(
      `${this.baseUrl}/notifications/${notifId}`
    );
  }
}
