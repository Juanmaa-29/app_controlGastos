import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import {
  Gasto,
  MonthlySummary,
  CategoryBreakdown,
  TopCategory,
} from '../interfaces/gasto.interface';

@Injectable({ providedIn: 'root' })
export class SummaryService {

  constructor(private supabase: SupabaseService) {}

  // ════════════════════════════════════════════════════════════
  // RESUMEN MENSUAL
  // ════════════════════════════════════════════════════════════

  async getMonthlySummary(): Promise<MonthlySummary> {
    const ahora      = new Date();
    const inicioMes  = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    const finMes     = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 1);
    const inicioMesP = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1);
    const finMesP    = inicioMes;
    const gastos = await this.supabase.getGastos();

    // Total mes actual
    const gastosMes = gastos.filter(gasto =>
      this.estaEnRangoResumen(gasto, inicioMes, finMes)
    );
    const totalMes  = gastosMes.reduce((a: number, g: { monto: number }) => a + (g.monto ?? 0), 0);

    // Total mes anterior
    const gastosMesP = gastos.filter(gasto =>
      this.estaEnRangoResumen(gasto, inicioMesP, finMesP)
    );
    const totalMesP  = gastosMesP.reduce((a: number, g: { monto: number }) => a + (g.monto ?? 0), 0);

    const pct        = totalMesP > 0
      ? Math.round(((totalMes - totalMesP) / totalMesP) * 100)
      : 0;
    const changeType = pct >= 0 ? 'increase' : 'decrease';

    return {
      totalAmount:      totalMes,
      percentageChange: Math.abs(pct),
      changeType,
      comparisonText:   changeType === 'increase'
        ? `↗ ${Math.abs(pct)}% más que el mes pasado`
        : `↘ ${Math.abs(pct)}% menos que el mes pasado`,
    };
  }

  // ════════════════════════════════════════════════════════════
  // DESGLOSE POR CATEGORÍA
  // ════════════════════════════════════════════════════════════

  async getCategoryBreakdown(): Promise<CategoryBreakdown[]> {
    const ahora     = new Date();
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    const finMes = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 1);

    // Gastos del mes con join a categorías
    const data = (await this.supabase.getGastos()).filter(gasto =>
      this.estaEnRangoResumen(gasto, inicioMes, finMes)
    );

    if (!data.length) return this.mockBreakdown();

    // Agrupar por categoría
    const mapa: Record<number, CategoryBreakdown> = {};
    let   total = 0;

    for (const g of data) {
      const cat = g.categoria;
      if (!cat) continue;
      total += g.monto ?? 0;

      if (!mapa[cat.id]) {
        mapa[cat.id] = {
          id:         cat.id,
          name:       cat.nombre,
          icon:       cat.icono  ?? 'receipt-outline',
          color:      cat.color  ?? '#3880ff',
          percentage: 0,
          amount:     0,
        };
      }
      mapa[cat.id].amount += g.monto ?? 0;
    }

    // Calcular porcentajes
    const result = Object.values(mapa).map(c => ({
      ...c,
      percentage: total > 0 ? Math.round((c.amount / total) * 100) : 0,
    }));

    return result.length ? result : this.mockBreakdown();
  }

  // ════════════════════════════════════════════════════════════
  // CATEGORÍA TOP
  // ════════════════════════════════════════════════════════════

  async getTopCategory(): Promise<TopCategory> {
    const breakdown = await this.getCategoryBreakdown();
    const top = breakdown.sort((a, b) => b.amount - a.amount)[0];
    return top ?? this.mockTop();
  }

  // ════════════════════════════════════════════════════════════
  // HELPERS PRIVADOS
  // ════════════════════════════════════════════════════════════

  private estaEnRangoResumen(gasto: Gasto, inicio: Date, fin: Date): boolean {
    const fecha = this.getFechaResumen(gasto);
    return !!fecha && fecha >= inicio && fecha < fin;
  }

  private getFechaResumen(gasto: Gasto): Date | null {
    const fechaBase = gasto.origen === 'scanner' && gasto.creado_en
      ? gasto.creado_en
      : gasto.fecha_gasto;

    return this.parseFechaLocal(fechaBase);
  }

  private parseFechaLocal(fecha: string | null | undefined): Date | null {
    if (!fecha) return null;

    if (!fecha.includes('T')) {
      const [year, month, day] = fecha.split('-').map(Number);
      return new Date(year, month - 1, day);
    }

    return new Date(fecha);
  }

  private async getGastosPeriodo(desde: string, hasta?: string) {
    const desdeFecha = this.parseFechaLocal(desde);
    const hastaFecha = hasta ? this.parseFechaLocal(hasta) : null;

    if (!desdeFecha) return [];

    return (await this.supabase.getGastos())
      .filter(gasto => {
        const fecha = this.parseFechaLocal(gasto.fecha_gasto);
        return !!fecha &&
          fecha >= desdeFecha &&
          (!hastaFecha || fecha <= hastaFecha);
      })
      .map(gasto => ({ monto: gasto.monto }));
  }

  // ── Datos mock (fallback si BD está vacía) ───────────────────

  private mockBreakdown(): CategoryBreakdown[] {
    return [
      { id:1, name:'Comida',     icon:'restaurant-outline', color:'#eb445a', percentage:35, amount:1830.50 },
      { id:2, name:'Servicios',  icon:'bulb-outline',       color:'#3880ff', percentage:23, amount:1200.00 },
      { id:3, name:'Transporte', icon:'car-outline',        color:'#3dc2ff', percentage:18, amount:950.00  },
      { id:4, name:'Otros',      icon:'apps-outline',       color:'#6a64f1', percentage:24, amount:1249.50 },
    ];
  }

  private mockTop(): TopCategory {
    return {
      id:1, name:'Comida', icon:'restaurant-outline',
      color:'#eb445a', percentage:35, amount:1830.50,
    };
  }

  private toLocalDateValue(fecha: Date): string {
    const pad = (value: number) => value.toString().padStart(2, '0');
    return [
      fecha.getFullYear(),
      pad(fecha.getMonth() + 1),
      pad(fecha.getDate()),
    ].join('-');
  }

  // ── Ejemplo futuro con backend ───────────────────────────────
  // getMonthlySummary() {
  //   return this.http.get<MonthlySummary>(
  //     `${environment.apiUrl}/summary/monthly`
  //   );
  // }
}
