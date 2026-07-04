import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonIcon, IonFab, IonFabButton, IonSpinner,
  ModalController, AlertController, ToastController,
  PopoverController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline, notificationsOutline, trendingUpOutline,
  calendarOutline, receiptOutline, restaurantOutline,
  cartOutline, carOutline, scanOutline,
  chevronBackOutline, chevronForwardOutline, personCircleOutline,
  personOutline, logOutOutline, notificationsOffOutline, checkmarkCircleOutline,
  trashOutline, closeOutline,
  fastFoodOutline, bagHandleOutline, basketOutline,
  busOutline, cafeOutline, cardOutline, cashOutline,
  gameControllerOutline, medkitOutline, schoolOutline,
  shirtOutline, homeOutline, walletOutline,
  airplaneOutline, fitnessOutline, heartOutline,
  constructOutline, phonePortraitOutline,
  ellipsisHorizontalOutline, pricetagOutline,
  storefrontOutline,
} from 'ionicons/icons';

import { SupabaseService } from '../services/supabase.service';
import { AuthService } from '../services/auth.service';
import {
  ResumenMensual,
  Gasto,
  SummaryCard,
  GastoDisplay,
  Categoria,
} from '../interfaces/gasto.interface';

// ── Interfaz para notificaciones (UI only) ───────────────────────
interface Notificacion {
  id: number;
  titulo: string;
  mensaje: string;
  leida: boolean;
  hora: string;
  icono: string;
  color: string;
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent, IonIcon,
    IonFab, IonFabButton, IonSpinner,
  ],
})
export class HomePage implements OnInit {

  // ── Estado general ───────────────────────────────────────────
  isLoading = true;
  resumen: ResumenMensual | null = null;
  summaryCards: SummaryCard[] = [];
  gastosRecientes: GastoDisplay[] = [];
  mesTotalSeleccionado = this.getInicioMes(new Date());
  cargandoResumen = false;
  mostrarUsuarioMenu = false;

  // ── Estado del panel de notificaciones ──────────────────────
  mostrarNotificaciones = false;
  notificaciones: Notificacion[] = [
    {
      id: 1,
      titulo: '¡Gasto registrado!',
      mensaje: 'Se registró un gasto de $85.00 en OXXO.',
      leida: false,
      hora: 'Hace 5 min',
      icono: 'checkmark-circle-outline',
      color: '#2dd36f',
    },
    {
      id: 2,
      titulo: 'Resumen del día',
      mensaje: 'Hoy llevas $120.00 en gastos.',
      leida: false,
      hora: 'Hace 1 hora',
      icono: 'receipt-outline',
      color: '#3880ff',
    },
    {
      id: 3,
      titulo: 'Meta mensual',
      mensaje: 'Llevas el 60% de tu presupuesto mensual.',
      leida: true,
      hora: 'Ayer',
      icono: 'trending-up-outline',
      color: '#eb445a',
    },
  ];

  // ── Estado del modal de agregar gasto ────────────────────────
  mostrarModalGasto = false;
  nuevoGasto = {
    concepto: '',
    monto: null as number | null,
    comercio: '',
    metodo_pago: 'efectivo',
    categoria_id: null as number | null,
    fecha_gasto: this.toLocalDateInputValue(new Date()),
    descripcion: '',
  };
  categorias: any[] = [];
  guardandoGasto = false;
  private datosCargados = false;

  constructor(
    private supabaseService: SupabaseService,
    private authService: AuthService,
    private router: Router,
    private toastCtrl: ToastController,
    private alertCtrl: AlertController,
  ) {
    addIcons({
      addOutline, notificationsOutline, trendingUpOutline,
      calendarOutline, receiptOutline, restaurantOutline,
      cartOutline, carOutline, scanOutline,
      chevronBackOutline, chevronForwardOutline, personCircleOutline,
      personOutline, logOutOutline, notificationsOffOutline, checkmarkCircleOutline,
      trashOutline, closeOutline,
      fastFoodOutline, bagHandleOutline, basketOutline,
      busOutline, cafeOutline, cardOutline, cashOutline,
      gameControllerOutline, medkitOutline, schoolOutline,
      shirtOutline, homeOutline, walletOutline,
      airplaneOutline, fitnessOutline, heartOutline,
      constructOutline, phonePortraitOutline,
      ellipsisHorizontalOutline, pricetagOutline,
      storefrontOutline,
    });
  }

  async ngOnInit() {
    await this.cargarDatos();
    this.datosCargados = true;
  }

  async ionViewWillEnter() {
    if (this.datosCargados) {
      await this.cargarDatos();
    }
  }

  // ════════════════════════════════════════════════════════════
  // CARGA DE DATOS
  // ════════════════════════════════════════════════════════════

