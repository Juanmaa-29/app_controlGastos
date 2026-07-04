import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';
import {
  Categoria,
  Gasto,
  ResumenMensual
} from '../interfaces/gasto.interface';

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {

  private supabase: SupabaseClient;

  constructor() {
    this.supabase = createClient(
      environment.supabaseUrl,
      environment.supabaseKey
    );
  }

  get client(): SupabaseClient {
    return this.supabase;
  }

  private async getCurrentUserId(): Promise<string> {
    const {
      data: { user },
      error,
    } = await this.supabase.auth.getUser();

    if (error || !user) {
      throw error ?? new Error('Usuario no autenticado');
    }

    return user.id;
  }

  // ── CATEGORÍAS ────────────────────────────────────────────────

  async getCategorias(): Promise<Categoria[]> {
    const { data, error } = await this.supabase
      .from('categorias')
      .select('*')
      .eq('activo', true)
      .order('nombre');

    if (error) throw error;
    return data ?? [];
  }

  // ── GASTOS ────────────────────────────────────────────────────


  // ===============================
// GASTOS POR RANGO
// ===============================
  async crearCategoria(
    categoria: Pick<Categoria, 'nombre'> &
      Partial<Pick<Categoria, 'icono' | 'color' | 'activo'>>
  ): Promise<Categoria> {
    const { data, error } = await this.supabase
      .from('categorias')
      .insert({
        nombre: categoria.nombre,
        icono: categoria.icono ?? 'receipt-outline',
        color: categoria.color ?? '#3880ff',
        activo: categoria.activo ?? true,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

async getGastos(limit?: number): Promise<Gasto[]> {
  const userId = await this.getCurrentUserId();

  let query = this.supabase
    .from('gastos')
    .select(`
      *,
      categoria:categorias(id, nombre, icono, color)
    `)
    .eq('user_id', userId)
    .eq('estado', 'activo')
    .order('creado_en', { ascending: false, nullsFirst: false })
    .order('fecha_gasto', { ascending: false })
    .order('id', { ascending: false });

  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;

  if (error) throw error;
  return data ?? [];
}

async getGastosPorRango(inicio: Date, fin: Date, limit?: number): Promise<Gasto[]> {
  const userId = await this.getCurrentUserId();
  const inicioLocal = this.toLocalDateValue(inicio);
  const finLocal = this.toLocalDateValue(fin);

  let query = this.supabase
    .from('gastos')
    .select(`
      *,
      categoria:categorias(id, nombre, icono, color)
    `)
    .eq('user_id', userId)
    .gte('fecha_gasto', inicioLocal)
    .lt('fecha_gasto', finLocal)
    .eq('estado', 'activo')
    .order('fecha_gasto', { ascending: false })
    .order('id', { ascending: false });

  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;

  if (error) throw error;
  return data ?? [];
}

// ===============================
// GASTOS DE HOY
// Para usarlo en el HOME
// ===============================
async getGastosHoy(limit?: number): Promise<Gasto[]> {
  const hoy = new Date();

  const inicioDia = new Date(hoy);
  inicioDia.setHours(0, 0, 0, 0);

  const manana = new Date(inicioDia);
  manana.setDate(manana.getDate() + 1);

  return this.getGastosPorRango(inicioDia, manana, limit);
}


// ===============================
// GASTOS DEL MES
// Para usarlo en page-gastos
// ===============================
async getGastosMes(limit?: number): Promise<Gasto[]> {
  const hoy = new Date();

  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const inicioMesSiguiente = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1);

  return this.getGastosPorRango(inicioMes, inicioMesSiguiente, limit);
}













/*
  async getGastosRecientes(limit?: number): Promise<Gasto[]> {
    const hoy = new Date();

    const inicioDia = new Date(hoy);
    inicioDia.setHours(0, 0, 0, 0);

    const finDia = new Date(hoy);
    finDia.setHours(23, 59, 59, 999);


    let query = this.supabase

      .from('gastos')
      .select(`
        *,
        categoria:categorias(id, nombre, icono, color)
      `)
      .gte('fecha_gasto', inicioDia.toISOString())
      .lte('fecha_gasto', finDia.toISOString())
      .eq('estado', 'activo')
      .order('creado_en', { ascending: false, nullsFirst: false })
      .order('fecha_gasto', { ascending: false })
      .order('id', { ascending: false });

    if (limit) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data ?? [];
  }
    */

  async crearGasto(gasto: Omit<Gasto, 'id' | 'user_id'>): Promise<Gasto> {
    const userId = await this.getCurrentUserId();

    const { data, error } = await this.supabase
      .from('gastos')
      .insert({
        ...gasto,
        user_id: userId,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async actualizarGasto(
    id: number,
    gasto: Partial<Omit<Gasto, 'id' | 'user_id' | 'categoria'>>
  ): Promise<void> {
    const userId = await this.getCurrentUserId();

    const { error } = await this.supabase
      .from('gastos')
      .update(gasto)
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;
  }

  async eliminarGasto(id: number): Promise<void> {
    const userId = await this.getCurrentUserId();

    const { error } = await this.supabase
      .from('gastos')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;
  }

  // ── RESUMEN MENSUAL ───────────────────────────────────────────

  async getResumenMensual(mesReferencia: Date = new Date()): Promise<ResumenMensual> {
    const ahora = new Date();
    const inicioMes = new Date(
      mesReferencia.getFullYear(),
      mesReferencia.getMonth(),
      1
    );
    const finMes = new Date(
      mesReferencia.getFullYear(),
      mesReferencia.getMonth() + 1,
      1
    );
    const inicioMesAnterior = new Date(
      mesReferencia.getFullYear(),
      mesReferencia.getMonth() - 1,
      1
    );
    const inicioHoy = new Date(ahora);
    inicioHoy.setHours(0, 0, 0, 0);
    const finHoy = new Date(inicioHoy);
    finHoy.setDate(finHoy.getDate() + 1);

    const gastos = await this.getGastos();
    const datosMes = gastos.filter(gasto =>
      this.estaEnRangoResumen(gasto, inicioMes, finMes)
    );
    const datosMesAnterior = gastos.filter(gasto =>
      this.estaEnRangoResumen(gasto, inicioMesAnterior, inicioMes)
    );
    const datosHoy = gastos.filter(gasto =>
      this.estaEnRangoResumen(gasto, inicioHoy, finHoy)
    );

    const totalMes = datosMes.reduce((acc, g) => acc + (g.monto ?? 0), 0);
    const totalMesAnterior = datosMesAnterior.reduce(
      (acc, g) => acc + (g.monto ?? 0),
      0
    );
    const totalHoy = datosHoy.reduce((acc, g) => acc + (g.monto ?? 0), 0);
    const totalGastos = datosMes.length;

    // Categoría top
    const categoriaTop = await this.getCategoriaTop(datosMes);

    return {
      totalMes,
      totalHoy,
      totalGastos,
      categoriaTop,
      porcentajeVsMesAnterior: this.calcularPorcentajeVsMesAnterior(
        totalMes,
        totalMesAnterior
      )
    };
  }

  private estaEnRangoResumen(gasto: Gasto, inicio: Date, fin: Date): boolean {
    const fecha = this.getFechaResumen(gasto);
    return !!fecha && fecha >= inicio && fecha < fin;
  }

  private getFechaResumen(gasto: Gasto): Date | null {
    return this.parseFechaLocal(gasto.fecha_gasto);
  }

  private calcularPorcentajeVsMesAnterior(
    totalMes: number,
    totalMesAnterior: number
  ): number {
    if (totalMesAnterior <= 0) return totalMes > 0 ? 100 : 0;

    return Math.round(((totalMes - totalMesAnterior) / totalMesAnterior) * 100);
  }

  private parseFechaLocal(fecha: string | null | undefined): Date | null {
    if (!fecha) return null;

    if (!fecha.includes('T')) {
      const [year, month, day] = fecha.split('-').map(Number);
      return new Date(year, month - 1, day);
    }

    return new Date(fecha);
  }

  private async getCategoriaTop(
    gastos: { categoria_id: number }[]
  ): Promise<string> {
    if (!gastos.length) return 'N/A';

    // Contar gastos por categoría
    const conteo: Record<number, number> = {};
    gastos.forEach(g => {
      conteo[g.categoria_id] = (conteo[g.categoria_id] ?? 0) + 1;
    });

    // Encontrar la categoría con más gastos
    const topId = Number(
      Object.entries(conteo).sort((a, b) => b[1] - a[1])[0]?.[0]
    );

    if (!topId) return 'N/A';

    const { data } = await this.supabase
      .from('categorias')
      .select('nombre')
      .eq('id', topId)
      .single();

    return data?.nombre ?? 'N/A';
  }

  private toLocalDateValue(fecha: Date): string {
    const pad = (value: number) => value.toString().padStart(2, '0');
    return [
      fecha.getFullYear(),
      pad(fecha.getMonth() + 1),
      pad(fecha.getDate()),
    ].join('-');
  }
}
