import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import {
  IonContent, IonIcon, IonFab, IonFabButton,
  IonSpinner, IonItemSliding, IonItem,
  IonItemOptions, IonItemOption,
  AlertController, ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline, searchOutline, ellipsisVerticalOutline,
  personCircleOutline, createOutline, trashOutline,
  closeOutline, calendarOutline, receiptOutline,
  documentTextOutline, scanOutline, restaurantOutline, cartOutline,
  carOutline, fastFoodOutline, bagHandleOutline,
  basketOutline, busOutline, cafeOutline, cardOutline,
  cashOutline, gameControllerOutline, medkitOutline,
  schoolOutline, shirtOutline, homeOutline, walletOutline,
  airplaneOutline, fitnessOutline, heartOutline,
  constructOutline, phonePortraitOutline,
  ellipsisHorizontalOutline, pricetagOutline,
  storefrontOutline, chevronBackOutline, chevronForwardOutline,
} from 'ionicons/icons';

import { SupabaseService } from '../../services/supabase.service';
import { Gasto, Categoria, GastoDisplay } from '../../interfaces/gasto.interface';

type FiltroFechaModo = 'dia' | 'mes';

interface FiltroFechaAplicado {
  modo: FiltroFechaModo;
  valor: string;
}

interface DiaCalendario {
  fecha: string;
  dia: number;
  esMesActual: boolean;
  esSeleccionado: boolean;
  esHoy: boolean;
}

@Component({
  selector: 'app-page-gastos',
  templateUrl: './page-gastos.component.html',
  styleUrls:  ['./page-gastos.component.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonContent, IonIcon, IonFab, IonFabButton, IonSpinner,
    IonItemSliding, IonItem, IonItemOptions, IonItemOption,
  ],
})
export class PageGastosComponent implements OnInit, OnDestroy {

  // ── Estado general ────────────────────────────────────────────
  isLoading       = true;
  gastos:         Gasto[]     = [];
  gastosFiltrados: GastoDisplay[] = [];
  categorias:     Categoria[] = [];