  async cargarDatos() {
    this.isLoading = true;
    try {
      const [resumen, gastos, categorias] = await Promise.all([
        this.supabaseService.getResumenMensual(this.mesTotalSeleccionado),
        this.supabaseService.getGastos(5),
        this.supabaseService.getCategorias(),
      ]);

      this.resumen       = resumen;
      this.summaryCards  = this.buildSummaryCards(resumen);
      this.gastosRecientes = gastos.map(g => this.mapGastoDisplay(g));
      this.categorias    = categorias;

    } catch (error) {
      console.error('Error cargando datos:', error);
      await this.mostrarToast('Error al cargar los datos', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  async cambiarMesTotal(direccion: number) {
    this.mesTotalSeleccionado = new Date(
      this.mesTotalSeleccionado.getFullYear(),
      this.mesTotalSeleccionado.getMonth() + direccion,
      1
    );

    await this.cargarResumenMensual();
  }

  get totalMesTitulo(): string {
    return `Total De ${this.nombreMes(this.mesTotalSeleccionado)}`;
  }

  get usuarioNombre(): string {
    return this.authService.getSession()?.name ?? 'Usuario';
  }

  // ════════════════════════════════════════════════════════════
  // NOTIFICACIONES
  // ════════════════════════════════════════════════════════════

  get notificacionesSinLeer(): number {
    return this.notificaciones.filter(n => !n.leida).length;
  }

  toggleNotificaciones() {
    this.mostrarNotificaciones = !this.mostrarNotificaciones;
    this.mostrarUsuarioMenu = false;
    // Cerrar modal si está abierto
    if (this.mostrarNotificaciones) {
      this.mostrarModalGasto = false;
    }
  }

  marcarLeida(notif: Notificacion) {
    notif.leida = true;
  }

  marcarTodasLeidas() {
    this.notificaciones.forEach(n => n.leida = true);
  }

  eliminarNotificacion(id: number) {
    this.notificaciones = this.notificaciones.filter(n => n.id !== id);
  }

  cerrarNotificaciones() {
    this.mostrarNotificaciones = false;
  }

  toggleUsuarioMenu() {
    this.mostrarUsuarioMenu = !this.mostrarUsuarioMenu;
    this.mostrarNotificaciones = false;

    if (this.mostrarUsuarioMenu) {
      this.mostrarModalGasto = false;
    }
  }

  cerrarUsuarioMenu() {
    this.mostrarUsuarioMenu = false;
  }

  // ════════════════════════════════════════════════════════════
  // MODAL — AGREGAR GASTO (+)
  // ════════════════════════════════════════════════════════════

  abrirModalGasto() {
    this.resetNuevoGasto();
    this.mostrarModalGasto = true;
    this.mostrarNotificaciones = false;
    this.mostrarUsuarioMenu = false;
  }

  cerrarModalGasto() {
    this.mostrarModalGasto = false;
    this.resetNuevoGasto();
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
              this.mostrarToast('Escribe un nombre para la categoria', 'warning');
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

  private resetNuevoGasto() {
    this.nuevoGasto = {
      concepto: '',
      monto: null,
      comercio: '',
      metodo_pago: 'efectivo',
      categoria_id: null,
      fecha_gasto: this.toLocalDateInputValue(new Date()),
      descripcion: '',
    };
  }

  async guardarGasto() {
    // ── Validaciones ─────────────────────────────────────────
    if (!this.nuevoGasto.concepto.trim()) {
      await this.mostrarToast('El concepto es requerido', 'warning');
      return;
    }
    if (!this.nuevoGasto.monto || this.nuevoGasto.monto <= 0) {
      await this.mostrarToast('Ingresa un monto válido', 'warning');
      return;
    }
    if (!this.nuevoGasto.categoria_id) {
      await this.mostrarToast('Selecciona una categoría', 'warning');
      return;
    }

    if (!this.nuevoGasto.fecha_gasto) {
      await this.mostrarToast('Selecciona una fecha', 'warning');
      return;
    }

    this.guardandoGasto = true;
    try {

      await this.supabaseService.crearGasto({
        concepto:       this.nuevoGasto.concepto.trim(),
        monto:          this.nuevoGasto.monto,
        comercio:       this.nuevoGasto.comercio.trim() || null,
        metodo_pago:    this.nuevoGasto.metodo_pago,
        categoria_id:   this.nuevoGasto.categoria_id,
        descripcion:    this.nuevoGasto.descripcion.trim() || null,
        fecha_gasto:    this.nuevoGasto.fecha_gasto,
        estado:         'activo',
      });

      await this.mostrarToast('¡Gasto registrado exitosamente!', 'success');
      this.cerrarModalGasto();

      // Recargar datos para reflejar el nuevo gasto
      await this.cargarDatos();

    } catch (error) {
      console.error('Error guardando gasto:', error);
      await this.mostrarToast('Error al guardar el gasto', 'danger');
    } finally {
      this.guardandoGasto = false;
    }
  }

  // ════════════════════════════════════════════════════════════
  // NAVEGACIÓN
  // ════════════════════════════════════════════════════════════

  goToScan(): void {
  this.router.navigate(['/tabs/escanear']);
}

goToScanFromModal(): void {
  this.mostrarModalGasto = false;
  this.router.navigate(['/tabs/escanear']);
}

goToAllExpenses(): void {
  this.router.navigate(['/tabs/gastos']);
}

async logout(): Promise<void> {
  await this.authService.logout();
  this.mostrarUsuarioMenu = false;
  this.router.navigateByUrl('/login', { replaceUrl: true });
}

  // ════════════════════════════════════════════════════════════
  // HELPERS PRIVADOS
  // ════════════════════════════════════════════════════════════

  private buildSummaryCards(resumen: ResumenMensual): SummaryCard[] {
    return [
      {
        icono: 'calendar-outline',
        titulo: 'Hoy',
        valor: this.formatMonto(resumen.totalHoy),
        color: '#3880ff',
      },
      {
        icono: 'receipt-outline',
        titulo: 'Gastos',
        valor: `${resumen.totalGastos}`,
        color: '#2dd36f',
      },
      {
        icono: 'restaurant-outline',
        titulo: 'Top',
        valor: resumen.categoriaTop,
        color: '#eb445a',
      },
    ];
  }

  private async cargarResumenMensual() {
    this.cargandoResumen = true;

    try {
      const resumen = await this.supabaseService.getResumenMensual(
        this.mesTotalSeleccionado
      );
      this.resumen = resumen;
      this.summaryCards = this.buildSummaryCards(resumen);
    } catch (error) {
      console.error('Error cargando resumen mensual:', error);
      await this.mostrarToast('Error al cargar el total del mes', 'danger');
    } finally {
      this.cargandoResumen = false;
    }
  }

  private getInicioMes(fecha: Date): Date {
    return new Date(fecha.getFullYear(), fecha.getMonth(), 1);
  }

  private nombreMes(fecha: Date): string {
    return fecha.toLocaleDateString('es-MX', { month: 'long' })
      .replace(/^\w/, letra => letra.toUpperCase());
  }

  private mapGastoDisplay(gasto: Gasto): GastoDisplay {
    return {
      id:         gasto.id,
      icono:      this.getCategoriaIcon(gasto.categoria),
      color:      gasto.categoria?.color   ?? '#3880ff',
      concepto:   gasto.concepto,
      comercio:   gasto.comercio           ?? '',
      fechaLabel: this.formatFecha(gasto.creado_en ?? gasto.fecha_gasto),
      monto:      -gasto.monto,
      categoria_nombre: gasto.categoria?.nombre ?? 'Sin categoría',
      categoria_color:  gasto.categoria?.color  ?? '#3880ff',
    };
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

  private async crearCategoriaRapida(nombre: string) {
    const existente = this.categorias.find(cat =>
      this.normalizarTexto(cat.nombre).trim() === this.normalizarTexto(nombre).trim()
    );

    if (existente) {
      this.nuevoGasto.categoria_id = existente.id;
      await this.mostrarToast('La categoria ya existe y fue seleccionada', 'warning');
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
      this.nuevoGasto.categoria_id = nuevaCategoria.id;
      await this.mostrarToast('Categoria agregada', 'success');
    } catch (e) {
      await this.mostrarToast('No se pudo agregar la categoria', 'danger');
    }
  }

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

  private formatFecha(fecha: string): string {
    const d    = this.parseFecha(fecha);
    const hoy  = new Date();
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);

    const hora = d.toLocaleTimeString('es-MX', {
      hour: '2-digit', minute: '2-digit',
    });

    if (this.mismoDia(d, hoy))  return `Hoy, ${hora}`;
    if (this.mismoDia(d, ayer)) return `Ayer, ${hora}`;

    return `${d.toLocaleDateString('es-MX', {
      day: 'numeric', month: 'short',
    })}, ${hora}`;
  }

  private mismoDia(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear() &&
           a.getMonth()    === b.getMonth()    &&
           a.getDate()     === b.getDate();
  }

  private parseFecha(fecha: string): Date {
    if (!fecha.includes('T')) {
      const [year, month, day] = fecha.split('-').map(Number);
      return new Date(year, month - 1, day);
    }

    return new Date(fecha);
  }

  //fecha
  private toLocalDateInputValue(fecha: Date): string {
    const pad = (value: number) => value.toString().padStart(2, '0');
    return [
      fecha.getFullYear(),
      pad(fecha.getMonth() + 1),
      pad(fecha.getDate()),
    ].join('-');
  }

  formatMonto(monto: number): string {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      minimumFractionDigits: 2,
    }).format(monto);
  }

  private async mostrarToast(
    mensaje: string,
    color: 'success' | 'danger' | 'warning' = 'success'
  ) {
    const toast = await this.toastCtrl.create({
      message:  mensaje,
      duration: 2500,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
