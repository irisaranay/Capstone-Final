import { Injectable } from '@angular/core';
import { HTTP } from '@awesome-cordova-plugins/http/ngx';
import { Platform, ToastController } from '@ionic/angular';
import { SQLite, SQLiteObject } from '@ionic-native/sqlite/ngx';
import * as CryptoJS from 'crypto-js';
import { Storage } from '@ionic/storage-angular';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Capacitor } from '@capacitor/core';

@Injectable({
  providedIn: 'root',
})
export class RegistrationService {
  private dbInstance: SQLiteObject | null = null;
  private currentUser: any;
  private API_URL = 'http://3.26.113.125:8000';
  private REGISTER_URL = `${this.API_URL}/users/`;
  private LOGIN_URL = `${this.API_URL}/users/login`;

  constructor(
    private sqlite: SQLite,
    private platform: Platform,
    private storage: Storage,
    private http: HttpClient,
    private nativeHttp: HTTP,
    private toastCtrl: ToastController
  ) {
    this.platform.ready().then(async () => {
      await this.initStorage();
      await this.initDatabase();
      this.checkBackendConnection();

      window.addEventListener('online', () => {
        console.log('Device online. Syncing offline data...');
        this.syncOfflineData();
      });
    });
  }

  // ---------------- Platform Helpers ----------------
  private isNative(): boolean {
    return (this.platform.is('hybrid') || (Capacitor as any)?.isNativePlatform?.()) ?? false;
  }

  // ---------------- Storage Initialization ----------------
  private async initStorage() {
    if (!this.storage['_db']) {
      await this.storage.create();
    }
  }

  // ---------------- Database Initialization ----------------
  public async initDatabase() {
    if (!this.platform.is('hybrid')) {
      console.warn('SQLite not available on this platform.');
      return;
    }

    this.dbInstance = await this.sqlite.create({
      name: 'barangayconnect.db',
      location: 'default',
    });

    await this.dbInstance.executeSql(
      `
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      backend_id INTEGER DEFAULT NULL,
      firstName TEXT,
      middleName TEXT,
      lastName TEXT,
      dob TEXT,
      gender TEXT,
      civilStatus TEXT,
      contact TEXT UNIQUE,
      purok TEXT,
      barangay TEXT,
      city TEXT,
      province TEXT,
      postalCode TEXT,
      password TEXT,
      rawPassword TEXT,
      photo TEXT,
      role TEXT,
      synced INTEGER DEFAULT 0
    )
    `,
      []
    );

    // ensure pending_updates exists
    try {
      await this.dbInstance.executeSql(
        `ALTER TABLE users ADD COLUMN pending_updates TEXT DEFAULT NULL`,
        []
      );
      console.log('✅ pending_updates column ensured.');
    } catch (err: any) {
      if (!String(err.message || '').toLowerCase().includes('duplicate')) {
        console.error('❌ Failed to add pending_updates column', err);
      }
    }
  }

  // ---------------- Password Hashing ----------------
  private hashPassword(password: string): string {
    return CryptoJS.SHA256(password).toString();
  }

  // ---------------- Unified HTTP Request ----------------
  private async request(
    method: 'get' | 'post' | 'put',
    url: string,
    body: any = {},
    headers: any = {}
  ): Promise<any> {
    const jsonHeaders = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    };

