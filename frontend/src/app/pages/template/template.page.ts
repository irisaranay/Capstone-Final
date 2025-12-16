import { Component, OnInit, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController, AlertController } from '@ionic/angular';
import { Router } from '@angular/router';
import { TemplateService, Template } from 'src/app/services/template.service';
import { firstValueFrom } from 'rxjs';
import { OfficialsService, Official } from 'src/app/services/officials.service';

@Component({
  selector: 'app-template',
  templateUrl: './template.page.html',
  styleUrls: ['./template.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
})
export class TemplatePage implements OnInit, AfterViewInit {
  // UI / nav
  today = new Date();
  notifications: any[] = [];
  notificationCount = 0;
  showNotifications = false;
  isSidebarCollapsed = false;
  
  officials: Official[] = [];


  // Templates (local list, used for selector)
  templates = [
    { id: 'clearance', name: 'Barangay Clearance' },
    { id: 'indigency', name: 'Certificate of Indigency' },
    { id: 'residency', name: 'Certificate of Residency' },
    { id: 'business', name: 'Business Clearance' },
    { id: 'water', name: 'Water Installation Clearance' },
    { id: 'electrical', name: 'Electrical Installation Clearance' },
  ];

  // map of special red titles
  specialRedTemplates = ['clearance','business','construction','fencing','water','electrical'];

  // state
  selectedTemplate: string = 'clearance';
  selectedMode: 'view' | 'edit' = 'view';
  isEditMode = false;

  // undo/redo
  undoStack: string[] = [];
  redoStack: string[] = [];
  lastContent: string = '';
  hasChanges = false;

  // store DB mapping: key = templateId (string id like 'clearance'), value = db record if exists
  savedTemplatesMap: Record<string, Template | null> = {};

  constructor(
    private router: Router,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController,
    private templateService: TemplateService,
    private officialService: OfficialsService
  ) {}

  ngOnInit() {
    this.loadNotifications();
    this.loadSavedTemplates(); // load DB saved templates and map to local selector
    this.loadOfficials(); 
    setInterval(() => (this.today = new Date()), 1000);
  }

  async loadOfficials() {
  try {
    this.officials = await firstValueFrom(this.officialService.getOfficials());
  } catch (err) {
    console.error('Failed to load officials:', err);
  }
}
  ngAfterViewInit() {
    // initialize lastContent using DOM after view init
    setTimeout(() => {
      const body = this.getEditableDiv();
      this.lastContent = body?.innerHTML ?? '';
      this.initUndoStack();
    }, 50);
  }

  // ------------------- Officials Editing -------------------
  onOfficialChange(index: number, field: 'name' | 'position', event: Event) {
  const target = event.target as HTMLElement;
  this.officials[index][field] = target.innerText;
}

  async saveOfficials() {
  try {
    for (let i = 0; i < this.officials.length; i++) {
      const official = this.officials[i];

      if (official.id) {
        // Update only name and position
        await firstValueFrom(
          this.officialService.updateOfficial({
            id: official.id,
            name: official.name,
            position: official.position
          })
        );
      } else {
        // Add new official at the end
        const created = await firstValueFrom(this.officialService.createOfficial(official));
        this.officials[i] = created; // replace with DB-assigned ID
      }
    }

    // Do NOT reload from DB to preserve order
    await this.presentToast('Officials updated successfully!');
    this.hasChanges = false;

  } catch (err) {
    console.error('Failed to save officials:', err);
    await this.presentToast('Failed to save officials. Try again.');
  }
}

  // ------------- Notifications, nav, sidebar -------------
  loadNotifications() {
    this.notifications = [
      { title: 'New Request', message: 'A new clearance request was submitted.', timestamp: new Date() },
      { title: 'Reminder', message: 'Please review pending approvals.', timestamp: new Date() }
    ];
    this.notificationCount = this.notifications.length;
  }

  openNotifications() { this.showNotifications = !this.showNotifications; }
  handleNotificationClick(n: any) { /* handle */ }

  toggleSidebar() { this.isSidebarCollapsed = !this.isSidebarCollapsed; }
  navigateTo(route: string) { this.router.navigate([`/${route}`]); }
  async logout() {
    const a = await this.alertCtrl.create({
      header: 'Logout', message: 'Are you sure you want to logout?', buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Logout', handler: () => { localStorage.clear(); this.router.navigate(['/splash']); } }
      ]
    });
    await a.present();
  }

  // ------------- Template loading/sync with DB -------------
  // load DB saved templates and set savedTemplatesMap
  loadSavedTemplates() {
    this.templateService.getTemplates().subscribe({
      next: (savedList) => {
        // savedList is array of DB Template objects with title, content
        savedList.forEach(dbT => {
          // match by title (case-insensitive). Ensure titles you save match selector name.
          const key = this.findLocalTemplateKeyByName(dbT.title);
          if (key) {
            this.savedTemplatesMap[key] = dbT;
          }
        });

        // After mapping, load currently selected template content
        this.loadTemplate(this.selectedTemplate);
      },
      error: (err) => console.error('Failed to load saved templates:', err)
    });
  }

  // helper: find local template id by DB title
  findLocalTemplateKeyByName(title: string): string | null {
    const lower = title?.toLowerCase?.().trim();
    if (!lower) return null;
    const found = this.templates.find(t => t.name.toLowerCase().trim() === lower);
    return found ? found.id as string : null;
  }

  // Called when user changes template selection
  async onTemplateChange(event: any) {
    this.selectedTemplate = event?.detail?.value ?? this.selectedTemplate;
    await this.loadTemplate(this.selectedTemplate);
    this.selectedMode = 'view';
    this.isEditMode = false;
    this.hasChanges = false;
    this.updateUndoRedoState();
  }

  // Load content (from DB if exists) or keep default content present in HTML
  async loadTemplate(templateId: string) {
    const templateObj = this.savedTemplatesMap[templateId];
    const body = this.getEditableDiv();
    if (templateObj && templateObj.id) {
      // load from backend for freshest content
      this.templateService.getTemplate(templateObj.id).subscribe({
        next: (db) => {
          this.setBodyContent(db.content || '');
          this.lastContent = db.content || '';
          this.initUndoStack();
        },
        error: (err) => {
          console.error('Failed to fetch template content:', err);
        }
      });
    } else {
      // no saved DB template for this local template: use the default static HTML (already present in DOM)
      // capture default content (the HTML inside right-side)
      const defaultContent = body?.innerHTML ?? '';
      this.lastContent = defaultContent;
      this.initUndoStack();
    }
  }

  // ------------- Undo / Redo -------------
  initUndoStack() {
    const content = this.getBodyContent();
    this.undoStack = [content];
    this.redoStack = [];
    this.lastContent = content;
    this.updateUndoRedoState();
  }

  saveUndoState() {
    const content = this.getBodyContent();
    this.undoStack.push(content);
    this.redoStack = [];
    this.lastContent = content;
    this.updateUndoRedoState();
  }

  undoAction() {
    const body = this.getEditableDiv();
    if (!body || this.undoStack.length <= 1) return;
    this.redoStack.push(this.undoStack.pop()!);
    const prev = this.undoStack[this.undoStack.length - 1] || '';
    body.innerHTML = prev;
    this.lastContent = prev;
    this.hasChanges = true;
    this.updateUndoRedoState();
    this.placeCursorAtEnd(body);
  }

  redoAction() {
    const body = this.getEditableDiv();
    if (!body || this.redoStack.length === 0) return;
    const next = this.redoStack.pop()!;
    this.undoStack.push(next);
    body.innerHTML = next;
    this.lastContent = next;
    this.hasChanges = true;
    this.updateUndoRedoState();
    this.placeCursorAtEnd(body);
  }

  canUndo() { return this.undoStack.length > 1; }
  canRedo() { return this.redoStack.length > 0; }
  updateUndoRedoState() { /* UI derived from stacks; method kept for extensibility */ }

  // track manual changes inside contenteditable
  startListeningToEditable() {
    const body = this.getEditableDiv();
    if (!body) return;
    body.addEventListener('input', () => {
      const current = body.innerHTML;
      if (current !== this.lastContent) {
        this.undoStack.push(this.lastContent);
        this.redoStack = [];
        this.lastContent = current;
        this.hasChanges = true;
        this.updateUndoRedoState();
      }
    });
  }

  placeCursorAtEnd(el: HTMLElement) {
    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(el);
    range.collapse(false);
    sel?.removeAllRanges();
    sel?.addRange(range);
    el.focus();
  }

  // ------------- Edit mode toggling -------------
  toggleEditMode() {
    this.isEditMode = this.selectedMode === 'edit';
    if (this.isEditMode) {
      this.saveUndoState(); // capture initial state when entering edit
      this.startListeningToEditable();
    }
  }

  // ------------- Save Template (create or update) -------------
  async saveTemplate() {
  const body = this.getEditableDiv();
  if (!body) return this.presentToast('No content to save');

  const contentToSave = body.innerHTML;
  const localEntry = this.templates.find(t => t.id === this.selectedTemplate);
  if (!localEntry) return this.presentToast('Template not found');

  const title = localEntry.name;

  try {
    const saved = this.savedTemplatesMap[this.selectedTemplate];

    if (saved && saved.id) {
      // Update existing
      const updated: Template = {
        ...saved,
        content: contentToSave,
        title,
        user_id: 1
      };
      const result = await firstValueFrom(this.templateService.updateTemplate(updated));
      // Update local map with the returned result from backend
      this.savedTemplatesMap[this.selectedTemplate] = result;
    } else {
      // Create new template
      const created = await firstValueFrom(this.templateService.createTemplate({
        title,
        content: contentToSave,
        user_id: 1
      }));
      if (created && created.id) {
        this.savedTemplatesMap[this.selectedTemplate] = created;
      }
    }

    // Save Barangay Officials separately
    await this.saveOfficials();

    this.undoStack.push(contentToSave);
    this.redoStack = [];
    this.lastContent = contentToSave;
    this.hasChanges = false;

    await this.presentToast('Template saved successfully!');
  } catch (err) {
    console.error('Save failed', err);
    await this.presentToast('Failed to save template. Try again.');
  }
}

  // ------------- Print -------------
   // ------------- Print -------------
async printTemplate() {
  const printArea = document.getElementById('printArea');
  if (!printArea) return;

  const printContents = printArea.innerHTML;
  const printWindow = window.open('', '_blank', 'width=900,height=1200');

  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(`
      <html>
        <head>
          <style>
            * { font-family: "Times New Roman", serif; box-sizing: border-box; }

            body, html {
              font-family: "Times New Roman", serif;
              margin: 0;
              padding: 0;
              background: #fff;
            }

            @media print {
              body, html { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
              a4-page { page-break-after: always; }
            }

            a4-page {
              position: relative;
              width: 210mm;
              min-height: 297mm;
              background: white;
              margin: 0 auto;
              box-shadow: 0 0 10px rgba(0,0,0,0.2);
              font-family: "Times New Roman", serif;
              display: flex;
              color: #000;
              overflow: hidden;
              box-sizing: border-box;
              page-break-after: always;
            }

            .inner-border {
              width: 200mm;
              height: 287mm;
              position: absolute;
              top: 0.2in;
              left: 0.2in;
              bottom: 0.2in;
              right: 0.2in;
              border: 4px solid rgb(86,186,225);
              display: flex;
              flex-direction: column;
              justify-content: flex-start;
            }

            .inner-border::before {
              content: "";
              position: absolute;
              top: 0;
              left: 180px;
              width: 2px;
              height: 100%;
              background-color: #56baf1;
            }

            .header { display: flex; justify-content: space-between; align-items: center; text-align: center; margin-bottom: 12px; }
            .header-left { width: 25%; text-align: center; flex-direction: column; display: flex; align-items: center; padding-top: 10px; }
            .header-logo { width: 160px; height: 160px; object-fit: contain; margin-top: 3mm; margin-bottom: 12px; }
            .header-left-h2 { font-size: 14px; font-weight: bold; color: red; text-transform: uppercase; margin-top: 1px; text-align: center; margin-bottom: 40px; }
            .header-text { flex: 1; text-align: center; }
            .header-text p, .header-text h1 { margin: 0; font-size: 14px; font-weight: bold; }

            .header-text h1 {
              font-size: 18px;
              font-weight: bold;
              margin-top: 4px;
              text-transform: uppercase;
              text-decoration: underline;
              color: black;
            }

            /* Clearance: NO underline */
            .header-text h1.no-underline {
              text-decoration: none !important;
            }

            /* Center certificate title */
            .cert-title-container {
              display: flex;
              justify-content: center; /* horizontal center */
              align-items: center;     /* vertical center */
              width: 100%;
            }
            .cert-title-container h1 {
              margin: 0;
            }

            /* Certificate Title Colors */
            .red-title h1 { color: red !important; }
            .blue-title h1 { color: blue !important; }

            .dashed-line {
              width: 100%;
              margin: 10px auto 0;
              border-top: 3px solid transparent;
              border-image: repeating-linear-gradient(
                to right,
                rgb(9,136,215) 0 12px,
                transparent 12px 20px
              ) 1;
            }

            .blue-text { color: blue; }
            .red-text { color: red; }
            .green-text { color: green; }
            .black-text { color: black; }

           .body-container { display:flex; gap:10px; height: 100%; }
          .left-side { width:25%; padding-right: 8px; text-align:center; display:flex; flex-direction:column; align-items:center; margin-top: 0; }
          .left-side ul { list-style:none; padding:0; margin:0; text-align: center; }
          .left-side li { margin-bottom:4px; font-size: 4px; line-height:1.6; }
          .left-side strong { display:block; font-size:10px; color:black; margin-bottom:2px; display: inline; }
          .left-side span { display:block; font-size:12px; color:#000; margin-bottom:6px; }
          .right-side { width:70%; padding-left:10px; }
          </style>
        </head>
        <body>
          <div class="print-container">
            ${printContents}
          </div>
          <script>
            let printed = false;

            function fitOfficials() {
              const container = document.querySelector('.left-side');
              const ul = container?.querySelector('ul');
              if (!ul) return;

              let maxFont = 10;
              let minFont = 6;
              let font = maxFont;

              ul.querySelectorAll('li strong').forEach(el => el.style.fontSize = font + 'px');
              ul.querySelectorAll('li span').forEach(el => el.style.fontSize = font + 2 + 'px');

              while (ul.scrollHeight > container.clientHeight && font > minFont) {
                font -= 0.5;
                ul.querySelectorAll('li strong').forEach(el => el.style.fontSize = font + 'px');
                ul.querySelectorAll('li span').forEach(el => el.style.fontSize = font + 2 + 'px');
              }
            }

            window.onbeforeprint = () => { printed = true; };
            window.onafterprint = () => {
              window.opener.postMessage({ printed }, "*");
              window.close();
            };
            window.onload = () => {
              fitOfficials(); // ensure all officials fit inside border
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  }
}
  // -------------------- Edit Body Safely --------------------
  onBodyInput() {
  const body = this.getEditableDiv();
  if (!body) return;

  // Remove scripts (basic protection)
  body.querySelectorAll('script').forEach(el => el.remove());

  // Ensure title stays locked
  body.querySelectorAll('h1.cert-title').forEach(el => (el as HTMLElement).contentEditable = 'false');

  // save undo state
  const current = body.innerHTML;
  if (current !== this.lastContent) {
    this.undoStack.push(this.lastContent);
    this.redoStack = [];
    this.lastContent = current;
    this.hasChanges = true;
    this.updateUndoRedoState();
  }
}

  // -------------------- Helpers --------------------
  getEditableDiv(): HTMLElement | null {
    return document.querySelector('.editable-body') as HTMLElement | null;
  }

  getBodyContent(): string {
    const el = this.getEditableDiv();
    return el?.innerHTML ?? '';
  }

  setBodyContent(html: string) {
    const el = this.getEditableDiv();
    if (el) el.innerHTML = html;
  }

  async presentToast(msg: string) {
    const t = await this.toastCtrl.create({ message: msg, duration: 1400, position: 'bottom' });
    t.present();
  }
}
