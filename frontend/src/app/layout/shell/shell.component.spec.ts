import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, BehaviorSubject } from 'rxjs';
import { vi, Mocked } from 'vitest';
import { ShellComponent } from './shell.component';
import { AuthService } from '../../core/services/auth.service';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { OutboxService } from '../../core/services/outbox.service';

describe('ShellComponent', () => {
  let component: ShellComponent;
  let fixture: ComponentFixture<ShellComponent>;
  let authServiceMock: Mocked<Partial<AuthService>>;
  let router: Router;

  beforeEach(async () => {
    authServiceMock = {
      logout: vi.fn(),
      getCurrentRole: vi.fn().mockReturnValue('GERENTE'),
      getInitials: vi.fn().mockReturnValue('MS'),
      setSelectedProyecto: vi.fn(),
      selectedProyectoId$: new BehaviorSubject<string>(''),
    } as unknown as Mocked<Partial<AuthService>>;

    const apiMock = {
      listarProyectos: vi.fn().mockReturnValue(of([])),
    };

    const outboxMock = {
      items$: new BehaviorSubject([]),
      isOnline$: new BehaviorSubject(true),
    };

    await TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock },
        { provide: SalmateconsApiService, useValue: apiMock },
        { provide: OutboxService, useValue: outboxMock },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(ShellComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('cierra sesión y navega al login', () => {
    component.logout();
    expect(authServiceMock.logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});