    if (this.platform.is('hybrid')) {
      try {
        this.nativeHttp.setDataSerializer('json');
        let res: any;

        if (method === 'get') {
          res = await this.nativeHttp.get(url, {}, jsonHeaders);
        } else if (method === 'post') {
          res = await this.nativeHttp.post(url, body, jsonHeaders);
        } else if (method === 'put') {
          res = await this.nativeHttp.put(url, body, jsonHeaders);
        } else {
          throw new Error(`Unsupported HTTP method: ${method}`);
        }

        if (!res || !res.data) throw new Error('Empty response from native HTTP');
        return JSON.parse(res.data);
      } catch (error: any) {
        console.error('❌ Native HTTP error:', error);

        // try parse backend message
        let message = 'Unknown error from native HTTP';
        try {
          if (error && error.error) {
            const parsed = typeof error.error === 'string' ? JSON.parse(error.error) : error.error;
            message = parsed?.detail || parsed?.message || message;
          } else if (error.message) {
            message = error.message;
          }
        } catch {
          message = error?.message || message;
        }
        throw new Error(message);
      }
    } else {
      // web fallback
      try {
        const httpOptions = { headers: new HttpHeaders(jsonHeaders) };
        const obs =
          method === 'get'
            ? this.http.get(url, httpOptions)
            : method === 'post'
            ? this.http.post(url, body, httpOptions)
            : this.http.put(url, body, httpOptions);

        return await firstValueFrom(obs);
      } catch (err: any) {
        console.error('❌ Web HTTP error:', err);
        // propagate backend error message if present
        if (err?.error) {
          try {
            const parsed = typeof err.error === 'string' ? JSON.parse(err.error) : err.error;
            throw new Error(parsed.detail || parsed.message || JSON.stringify(err.error));
          } catch {
            throw err;
          }
        }
        throw err;
      }
    }
  }

  // ---------------- Registration ----------------
  // register() used for NEW registrations. For updates we use updateUser().
  async register(data: any): Promise<any> {
    const payload = this.sanitizePayload(data, false);
    console.log('📤 Payload from app:', payload);

    if (!navigator.onLine) {
      throw new Error('⚠️ Registration requires internet connection.');
    }

    try {
      const response: any = await this.request('post', this.REGISTER_URL, payload);
      console.log('📥 Response from backend:', response);

      if (response?.firstName) {
        return response;
      } else {
        throw new Error('Unexpected backend response.');
      }
    } catch (err: any) {
      console.error('❌ Registration error:', err);
      let message = 'Registration failed.';
      if (err?.message) message = err.message;
      throw new Error(message);
    }
  }

  private async checkBackendAvailable(): Promise<boolean> {
  try {
    if (this.isNative()) {
      const res = await this.nativeHttp.get(`${this.API_URL}/ping`, {}, {});
      console.log('✅ Backend reachable (native):', res.status, res.data);
    } else {
      await firstValueFrom(this.http.get(`${this.API_URL}/ping`));
      console.log('✅ Backend reachable (web)');
    }
    return true;
  } catch (err) {
    console.error('❌ Backend not reachable:', err);
    return false;
  }
}

  // ---------------- Login ----------------
  async login(contact: string, password: string): Promise<any> {
    if (!navigator.onLine) {
      throw new Error('⚠️ Login requires internet connection.');
    }

    const normalizedContact = contact
      .trim()
      .replace(/^\+63/, '0')
      .replace(/^63/, '0')
      .replace(/^\+/, '');

    const payload = { contact: normalizedContact, password };
    console.log('📤 Login payload:', payload);

    try {
      let response: any = await this.request('post', this.LOGIN_URL, payload);
      console.log('📥 Raw login response:', response);

      if (typeof response === 'string') {
        response = JSON.parse(response);
      }

      if (!response || !response.user) {
        throw new Error('Invalid login response format (missing user).');
      }

      let user = {
        ...response.user,
        firstName: response.user.first_name,
        middleName: response.user.middle_name,
        lastName: response.user.last_name,
        civilStatus: response.user.civil_status,
        postalCode: response.user.postal_code,
        backend_id: response.user.id,
      };

      // Block residents who are not approved
      if (user.role === 'resident' && user.status !== 'Approved') {
        throw new Error(`Resident account not approved yet. Status: ${user.status}`);
      }

      this.setCurrentUser(user);
      await this.saveOfflineUser({ ...user, rawPassword: password });
      console.log('✅ Login successful — user stored offline:', user);

      return user;
    } catch (err: any) {
      console.error('❌ Login error raw:', err);
      let backendMessage = 'Login failed.';
      if (err?.message) backendMessage = err.message;
      throw new Error(backendMessage);
    }
  }

  // ---------------- Backend Connection Check ----------------
  private async checkBackendConnection() {
    try {
      const res = await this.request('get', `${this.API_URL}/ping`);
      console.log('✅ Connected to backend', res);
    } catch (err) {
      console.error('❌ Connection failed', err);
      const toast = await this.toastCtrl.create({
        message: '⚠️ Cannot connect to backend. Some features may not work.',
        color: 'warning',
        duration: 3000,
        position: 'top',
      });
      await toast.present();
    }
  }

  // ---------------- Offline Login ----------------
  private async offlineLogin(contact: string, password: string): Promise<any | null> {
    const hashed = this.hashPassword(password);

    if (this.dbInstance) {
      const result = await this.dbInstance.executeSql(
        'SELECT * FROM users WHERE contact = ? AND password = ?',
        [contact, hashed]
      );
      if (result.rows.length > 0) {
        const user = result.rows.item(0);
        this.setCurrentUser(user);
        return user;
      }
    }

    const roles: ('secretary' | 'captain')[] = ['secretary', 'captain'];
    for (const role of roles) {
      const stored = await this.storage.get(`${role}-${contact}`);
      if (stored && stored.password === hashed) {
        this.setCurrentUser({ ...stored, role });
        return { ...stored, role };
      }
    }

    throw new Error('⚠️ Offline login failed. No local record found.');
  }

  // ---------------- Save Offline ----------------
  async saveOfflineUser(user: any) {
    if (!this.dbInstance || user.role !== 'resident') return;

    const hashedPassword = user.rawPassword ? this.hashPassword(user.rawPassword) : user.password;

    const query = `
    INSERT INTO users (
      backend_id, firstName, middleName, lastName, dob, gender, civilStatus, contact,
      purok, barangay, city, province, postalCode, password, rawPassword, photo, role, synced
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(contact) DO UPDATE SET
      backend_id = excluded.backend_id,
      firstName = excluded.firstName,
      middleName = excluded.middleName,
      lastName = excluded.lastName,
      dob = excluded.dob,
      gender = excluded.gender,
      civilStatus = excluded.civilStatus,
      purok = excluded.purok,
      barangay = excluded.barangay,
      city = excluded.city,
      province = excluded.province,
      postalCode = excluded.postalCode,
      password = excluded.password,
      rawPassword = excluded.rawPassword,
      photo = excluded.photo,
      role = excluded.role,
      synced = excluded.synced
  `;

    const values = [
      user.backend_id || null,
      user.firstName,
      user.middleName,
      user.lastName,
      user.dob,
      user.gender,
      user.civilStatus,
      user.contact,
      user.purok,
      user.barangay,
      user.city,
      user.province,
      user.postalCode,
      hashedPassword,
      user.rawPassword || user.password,
      user.photo,
      user.role,
      0,
    ];

    try {
      await this.dbInstance.executeSql(query, values);
      console.log('✅ User saved or updated offline:', user.contact);
    } catch (err) {
      console.error('❌ Save offline error:', err);
    }
  }

  // ---------------- Sanitize Payload ----------------
  private sanitizePayload(data: any, isUpdate: boolean = false): any {
    const payload: any = {
      firstName: data.firstName?.trim() || null,
      middleName: data.middleName?.trim() || null,
      lastName: data.lastName?.trim() || null,
      dob: data.dob ? data.dob.split('T')[0] : null,
      gender: data.gender?.trim() || null,
      civilStatus: data.civilStatus?.trim() || null,
      contact: data.contact?.trim() || null,
      purok: data.purok?.trim() || null,
      barangay: data.barangay?.trim() || null,
      city: data.city?.trim() || null,
      province: data.province?.trim() || null,
      postalCode: data.postalCode ? String(data.postalCode).trim() : null,
      role: data.role || 'resident',
    };

    // Password rules
    if (!isUpdate) {
      if (!data.password || data.password.trim() === '') {
        throw new Error('⚠️ A password is required for registration.');
      }
      payload.password = data.password.trim();
    } else {
      if (data.password && data.password.trim() !== '') {
        payload.password = data.password.trim();
      }
    }

    // Photo rules
    if (data.photo && data.photo.trim() !== '') {
      payload.photo = data.photo.replace(/^data:image\/[a-z]+;base64,/, '');
    } else if (!isUpdate) {
      throw new Error('⚠️ A photo is required for registration.');
    }

    return payload;
  }

  // ---------------- Sync Offline Users ----------------
  public async syncOfflineData(): Promise<void> {
    if (!this.dbInstance || !navigator.onLine) return;

    try {
      const result = await this.dbInstance.executeSql('SELECT * FROM users WHERE synced = 0', []);
      const promises: Promise<void>[] = [];

      for (let i = 0; i < result.rows.length; i++) {
        const user = result.rows.item(i);

        const payload = this.sanitizePayload({
          ...user,
          password: user.rawPassword,
        }, false);

        console.log('📤 Sync payload:', payload);

        const p = this.request('post', this.REGISTER_URL, payload)
          .then(async (response: any) => {
            if (response?.firstName) {
              await this.dbInstance!.executeSql(
                'UPDATE users SET synced = 1, backend_id = ? WHERE contact = ?',
                [response.id || null, user.contact]
              );
            }
          })
          .catch(err => {
            console.error(`❌ Failed to sync user: ${user.contact}`, err);
          });

        promises.push(p);
      }

      await Promise.all(promises);
      console.log('✅ Offline data sync complete');
    } catch (err) {
      console.error('❌ Sync failed', err);
    }
  }

  // ---------------- Helpers ----------------
  setCurrentUser(user: any) {
    this.currentUser = user;
  }
  getCurrentUser() {
    return this.currentUser;
  }

  async isDuplicateContact(contact: string): Promise<boolean> {
    if (!this.dbInstance) return false;
    const result = await this.dbInstance.executeSql('SELECT * FROM users WHERE contact = ?', [contact]);
    return result.rows.length > 0;
  }

  async isDuplicateName(first: string, middle: string, last: string): Promise<boolean> {
    if (!this.dbInstance) return false;
    const result = await this.dbInstance.executeSql(
      'SELECT * FROM users WHERE lower(firstName) = ? AND lower(middleName) = ? AND lower(lastName) = ?',
      [first.toLowerCase(), middle.toLowerCase(), last.toLowerCase()]
    );
    return result.rows.length > 0;
  }

  async getAllRegistrations(): Promise<any[]> {
    const allUsers: any[] = [];

    if (this.dbInstance) {
      const result = await this.dbInstance.executeSql('SELECT * FROM users', []);
      for (let i = 0; i < result.rows.length; i++) allUsers.push(result.rows.item(i));
    }

    const keys = await this.storage.keys();
    for (const key of keys) {
      if (key.startsWith('secretary-') || key.startsWith('captain-')) {
        const user = await this.storage.get(key);
        allUsers.push(user);
      }
    }

    return allUsers;
  }

  // ---------------- Auto Login ----------------
  public async checkAutoLogin(): Promise<void> {
    const keys = await this.storage.keys();
    for (const key of keys) {
      if (key.startsWith('secretary-') || key.startsWith('captain-')) {
        const user = await this.storage.get(key);
        if (user) {
          this.setCurrentUser(user);
          return;
        }
      }
    }

    if (this.dbInstance) {
      const result = await this.dbInstance.executeSql('SELECT * FROM users ORDER BY id DESC LIMIT 1', []);
      if (result.rows.length > 0) {
        const latestUser = result.rows.item(0);
        this.setCurrentUser(latestUser);
      }
    }
  }

  // ---------------- Update User ----------------
  async updateUser(user: any): Promise<any> {
    if (!this.dbInstance) return user;

    if (!navigator.onLine) {
      throw new Error('⚠️ Cannot update profile while offline. Please connect to the internet.');
    }

    // Allow same contact if it belongs to same user
    const resultCheck = await this.dbInstance.executeSql('SELECT * FROM users WHERE contact = ?', [user.contact]);
    for (let i = 0; i < resultCheck.rows.length; i++) {
      const row = resultCheck.rows.item(i);
      if (row.contact === user.contact && row.backend_id !== user.backend_id && row.id !== user.id) {
        throw new Error('⚠️ Contact number already exists for another user.');
      }
    }

    // remove password if not changing
    if (!user.password || user.password.trim() === '') {
      delete user.password;
    }

    // prepare pending fields
    const sensitiveFields = ['firstName', 'middleName', 'lastName', 'dob', 'gender', 'civilStatus', 'photo'];
    let pending: any = {};

    const result = await this.dbInstance.executeSql('SELECT * FROM users WHERE backend_id = ? OR id = ?', [user.backend_id || user.id, user.backend_id || user.id]);
    if (result.rows.length > 0) {
      const oldUser = result.rows.item(0);
      sensitiveFields.forEach((field) => {
        if (user[field] !== oldUser[field]) {
          pending[field] = user[field];
        }
      });
    }

    // try to update backend (PUT) - backend will create pending_updates if necessary
    try {
      const payload = this.sanitizePayload(user, true);
      console.log('📤 Sending update to backend:', payload);

      const backendRes = await this.request('put', `${this.API_URL}/users/${user.backend_id}`, payload);
      console.log('📥 Backend update response:', backendRes);

      user.synced = 1;
      user.pending_updates = null;
    } catch (err) {
      console.error('❌ Backend update failed, saving pending changes instead:', err);
      user.synced = 0;
      user.pending_updates = JSON.stringify(pending);
    }

    // update local record
    const query = `
    UPDATE users SET
      firstName = ?, middleName = ?, lastName = ?, dob = ?, gender = ?, civilStatus = ?,
      contact = ?, purok = ?, barangay = ?, city = ?, province = ?, postalCode = ?,
      password = ?, rawPassword = ?, photo = ?, synced = ?, pending_updates = ?
    WHERE backend_id = ? OR id = ?
    `;

    const values = [
      user.firstName,
      user.middleName,
      user.lastName,
      user.dob,
      user.gender,
      user.civilStatus,
      user.contact,
      user.purok,
      user.barangay,
      user.city,
      user.province,
      user.postalCode,
      user.password || null,
      user.rawPassword || user.password || null,
      user.photo || '',
      user.synced,
      user.pending_updates,
      user.backend_id || user.id,
      user.backend_id || user.id,
    ];

    await this.dbInstance.executeSql(query, values);
    console.log('✅ Local user record updated:', user);

    return user;
  }

  getPhotoBase64(): string | null {
    const user = this.getCurrentUser();
    if (!user?.photo || user.photo.trim() === '') return null;
    const base64 = user.photo.replace(/^data:image\/[a-z]+;base64,/, '');
    return 'data:image/png;base64,' + base64;
  }

  // ---------------- Clear All ----------------
  async clearAll(): Promise<void> {
    await this.clearUsersTable();
    const keys = await this.storage.keys();
    for (const key of keys) {
      if (key.startsWith('secretary-') || key.startsWith('captain-')) {
        await this.storage.remove(key);
      }
    }
    this.currentUser = null;
  }

  async clearUsersTable(): Promise<void> {
    if (!this.dbInstance) return;
    try {
      await this.dbInstance.executeSql('DELETE FROM users', []);
      console.log('✅ Users table cleared');
    } catch (err) {
      console.error('❌ Failed to clear users table', err);
    }
  }
  async sendOtp(contact: string, otp: number): Promise<any> {
  if (!navigator.onLine) throw new Error('⚠️ Internet connection required for OTP.');

  const payload = { contact, otp };
  try {
    const response = await this.request('post', `${this.API_URL}/send-otp`, payload);
    console.log('📥 OTP sent response:', response);
    return response;
  } catch (err: any) {
    console.error('❌ Send OTP error:', err);
    throw new Error(err?.message || 'Failed to send OTP');
  }
}
async loginWithUsername(username: string, password: string): Promise<any> {
  const online = await this.checkBackendAvailable();
  if (!online) throw new Error('⚠️ Login requires internet connection.');

  const payload = { identifier: username.trim(), password }; // <-- use 'identifier'
  console.log('📤 Admin login payload:', payload);

  try {
    let response: any = await this.request('post', `${this.API_URL}/users/login`, payload);
    if (typeof response === 'string') response = JSON.parse(response);

    if (!response?.user) throw new Error('Invalid login response.');

    const user = {
      ...response.user,
      firstName: response.user.first_name,
      middleName: response.user.middle_name,
      lastName: response.user.last_name,
      civilStatus: response.user.civil_status,
      postalCode: response.user.postal_code,
      backend_id: response.user.id,
    };

    this.setCurrentUser(user);
    console.log('✅ Admin login successful:', user);

    return user;
  } catch (err: any) {
    console.error('❌ Admin login error:', err);
    let backendMessage = 'Login failed.';
    if (err?.message) backendMessage = err.message;
    throw new Error(backendMessage);
  }
}

}
