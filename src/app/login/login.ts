import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrls: ['./login.scss'],
})
export class LoginComponent implements OnInit {
  showPassword = false;
  loginError = false;
  isRegisterMode = false;
  isSubmitting = false;
  isResendingConfirmation = false;
  canResendConfirmation = false;
  authErrorMessage = '';
  authMessage = '';

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    remember: [true],
  });

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private authService: AuthService
  ) {}

  async ngOnInit(): Promise<void> {
    if (await this.authService.isAuthenticated()) {
      this.router.navigateByUrl('/tabs/inicio', { replaceUrl: true });
    }
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  toggleAuthMode(): void {
    this.isRegisterMode = !this.isRegisterMode;
    this.loginError = false;
    this.authErrorMessage = '';
    this.authMessage = '';
    this.canResendConfirmation = false;
    this.form.controls.password.reset('');
  }

  async onSubmit(): Promise<void> {
    this.loginError = false;
    this.authErrorMessage = '';
    this.authMessage = '';
    this.canResendConfirmation = false;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password, remember } = this.form.getRawValue();

    this.isSubmitting = true;
    try {
      const response = this.isRegisterMode
        ? await this.authService.register(email, password)
        : await this.authService.login(email, password, remember);

      if (response.error) {
        this.loginError = true;
        this.canResendConfirmation = this.isEmailNotConfirmedError(
          response.error.message
        );
        this.authErrorMessage = this.getAuthErrorMessage(response.error.message);
        return;
      }

      if (this.isRegisterMode && !response.data.session) {
        this.authMessage =
          'Cuenta creada. Revisa tu correo para confirmar y despues inicia sesion.';
        this.isRegisterMode = false;
        this.form.controls.password.reset('');
        return;
      }

      this.router.navigateByUrl('/tabs/inicio', { replaceUrl: true });
    } catch {
      this.loginError = true;
      this.authErrorMessage = 'No se pudo conectar con Supabase.';
    } finally {
      this.isSubmitting = false;
    }
  }

  async resendConfirmation(): Promise<void> {
    this.loginError = false;
    this.authErrorMessage = '';
    this.authMessage = '';

    const emailControl = this.form.controls.email;
    if (emailControl.invalid) {
      emailControl.markAsTouched();
      this.loginError = true;
      this.authErrorMessage = 'Escribe un correo valido para reenviar la confirmacion.';
      return;
    }

    this.isResendingConfirmation = true;
    try {
      const response = await this.authService.resendConfirmation(
        emailControl.value
      );

      if (response.error) {
        this.loginError = true;
        this.authErrorMessage = 'No se pudo reenviar el correo de confirmacion.';
        return;
      }

      this.authMessage = 'Correo de confirmacion reenviado. Revisa tu bandeja de entrada.';
    } catch {
      this.loginError = true;
      this.authErrorMessage = 'No se pudo conectar con Supabase.';
    } finally {
      this.isResendingConfirmation = false;
    }
  }

  private getAuthErrorMessage(message: string): string {
    const normalized = message.toLowerCase();

    if (normalized.includes('invalid login credentials')) {
      return 'Correo o contrasena incorrectos.';
    }

    if (this.isEmailNotConfirmedError(message)) {
      return 'El usuario existe, pero Supabase todavia no tiene confirmado ese correo.';
    }

    if (normalized.includes('already registered')) {
      return 'Este correo ya esta registrado. Inicia sesion.';
    }

    if (normalized.includes('password')) {
      return 'La contrasena no cumple con los requisitos.';
    }

    return 'No se pudo completar la autenticacion.';
  }

  private isEmailNotConfirmedError(message: string): boolean {
    return message.toLowerCase().includes('email not confirmed');
  }
}
