import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'templatePipe'
})
export class TemplatePipe implements PipeTransform {
  transform(content: string, context?: any): string {
    if (!content) return '';
    if (!context || !context.user) return content;

    const user = context.user;

    const fullName = `${user?.first_name || ''} ${user?.middle_name || ''} ${user?.last_name || ''}`.replace(/\s+/g, ' ').trim();

    return content
      .replace(/{{\s*name\s*}}/gi, fullName)
      .replace(/{{\s*purok\s*}}/gi, user?.purok || '')
      .replace(/{{\s*purpose\s*}}/gi, context?.purpose || '')
      .replace(/{{\s*remarks\s*}}/gi, context?.remarks || '');
  }
}
