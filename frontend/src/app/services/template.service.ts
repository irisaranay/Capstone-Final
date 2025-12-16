import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders  } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap, map } from 'rxjs/operators';

export interface Template {
  id?: number;          // DB id (if saved) — optional because local default templates won't have it
  title: string;        // name shown in DB
  content: string;
  documentType?: string;
  user_id?: number;
  created_at?: string;
  updated_at?: string;
  key?: string; // add this line
}

@Injectable({
  providedIn: 'root'
})
export class TemplateService {
  private apiUrl = 'http://3.26.113.125:8000/templates';

  // Live templates for template page
  private templatesSubject = new BehaviorSubject<Template[]>([]);
  templates$ = this.templatesSubject.asObservable();

  // Live latest template for walk-in page
  private latestTemplateSubject = new BehaviorSubject<Template | null>(null);
  latestTemplate$ = this.latestTemplateSubject.asObservable();

  constructor(private http: HttpClient) {
    // load templates on service init
    this.loadTemplates();
  }

  private headers() {
    return { headers: new HttpHeaders({ 'Content-Type': 'application/json' }) };
  }
  // -------------------
  // Templates for Template Page
  // -------------------
  loadTemplates() {
    this.http.get<Template[]>(this.apiUrl).subscribe(templates => {
      this.templatesSubject.next(templates);

      // update latest template automatically
      if (templates.length > 0) {
        this.latestTemplateSubject.next(templates[templates.length - 1]);
      }
    });
  }

  getTemplates(): Observable<Template[]> {
    return this.http.get<Template[]>(this.apiUrl).pipe(
      tap(templates => {
        this.templatesSubject.next(templates);
        if (templates.length > 0) {
          this.latestTemplateSubject.next(templates[templates.length - 1]);
        }
      })
    );
  }

  getTemplate(id: number): Observable<Template> {
    return this.http.get<Template>(`${this.apiUrl}/${id}`);
  }

  createTemplate(template: Partial<Template>): Observable<Template> {
    return this.http.post<Template>(this.apiUrl, template).pipe(
      tap(newTemplate => {
        const current = this.templatesSubject.value;
        this.templatesSubject.next([newTemplate, ...current]);

        // update latest template
        this.latestTemplateSubject.next(newTemplate);
      })
    );
  }

  updateTemplate(template: Template): Observable<Template> {
    return this.http.put<Template>(`${this.apiUrl}/${template.id}`, template).pipe(
      tap(updatedTemplate => {
        const current = this.templatesSubject.value;
        const index = current.findIndex(t => t.id === updatedTemplate.id);
        if (index > -1) {
          current[index] = updatedTemplate; // replace existing template
        } else {
          current.unshift(updatedTemplate); // fallback: add if not exists
        }
        this.templatesSubject.next([...current]);

        // if updated template is latest, update latestTemplateSubject
        const latest = current[current.length - 1];
        this.latestTemplateSubject.next(latest);
      })
    );
  }

  // -------------------
  // NEW: Latest Template for Walk-In Page
  // -------------------
  getLatestTemplate(): Observable<Template | null> {
    return this.latestTemplate$;
  }
  // get latest template by document_type
  getTemplateByDocumentType(documentType: string): Observable<Template | null> {
  return this.http.get<Template | null>(`${this.apiUrl}/by-type/${encodeURIComponent(documentType)}`, this.headers());
}
}
