import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface ToastMessage {
  id: string;
  text: string;
  kind: 'success' | 'error' | 'warn';
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly messagesSubject = new BehaviorSubject<ToastMessage[]>([]);
  public readonly messages$ = this.messagesSubject.asObservable();

  show(text: string, kind: ToastMessage['kind'] = 'success'): void {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const next = [...this.messagesSubject.value, { id, text, kind }];
    this.messagesSubject.next(next);
    setTimeout(() => this.dismiss(id), 3500);
  }

  dismiss(id: string): void {
    this.messagesSubject.next(this.messagesSubject.value.filter((m) => m.id !== id));
  }
}
