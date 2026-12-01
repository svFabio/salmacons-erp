import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(4)]],
    habilitarOffline: [true],
  });

  showPassword = false;
  errorMessage = '';
  loading = false;

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  async onSubmit(): Promise<void> {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    try {
      await firstValueFrom(
        this.authService.login({
          email: this.loginForm.controls.email.value,
          password: this.loginForm.controls.password.value,
        }),
      );
      await firstValueFrom(this.authService.me());
      this.toast.show('Sesión iniciada con éxito');
      await this.router.navigate(['/app']);
    } catch {
      this.errorMessage = 'Correo o contraseña incorrectos';
    } finally {
      this.loading = false;
    }
  }
}