  // ── Filtros ───────────────────────────────────────────────────
  busqueda           = '';
  categoriaActiva: number | null = null;   // null = "Todos"
  mostrarFiltroFecha = false;
  modoFiltroFecha: FiltroFechaModo = 'mes';
  fechaFiltroDia = this.toLocalDateInputValue(new Date());
  fechaFiltroMes = this.toLocalMonthInputValue(new Date());
  filtroFechaAplicado: FiltroFechaAplicado | null = null;
  calendarioFechaSeleccionada = this.parseFecha(this.fechaFiltroDia);
  calendarioMesVisible = this.parseMonthInputValue(this.fechaFiltroMes);
  readonly diasSemanaCalendario = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
  private readonly mesesCalendario = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];
  private readonly mesesCalendarioCorto = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
  ];
  private readonly diasCalendarioCorto = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];

  // ── Modal agregar/editar ──────────────────────────────────────
  mostrarModal  = false;
  modoEdicion   = false;
  guardando     = false;
  gastoEditando: Gasto | null = null;

  form = {
    concepto:     '',
    monto:        null as number | null,
    comercio:     '',
    descripcion:  '',
    metodo_pago:  'efectivo',
    categoria_id: null as number | null,
    fecha_gasto:  this.toLocalDateInputValue(new Date()),
  };

  metodosPago = ['efectivo', 'débito', 'crédito', 'transferencia'];

  private destroy$ = new Subject<void>();

  constructor(
    private supabaseService: SupabaseService,
    private router:          Router,
    private route:           ActivatedRoute,
    private alertCtrl:       AlertController,
    private toastCtrl:       ToastController,
  ) {
    addIcons({
      addOutline, searchOutline, ellipsisVerticalOutline,
      personCircleOutline, createOutline, trashOutline,
      closeOutline, calendarOutline, receiptOutline,
      documentTextOutline, scanOutline, restaurantOutline, cartOutline,
      carOutline, fastFoodOutline, bagHandleOutline,
      basketOutline, busOutline, cafeOutline, cardOutline,
      cashOutline, gameControllerOutline, medkitOutline,
      schoolOutline, shirtOutline, homeOutline, walletOutline,
      airplaneOutline, fitnessOutline, heartOutline,
      constructOutline, phonePortraitOutline,
      ellipsisHorizontalOutline, pricetagOutline,
      storefrontOutline, chevronBackOutline, chevronForwardOutline,
    });
  }

  async ngOnInit() {
    await this.cargarDatos();

    // Abrir modal si viene desde HomePage con queryParam
    this.route.queryParams
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        if (params['openAdd'] === 'true') {
          this.openAddExpense();
          // Limpiar queryParam sin recargar
          this.router.navigate([], {
            relativeTo: this.route,
            queryParams: {},
            replaceUrl: true,
          });
        }
      });
  }

  // ════════════════════════════════════════════════════════════
  // IONVIEWWILLENTER - Refresca datos cada vez que entra a la página
  // ════════════════════════════════════════════════════════════
  async ionViewWillEnter() {
    console.log('📄 Entrando a página de gastos - recargando datos');
    await this.cargarDatos();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ════════════════════════════════════════════════════════════
  // CARGA DE DATOS
  // ════════════════════════════════════════════════════════════

  async cargarDatos() {
    this.isLoading = true;
    try {
      const [gastos, categorias] = await Promise.all([
        this.supabaseService.getGastos(),
        this.supabaseService.getCategorias(),
      ]);
      this.gastos     = gastos;
      this.categorias = categorias;
      this.aplicarFiltros();
    } catch (e) {
      await this.toast('Error al cargar los gastos', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  // ════════════════════════════════════════════════════════════
  // FILTROS
  // ════════════════════════════════════════════════════════════

  seleccionarCategoria(id: number | null) {
    this.categoriaActiva = id;
    this.aplicarFiltros();
  }

  async agregarCategoria() {
    const alert = await this.alertCtrl.create({
      header: 'Nueva categoria',
      message: 'Escribe el nombre de la categoria que quieres agregar.',
      inputs: [
        {
          name: 'nombre',
          type: 'text',
          placeholder: 'Ej. Mascotas, Ropa, Cafes',
          attributes: {
            maxlength: 40,
          },
        },
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Guardar',
          handler: (data: any) => {
            const nombre = String(data?.nombre ?? '').trim();
            if (!nombre) {
              this.toast('Escribe un nombre para la categoria', 'warning');
              return false;
            }

            this.crearCategoriaRapida(nombre);
            return true;
          },
        },
      ],
    });

    await alert.present();
  }

  toggleFiltroFecha() {
    this.mostrarFiltroFecha = !this.mostrarFiltroFecha;
    if (this.mostrarFiltroFecha) {
      this.sincronizarCalendarioConFiltro();
    }
  }

  seleccionarModoFecha(modo: FiltroFechaModo) {
    this.modoFiltroFecha = modo;
  }

  cambiarMesCalendario(delta: number) {
    const diaActual = this.calendarioFechaSeleccionada.getDate();
    const nuevoMes = new Date(
      this.calendarioMesVisible.getFullYear(),
      this.calendarioMesVisible.getMonth() + delta,
      1
    );
    const ultimoDiaDelMes = new Date(
      nuevoMes.getFullYear(),
      nuevoMes.getMonth() + 1,
      0
    ).getDate();
    const nuevaFechaSeleccionada = new Date(
      nuevoMes.getFullYear(),
      nuevoMes.getMonth(),
      Math.min(diaActual, ultimoDiaDelMes)
    );

    this.calendarioMesVisible = nuevoMes;
    this.seleccionarFechaCalendario(nuevaFechaSeleccionada);
  }

  seleccionarDiaCalendario(dia: DiaCalendario) {
    const fecha = this.parseFecha(dia.fecha);
    this.calendarioMesVisible = new Date(fecha.getFullYear(), fecha.getMonth(), 1);
    this.seleccionarFechaCalendario(fecha);
  }

  aplicarFiltroFecha() {
    const valor = this.modoFiltroFecha === 'mes'
      ? this.fechaFiltroMes
      : this.fechaFiltroDia;

    if (!valor) {
      this.toast('Selecciona una fecha', 'warning');
      return;
    }

    this.filtroFechaAplicado = {
      modo: this.modoFiltroFecha,
      valor,
    };
    this.mostrarFiltroFecha = false;
    this.aplicarFiltros();
  }

  limpiarFiltroFecha() {
    this.filtroFechaAplicado = null;
    this.mostrarFiltroFecha = false;
    this.aplicarFiltros();
  }

  get fechaFiltroLabel(): string {
    if (!this.filtroFechaAplicado) return 'Fecha';

    if (this.filtroFechaAplicado.modo === 'mes') {
      const fecha = this.parseMonthInputValue(this.filtroFechaAplicado.valor);
      return this.formatMes(fecha);
    }

    const fecha = this.parseFecha(this.filtroFechaAplicado.valor);
    return fecha.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
    }).replace('.', '');
  }

  get calendarioFechaResumen(): string {
    const fecha = this.calendarioFechaSeleccionada;
    return `${this.diasCalendarioCorto[fecha.getDay()]}, ${this.mesesCalendarioCorto[fecha.getMonth()]} ${fecha.getDate()}`;
  }

  get calendarioMesLabel(): string {
    const fecha = this.calendarioMesVisible;
    return `${this.mesesCalendario[fecha.getMonth()]} ${fecha.getFullYear()}`;
  }

  get calendarioDias(): DiaCalendario[] {
    const year = this.calendarioMesVisible.getFullYear();
    const month = this.calendarioMesVisible.getMonth();
    const primerDia = new Date(year, month, 1);
    const inicioCalendario = new Date(year, month, 1 - primerDia.getDay());
    const hoy = this.toLocalDateInputValue(new Date());
    const seleccionado = this.toLocalDateInputValue(this.calendarioFechaSeleccionada);

    return Array.from({ length: 42 }, (_, index) => {
      const fecha = new Date(inicioCalendario);
      fecha.setDate(inicioCalendario.getDate() + index);
      const fechaLocal = this.toLocalDateInputValue(fecha);

      return {
        fecha: fechaLocal,
        dia: fecha.getDate(),
        esMesActual: fecha.getMonth() === month,
        esSeleccionado: fechaLocal === seleccionado,
        esHoy: fechaLocal === hoy,
      };
    });
  }

  onBusqueda() {
    this.aplicarFiltros();
  }

  private aplicarFiltros() {
    let resultado = [...this.gastos];

    if (this.filtroFechaAplicado) {
      resultado = resultado.filter(g => this.coincideConFiltroFecha(g));
    }

    // Filtro por categoría
    if (this.categoriaActiva !== null) {
      resultado = resultado.filter(
        g => g.categoria_id === this.categoriaActiva
      );
    }

    // Filtro por búsqueda
    const q = this.busqueda.toLowerCase().trim();
    if (q) {
      resultado = resultado.filter(g =>
        g.concepto.toLowerCase().includes(q)     ||
        (g.comercio  ?? '').toLowerCase().includes(q) ||
        (g.categoria?.nombre ?? '').toLowerCase().includes(q)
      );
    }

    this.gastosFiltrados = resultado.map(g => this.mapDisplay(g));
  }

  private coincideConFiltroFecha(gasto: Gasto): boolean {
    if (!this.filtroFechaAplicado) return true;

    const fechaGasto = this.parseFecha(gasto.fecha_gasto);
    const fechaLocal = this.toLocalDateInputValue(fechaGasto);

    if (this.filtroFechaAplicado.modo === 'dia') {
      return fechaLocal === this.filtroFechaAplicado.valor;
    }

    return fechaLocal.slice(0, 7) === this.filtroFechaAplicado.valor;
  }

  private seleccionarFechaCalendario(fecha: Date) {
    this.calendarioFechaSeleccionada = fecha;
    this.fechaFiltroDia = this.toLocalDateInputValue(fecha);
    this.fechaFiltroMes = this.toLocalMonthInputValue(fecha);
  }

  private async crearCategoriaRapida(nombre: string) {
    const existente = this.categorias.find(cat =>
      this.normalizarTexto(cat.nombre).trim() === this.normalizarTexto(nombre).trim()
    );

    if (existente) {
      this.form.categoria_id = existente.id;
      await this.toast('La categoria ya existe y fue seleccionada', 'warning');
      return;
    }

    try {
      const nuevaCategoria = await this.supabaseService.crearCategoria({
        nombre,
        icono: this.inferirIconoCategoria(nombre),
        color: this.generarColorCategoria(nombre),
        activo: true,
      });

      this.categorias = [...this.categorias, nuevaCategoria]
        .sort((a, b) => a.nombre.localeCompare(b.nombre));
      this.form.categoria_id = nuevaCategoria.id;
      await this.toast('Categoria agregada', 'success');
    } catch (e) {
      await this.toast('No se pudo agregar la categoria', 'danger');
    }
  }

  private sincronizarCalendarioConFiltro() {
    if (this.filtroFechaAplicado?.modo === 'dia') {
      const fecha = this.parseFecha(this.filtroFechaAplicado.valor);
      this.calendarioMesVisible = new Date(fecha.getFullYear(), fecha.getMonth(), 1);
      this.seleccionarFechaCalendario(fecha);
      return;
    }

    if (this.filtroFechaAplicado?.modo === 'mes') {
      const fecha = this.parseMonthInputValue(this.filtroFechaAplicado.valor);
      this.calendarioMesVisible = fecha;
      this.seleccionarFechaCalendario(fecha);
      return;
    }

    this.calendarioMesVisible = this.parseMonthInputValue(this.fechaFiltroMes);
  }

  private mapDisplay(g: Gasto): GastoDisplay {
    return {
      id:         g.id,
      icono:      this.getCategoriaIcon(g.categoria),
      color:      g.categoria?.color  ?? '#3880ff',
      concepto:   g.concepto,
      comercio:   g.comercio          ?? '',
      fechaLabel: this.formatFecha(g.creado_en ?? g.fecha_gasto),
      monto:      g.monto,
      // campos extra para edición
      categoria_nombre: g.categoria?.nombre ?? '',
      categoria_color:  g.categoria?.color  ?? '#ccc',
    } as any;
  }

  getCategoriaIcon(categoria?: Pick<Categoria, 'nombre' | 'icono'> | null): string {
    const nombre = this.normalizarTexto(categoria?.nombre);
    if (nombre.includes('comida') || nombre.includes('restaurante')) return 'restaurant-outline';
    if (nombre.includes('compra') || nombre.includes('super')) return 'cart-outline';
    if (nombre.includes('transporte') || nombre.includes('gasolina')) return 'car-outline';
    if (nombre.includes('educacion') || nombre.includes('escuela')) return 'school-outline';
    if (nombre.includes('entretenimiento') || nombre.includes('ocio')) return 'game-controller-outline';
    if (nombre.includes('salud') || nombre.includes('farmacia')) return 'medkit-outline';
    if (nombre.includes('servicio')) return 'construct-outline';

    const icono = this.normalizarIcono(categoria?.icono);
    if (icono) return icono;

    return 'receipt-outline';
  }

  private normalizarIcono(icono?: string | null): string | null {
    const value = icono?.trim();
    if (!value) return null;

    const aliases: Record<string, string> = {
      restaurant: 'restaurant-outline',
      food: 'restaurant-outline',
      comida: 'restaurant-outline',
      fastfood: 'fast-food-outline',
      fast_food: 'fast-food-outline',
      compras: 'cart-outline',
      compra: 'cart-outline',
      shopping: 'bag-handle-outline',
      transporte: 'car-outline',
      transport: 'car-outline',
      car: 'car-outline',
      bus: 'bus-outline',
      educacion: 'school-outline',
      education: 'school-outline',
      entretenimiento: 'game-controller-outline',
      salud: 'medkit-outline',
      health: 'medkit-outline',
      servicios: 'construct-outline',
      otros: 'ellipsis-horizontal-outline',
    };

    return aliases[value.toLowerCase()] ?? value;
  }

  private normalizarTexto(value?: string | null): string {
    return (value ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  // ════════════════════════════════════════════════════════════
  // AGREGAR GASTO
  // ════════════════════════════════════════════════════════════

  private inferirIconoCategoria(nombre: string): string {
    const texto = this.normalizarTexto(nombre);
    if (texto.includes('comida') || texto.includes('restaurante') || texto.includes('cafe')) return 'restaurant-outline';
    if (texto.includes('compra') || texto.includes('super') || texto.includes('tienda')) return 'cart-outline';
    if (texto.includes('transporte') || texto.includes('gasolina')) return 'car-outline';
    if (texto.includes('educacion') || texto.includes('escuela')) return 'school-outline';
    if (texto.includes('entretenimiento') || texto.includes('ocio')) return 'game-controller-outline';
    if (texto.includes('salud') || texto.includes('farmacia')) return 'medkit-outline';
    if (texto.includes('servicio')) return 'construct-outline';
    return 'receipt-outline';
  }

  private generarColorCategoria(nombre: string): string {
    const colores = [
      '#3880ff', '#2dd36f', '#ffc409', '#eb445a',
      '#3dc2ff', '#5260ff', '#7c3aed', '#f97316',
    ];
    const texto = this.normalizarTexto(nombre).trim();
    const hash = Array.from(texto).reduce(
      (acc, char) => char.charCodeAt(0) + ((acc << 5) - acc),
      0
    );

    return colores[Math.abs(hash) % colores.length];
  }

  openAddExpense() {
    this.modoEdicion  = false;
    this.gastoEditando = null;
    this.resetForm();
    this.mostrarModal = true;
  }

  closeExpenseForm() {
    this.mostrarModal = false;
    this.resetForm();
  }

  goToScanFromModal(): void {
    this.mostrarModal = false;
    this.router.navigate(['/tabs/escanear']);
  }

  async saveExpense() {
    if (!this.validarForm()) return;

    this.guardando = true;
    try {

      const payload = {
        concepto:     this.form.concepto.trim(),
        monto:        this.form.monto!,
        comercio:     this.form.comercio.trim()    || null,
        descripcion:  this.form.descripcion.trim() || null,
        metodo_pago:  this.form.metodo_pago,
        categoria_id: this.form.categoria_id!,
        fecha_gasto:  this.form.fecha_gasto,
        estado:       'activo',
      };

      if (this.modoEdicion && this.gastoEditando) {
        await this.updateExpense(this.gastoEditando.id, payload);
      } else {
        await this.createExpense(payload);
      }

      this.closeExpenseForm();
      await this.cargarDatos();
      await this.toast(
        this.modoEdicion ? 'Gasto actualizado ✅' : 'Gasto registrado ✅',
        'success'
      );
    } catch (e) {
      await this.toast('Error al guardar el gasto', 'danger');
    } finally {
      this.guardando = false;
    }
  }

  // ════════════════════════════════════════════════════════════
  // EDITAR GASTO
  // ════════════════════════════════════════════════════════════

  editExpense(gasto: Gasto, slidingItem?: IonItemSliding) {
    slidingItem?.close();
    this.modoEdicion  = true;
    this.gastoEditando = gasto;

    this.form = {
      concepto:     gasto.concepto,
      monto:        gasto.monto,
      comercio:     gasto.comercio     ?? '',
      descripcion:  gasto.descripcion  ?? '',
      metodo_pago:  gasto.metodo_pago  ?? 'efectivo',
      categoria_id: gasto.categoria_id,
      fecha_gasto:  gasto.fecha_gasto.split('T')[0],
    };

    this.mostrarModal = true;
  }

  editExpenseById(id: number, slidingItem?: IonItemSliding) {
    const gasto = this.gastos.find(g => g.id === id);
    if (!gasto) {
      slidingItem?.close();
      return;
    }

    this.editExpense(gasto, slidingItem);
  }

  private async updateExpense(id: number, data: any) {
    await this.supabaseService.actualizarGasto(id, data);
  }

  private async createExpense(data: any) {
    await this.supabaseService.crearGasto(data);
  }

  // ════════════════════════════════════════════════════════════
  // ELIMINAR GASTO
  // ════════════════════════════════════════════════════════════

  async confirmDelete(gasto: Gasto, slidingItem?: IonItemSliding) {
    slidingItem?.close();

    const alert = await this.alertCtrl.create({
      header:  'Eliminar gasto',
      message: `¿Eliminar "${gasto.concepto}"?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text:    'Eliminar',
          role:    'destructive',
          handler: () => this.deleteExpense(gasto.id),
        },
      ],
    });
    await alert.present();
  }

  async confirmDeleteById(id: number, slidingItem?: IonItemSliding) {
    const gasto = this.gastos.find(g => g.id === id);
    if (!gasto) {
      slidingItem?.close();
      await this.toast('No se encontro el gasto seleccionado', 'warning');
      return;
    }

    await this.confirmDelete(gasto, slidingItem);
  }

  async deleteExpense(id: number) {
    try {
      await this.supabaseService.eliminarGasto(id);
      await this.cargarDatos();
      await this.toast('Gasto eliminado', 'success');
    } catch (e) {
      await this.toast('Error al eliminar', 'danger');
    }
  }

  // ════════════════════════════════════════════════════════════
  // HELPERS
  // ════════════════════════════════════════════════════════════

  private validarForm(): boolean {
    if (!this.form.concepto.trim()) {
      this.toast('El concepto es requerido', 'warning'); return false;
    }
    if (!this.form.monto || this.form.monto <= 0) {
      this.toast('Ingresa un monto válido', 'warning'); return false;
    }
    if (!this.form.categoria_id) {
      this.toast('Selecciona una categoría', 'warning'); return false;
    }
    if (!this.form.fecha_gasto) {
      this.toast('Selecciona una fecha', 'warning'); return false;
    }
    return true;
  }

  private resetForm() {
    this.form = {
      concepto: '', monto: null, comercio: '',
      descripcion: '', metodo_pago: 'efectivo',
      categoria_id: null,
      fecha_gasto: this.toLocalDateInputValue(new Date()),
    };
  }

  private toLocalDateInputValue(fecha: Date): string {
    const pad = (value: number) => value.toString().padStart(2, '0');
    return [
      fecha.getFullYear(),
      pad(fecha.getMonth() + 1),
      pad(fecha.getDate()),
    ].join('-');
  }

  private toLocalMonthInputValue(fecha: Date): string {
    const pad = (value: number) => value.toString().padStart(2, '0');
    return [
      fecha.getFullYear(),
      pad(fecha.getMonth() + 1),
    ].join('-');
  }

  private formatFecha(fecha: string): string {
    const d = this.parseFecha(fecha);
    const fechaLabel = d.toLocaleDateString('es-MX', {
      day: '2-digit', month: '2-digit',
    });

    if (!fecha.includes('T')) return fechaLabel;

    const hora = d.toLocaleTimeString('es-MX', {
      hour: '2-digit', minute: '2-digit',
    });

    return `${fechaLabel}, ${hora}`;
  }

  private parseFecha(fecha: string): Date {
    if (!fecha.includes('T')) {
      const [year, month, day] = fecha.split('-').map(Number);
      return new Date(year, month - 1, day);
    }

    return new Date(fecha);
  }

  private parseMonthInputValue(valor: string): Date {
    const [year, month] = valor.split('-').map(Number);
    return new Date(year, month - 1, 1);
  }

  private formatMes(fecha: Date): string {
    return fecha.toLocaleDateString('es-MX', {
      month: 'short',
      year: 'numeric',
    }).replace('.', '');
  }

  formatMonto(monto: number): string {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency', currency: 'MXN',
    }).format(monto);
  }

  getCategoriaById(id: number): Categoria | undefined {
    return this.categorias.find(c => c.id === id);
  }

  private async toast(
    message: string,
    color: 'success' | 'danger' | 'warning' = 'success'
  ) {
    const t = await this.toastCtrl.create({
      message, duration: 2200, color, position: 'top',
    });
    await t.present();
  }

  revisarOtrosMeses() {
    this.busqueda = '';
    this.categoriaActiva = null;
    this.filtroFechaAplicado = null;
    this.mostrarFiltroFecha = false;
    this.aplicarFiltros();
  }
}
