import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { AuthResponse, LoginCredentials, User, UserRole } from '../models/user.model';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokenKey = 'salma_token';
  private readonly selectedProyectoKey = 'salma_proyecto_id';

  public readonly currentUser$ = new BehaviorSubject<User | null>(null);
  public readonly selectedProyectoId$ = new BehaviorSubject<string>(
    this.safeGet(this.selectedProyectoKey) ?? '',
  );

  private safeGet(key: string): string | null {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  }

  private safeSet(key: string, value: string): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  }

  private safeRemove(key: string): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  }

  login(credentials: LoginCredentials): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/auth/login`, credentials).pipe(
      tap((response) => {
        if (response?.access_token) {
          this.safeSet(this.tokenKey, response.access_token);
        }
        if (response?.user) {
          this.currentUser$.next(response.user);
        }
      }),
    );
  }

  me(): Observable<User> {
    return this.http.get<User>(`${environment.apiUrl}/auth/me`).pipe(
      tap((user) => {
        this.currentUser$.next(user);
      }),
    );
  }

  setSelectedProyecto(proyectoId: string): void {
    this.safeSet(this.selectedProyectoKey, proyectoId);
    this.selectedProyectoId$.next(proyectoId);
  }

  logout(): void {
    this.safeRemove(this.tokenKey);
    this.currentUser$.next(null);
  }

  getToken(): string | null {
    return this.safeGet(this.tokenKey);
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  getCurrentRole(): UserRole | null {
    return this.currentUser$.value?.rol ?? null;
  }

  getInitials(): string {
    const name = this.currentUser$.value?.nombreCompleto ?? 'MS';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');
  }
}
