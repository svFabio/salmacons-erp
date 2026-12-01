import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { AuthService } from './auth.service';
import { AuthResponse, User } from '../models/user.model';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const mem = new Map<string, string>();
    const storageStub: Storage = {
      get length() {
        return mem.size;
      },
      clear: () => mem.clear(),
      getItem: (key: string) => mem.get(key) ?? null,
      key: (index: number) => Array.from(mem.keys())[index] ?? null,
      removeItem: (key: string) => {
        mem.delete(key);
      },
      setItem: (key: string, value: string) => {
        mem.set(key, value);
      },
    };
    Object.defineProperty(globalThis, 'localStorage', {
      value: storageStub,
      configurable: true,
    });

    TestBed.configureTestingModule({
      providers: [AuthService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    localStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('guarda token y actualiza usuario al iniciar sesión', () => {
    const mockResponse: AuthResponse = { access_token: 'fake-jwt-token' };
    service.login({ email: 'gerente@salmatecons.bo', password: 'password123' }).subscribe((res) => {
      expect(res).toEqual(mockResponse);
      expect(localStorage.getItem('salma_token')).toBe('fake-jwt-token');
    });
    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    req.flush(mockResponse);
  });

  it('obtiene el perfil autenticado y expone su rol', () => {
    const mockUser: User = {
      id: '1',
      email: 'gerente@salmatecons.bo',
      nombreCompleto: 'Ing. Salguero',
      rol: 'GERENTE',
      activo: true,
    };

    service.me().subscribe((user) => {
      expect(user).toEqual(mockUser);
      expect(service.getCurrentRole()).toBe('GERENTE');
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/me`);
    expect(req.request.method).toBe('GET');
    req.flush(mockUser);
  });

  it('limpia sesión al cerrar sesión', () => {
    localStorage.setItem('salma_token', 'fake-token');
    service.currentUser$.next({
      id: '1',
      email: 'a@a.com',
      nombreCompleto: 'Admin',
      rol: 'ADMIN',
      activo: true,
    });
    service.logout();
    expect(localStorage.getItem('salma_token')).toBeNull();
    expect(service.isLoggedIn()).toBeFalsy();
  });
});
