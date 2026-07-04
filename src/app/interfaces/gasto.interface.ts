// ================================================================
// INTERFACES — reflejan tus tablas reales de Supabase
// ================================================================

export interface Categoria {
  id: number;
  nombre: string;
  icono: string | null;
  color: string | null;
  activo: boolean;
  creado_en?: string;
}

export interface Gasto {
  id: number;
  user_id?: string;
  concepto: string;
  descripcion?: string | null;
  monto: number;
  categoria_id: number;
  fecha_gasto: string;
  metodo_pago?: string | null;
  comercio?: string | null;
  origen?: string | null;
  imagen_ticket?: string | null;
  estado?: string;
  creado_en?: string;
  actualizado_en?: string;

  // Relación (cuando Supabase hace JOIN)
  categoria?: Categoria;
}

export interface TicketIA {
  id: number;
  gasto_id: number;
  texto_detectado?: string | null;
  comercio_detectado?: string | null;
  total_detectado?: number | null;
  fecha_detectada?: string | null;
  categoria_sugerida?: string | null;
  confianza?: number | null;
  procesado: boolean;
}

export interface ResumenMensual {
  totalMes: number;
  totalHoy: number;
  totalGastos: number;
  categoriaTop: string;
  porcentajeVsMesAnterior: number;
}

// ── Interfaces auxiliares para la UI ─────────────────────────────

export interface SummaryCard {
  icono: string;
  titulo: string;
  valor: string;
  color: string;
}

export interface GastoDisplay {
  id: number;
  icono: string;
  color: string;
  concepto: string;
  comercio: string;
  fechaLabel: string;
  monto: number;
  categoria_nombre: string;
  categoria_color:  string;
}



//resumen

export interface MonthlySummary {
  totalAmount:      number;
  percentageChange: number;
  changeType:       'increase' | 'decrease';
  comparisonText:   string;
}

export interface CategoryBreakdown {
  id:         number;
  name:       string;
  icon:       string;
  color:      string;
  percentage: number;
  amount:     number;
}

export interface TopCategory {
  id:         number;
  name:       string;
  icon:       string;
  color:      string;
  percentage: number;
  amount:     number;
}

export interface DonaSegment {
  color:      string;
  percentage: number;
  offset:     number;   // acumulado para conic-gradient
}
