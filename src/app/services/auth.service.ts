import { Injectable } from '@angular/core';
import { AuthResponse, User } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';

export interface AppSession {
  id: string;
  email: string;
  name: string;
  createdAt?: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private session: AppSession | null = null;

  constructor(private supabaseService: SupabaseService) {}

  async login(
    email: string,
    password: string,
    _remember = true
  ): Promise<AuthResponse> {
    const response = await this.supabaseService.client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (!response.error) {
      this.session = this.toSession(response.data.user);
    }

    return response;
  }

  async register(email: string, password: string): Promise<AuthResponse> {
    const response = await this.supabaseService.client.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
    });

    if (!response.error) {
      this.session = this.toSession(response.data.user);
    }

    return response;
  }

  async resendConfirmation(email: string) {
    return await this.supabaseService.client.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
    });
  }

  async logout(): Promise<void> {
    this.session = null;

    const { error } = await this.supabaseService.client.auth.signOut();
    if (error) throw error;
  }

  async isAuthenticated(): Promise<boolean> {
    const {
      data: { user },
      error,
    } = await this.supabaseService.client.auth.getUser();

    if (error || !user) {
      this.session = null;
      return false;
    }

    this.session = this.toSession(user);
    return true;
  }

  getSession(): AppSession | null {
    return this.session;
  }

  private toSession(user: User | null): AppSession | null {
    if (!user) return null;

    const metadata = user.user_metadata as Record<string, unknown>;
    const metadataName = metadata['name'];
    const name =
      typeof metadataName === 'string' && metadataName.trim()
        ? metadataName.trim()
        : user.email?.split('@')[0] ?? 'Usuario';

    return {
      id: user.id,
      email: user.email ?? '',
      name,
      createdAt: user.created_at,
    };
  }
}
