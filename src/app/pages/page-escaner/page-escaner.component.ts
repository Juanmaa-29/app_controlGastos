import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonContent, IonIcon, IonSpinner,
  ToastController, AlertController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  cameraOutline, imagesOutline, sparklesOutline,
  closeOutline, checkmarkOutline, receiptOutline,
  personCircleOutline, trashOutline, createOutline,
  refreshOutline, documentTextOutline, alertCircleOutline,
  addOutline, restaurantOutline, cartOutline, carOutline,
  schoolOutline, gameControllerOutline, medkitOutline, constructOutline,
} from 'ionicons/icons';

import { SupabaseService } from '../../services/supabase.service';
import { Categoria } from '../../interfaces/gasto.interface';

// ── Resultado del análisis IA ─────────────────────────────────────
export interface ResultadoIA {
  concepto:    string;
  monto:       number | null;
  comercio:    string;
  fecha_gasto: string;
  categoria_id: number | null;
  descripcion: string;
  metodo_pago: string;
  confianza:   'alta' | 'media' | 'baja';
}

// ── Captura reciente ──────────────────────────────────────────────
export interface CapturaReciente {
  id:       string;
  nombre:   string;
  dataUrl:  string;
  fecha:    Date;
}

interface FiltroCategoriaTicket {
  categoria: string;
  palabrasClave: string[];
}

interface AnalisisTicketResponse {
  concepto: string;
  monto: number | null;
  comercio: string;
  fecha_gasto: string;
  descripcion: string;
  metodo_pago: string;
  confianza: 'alta' | 'media' | 'baja';
}

@Component({
  selector: 'app-page-escaner',
  templateUrl: './page-escaner.component.html',
  styleUrls: ['./page-escaner.component.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonContent, IonIcon, IonSpinner,
  ],
})
export class PageEscanerComponent implements OnInit, OnDestroy {

  // ── Estado principal ──────────────────────────────────────────
  /** 'idle' | 'preview' | 'analyzing' | 'result' | 'saving' */
  estado: 'idle' | 'preview' | 'analyzing' | 'result' | 'saving' = 'idle';

  imagenDataUrl: string | null = null;   // base64 de la foto capturada
  categorias: Categoria[]      = [];

  // ── Resultado IA ──────────────────────────────────────────────
  resultadoIA: ResultadoIA | null = null;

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

  // ── Capturas recientes (en memoria) ──────────────────────────
  capturasRecientes: CapturaReciente[] = [];

  // ── Drag ──────────────────────────────────────────────────────
  isDragging = false;

  private fileInputEl: HTMLInputElement | null = null;
  private cameraInputEl: HTMLInputElement | null = null;
  private readonly filtrosCategoriaTicket: FiltroCategoriaTicket[] = [
    {
      categoria: 'Comida',
      palabrasClave: [
        'dairy queen',
        'uber eats',
        'ubereats',
        'comida rapida',
        'restaurante',
        'restaurant',
        'taqueria',
        'tacos',
        'pizza',
        'mcdonalds',
        'mcdonald',
        'burger king',
        'kfc',
        'dominos',
        'little caesars',
        'starbucks',
        'subway',
      ],
    },
    {
      categoria: 'Compras',
      palabrasClave: [
        'walmart',
        'soriana',
        'ley',
        'casa ley',
        'super ley',
        'supermercado',
        'bodega aurrera',
        'aurrera',
        'chedraui',
        'costco',
        'sams',
        'oxxo',
        'tienda',
      ],
    },
  ];

  constructor(
    private supabaseService: SupabaseService,
    private router:          Router,
    private toastCtrl:       ToastController,
    private alertCtrl:       AlertController,
  ) {
    addIcons({
      cameraOutline, imagesOutline, sparklesOutline,
      closeOutline, checkmarkOutline, receiptOutline,
      personCircleOutline, trashOutline, createOutline,
      refreshOutline, documentTextOutline, alertCircleOutline,
      addOutline, restaurantOutline, cartOutline, carOutline,
      schoolOutline, gameControllerOutline, medkitOutline, constructOutline,
    });
  }

  async ngOnInit() {
    this.categorias = await this.supabaseService.getCategorias();
    this._crearInputsOcultos();
  }

  ngOnDestroy() {
    this.fileInputEl?.remove();
    this.cameraInputEl?.remove();
  }

  // ════════════════════════════════════════════════════════════
  // INPUTS OCULTOS
  // ════════════════════════════════════════════════════════════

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

  private _crearInputsOcultos() {
    // Input para galería
    this.fileInputEl = document.createElement('input');
    this.fileInputEl.type   = 'file';
    this.fileInputEl.accept = 'image/*';
    this.fileInputEl.style.display = 'none';
    this.fileInputEl.addEventListener('change', (e) => this._onFileSelected(e));
    document.body.appendChild(this.fileInputEl);

    // Input para cámara
    this.cameraInputEl = document.createElement('input');
    this.cameraInputEl.type   = 'file';
    this.cameraInputEl.accept = 'image/*';
    this.cameraInputEl.capture = 'environment';
    this.cameraInputEl.style.display = 'none';
    this.cameraInputEl.addEventListener('change', (e) => this._onFileSelected(e));
    document.body.appendChild(this.cameraInputEl);
  }

  // ════════════════════════════════════════════════════════════
  // ACCIONES DE CAPTURA
  // ════════════════════════════════════════════════════════════

  abrirCamara() {
    this.cameraInputEl?.click();
  }

  abrirGaleria() {
    this.fileInputEl?.click();
  }

  usarCaptura(captura: CapturaReciente) {
    this.imagenDataUrl = captura.dataUrl;
    this.estado        = 'preview';
  }

  private _onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file  = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      this.imagenDataUrl = reader.result as string;
      this.estado        = 'preview';
      this._agregarCapturaReciente(file.name, this.imagenDataUrl!);
    };
    reader.readAsDataURL(file);
    input.value = '';   // permite re-seleccionar el mismo archivo
  }

  private _agregarCapturaReciente(nombre: string, dataUrl: string) {
    this.capturasRecientes.unshift({
      id:      Date.now().toString(),
      nombre,
      dataUrl,
      fecha:   new Date(),
    });
    if (this.capturasRecientes.length > 5) {
      this.capturasRecientes.pop();
    }
  }

  // ════════════════════════════════════════════════════════════
  // DRAG & DROP
  // ════════════════════════════════════════════════════════════

  onDragOver(e: DragEvent) {
    e.preventDefault();
    this.isDragging = true;
  }

  onDragLeave() {
    this.isDragging = false;
  }

  onDrop(e: DragEvent) {
    e.preventDefault();
    this.isDragging = false;
    const file = e.dataTransfer?.files[0];
    if (!file || !file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = () => {
      this.imagenDataUrl = reader.result as string;
      this.estado        = 'preview';
      this._agregarCapturaReciente(file.name, this.imagenDataUrl!);
    };
    reader.readAsDataURL(file);
  }



  // ════════════════════════════════════════════════════════════
  // ANÁLISIS IA — llamada segura mediante Supabase Edge Function
  // ════════════════════════════════════════════════════════════

  async analizarConIA() {
    if (!this.imagenDataUrl) return;
    this.estado = 'analyzing';

    try {
      const resultado = await this._analizarConGroq(this.imagenDataUrl);
      this.resultadoIA = resultado;
      this._poblarForm(resultado);
      this.estado = 'result';
    } catch (e: any) {
      console.error('Error al analizar:', e);
      await this.toast(
        e?.message ?? 'No se pudo analizar el ticket. Inténtalo de nuevo.',
        'danger'
      );
      this.estado = 'preview';
    }
  }

  private async _analizarConGroq(dataUrl: string): Promise<ResultadoIA> {
    const today = this.toLocalDateInputValue(new Date());

    const { data, error } =
      await this.supabaseService.client.functions.invoke<AnalisisTicketResponse>(
        'analyze-ticket',
        {
          body: {
            imageDataUrl: dataUrl,
            today,
          },
        }
      );

    if (error) {
      console.error('Error en analyze-ticket:', error);

      let message = 'No se pudo contactar el servicio de análisis de tickets.';
      const response = (error as { context?: Response }).context;

      if (response) {
        const payload = (await response
          .clone()
          .json()
          .catch(() => null)) as { error?: string } | null;

        if (payload?.error) message = payload.error;
      }

      throw new Error(message);
    }

    if (!data) {
      throw new Error('La IA no devolvió información del ticket.');
    }

    const resultado: ResultadoIA = {
      concepto: String(data.concepto ?? 'Gasto general'),
      monto: data.monto != null ? Number(data.monto) : null,
      comercio: String(data.comercio ?? ''),
      fecha_gasto: String(data.fecha_gasto ?? today),
      categoria_id: null,
      descripcion: String(data.descripcion ?? ''),
      metodo_pago: String(data.metodo_pago ?? 'efectivo'),
      confianza: (data.confianza ?? 'media') as 'alta' | 'media' | 'baja',
    };

    resultado.categoria_id = this._detectarCategoriaId(resultado);
    return resultado;
  }

  private _detectarCategoriaId(resultado: ResultadoIA): number | null {
    const textoTicket = this._normalizarTexto([
      resultado.comercio,
      resultado.concepto,
      resultado.descripcion,
    ].join(' '));

    const filtro = this.filtrosCategoriaTicket.find(item =>
      item.palabrasClave.some(palabra =>
        this._contienePalabraClave(textoTicket, palabra)
      )
    );

    if (!filtro) return null;
    return this._buscarCategoriaIdPorNombre(filtro.categoria);
  }

  private _buscarCategoriaIdPorNombre(nombre: string): number | null {
    const nombreNormalizado = this._normalizarTexto(nombre);
    const categoria = this.categorias.find(cat =>
      this._normalizarTexto(cat.nombre) === nombreNormalizado
    ) ?? this.categorias.find(cat =>
      this._normalizarTexto(cat.nombre).includes(nombreNormalizado)
    );

    return categoria?.id ?? null;
  }

  private _contienePalabraClave(texto: string, palabraClave: string): boolean {
    const clave = this._normalizarTexto(palabraClave);
    if (!clave) return false;

    const escaped = clave.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|\\s)${escaped}(\\s|$)`).test(texto);
  }

  private _normalizarTexto(texto: string | null | undefined): string {
    return (texto ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  getCategoriaIcon(categoria?: Pick<Categoria, 'nombre' | 'icono'> | null): string {
    const icono = categoria?.icono?.trim();
    if (icono) return icono;
    return this.inferirIconoCategoria(categoria?.nombre ?? '');
  }

  private async crearCategoriaRapida(nombre: string) {
    const existente = this.categorias.find(cat =>
      this._normalizarTexto(cat.nombre) === this._normalizarTexto(nombre)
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

  private inferirIconoCategoria(nombre: string): string {
    const texto = this._normalizarTexto(nombre);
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
    const texto = this._normalizarTexto(nombre);
    const hash = Array.from(texto).reduce(
      (acc, char) => char.charCodeAt(0) + ((acc << 5) - acc),
      0
    );

    return colores[Math.abs(hash) % colores.length];
  }

  private _poblarForm(r: ResultadoIA) {
    this.form = {
      concepto:     r.concepto,
      monto:        r.monto,
      comercio:     r.comercio,
      descripcion:  r.descripcion,
      metodo_pago:  r.metodo_pago,
      categoria_id: r.categoria_id,
      fecha_gasto:  r.fecha_gasto,
    };
  }

  // ════════════════════════════════════════════════════════════
  // GUARDAR GASTO
  // ════════════════════════════════════════════════════════════

  async guardarGasto() {
    if (!this._validarForm()) return;

    this.estado = 'saving';
    try {
      await this.supabaseService.crearGasto({
        concepto:     this.form.concepto.trim(),
        monto:        this.form.monto!,
        comercio:     this.form.comercio.trim()    || null,
        descripcion:  this.form.descripcion.trim() || null,
        metodo_pago:  this.form.metodo_pago,
        categoria_id: this.form.categoria_id!,
        fecha_gasto:  this.form.fecha_gasto,
        estado:       'activo',
      });

      await this.toast('Gasto guardado ✅', 'success');
      this.reiniciar();
    } catch (e) {
      await this.toast('Error al guardar el gasto', 'danger');
      this.estado = 'result';
    }
  }

  // ════════════════════════════════════════════════════════════
  // NAVEGACIÓN DE ESTADO
  // ════════════════════════════════════════════════════════════

  reiniciar() {
    this.estado        = 'idle';
    this.imagenDataUrl = null;
    this.resultadoIA   = null;
    this._resetForm();
  }

  volverAPreview() {
    this.estado = 'preview';
  }

  // ════════════════════════════════════════════════════════════
  // HELPERS
  // ════════════════════════════════════════════════════════════

  private _validarForm(): boolean {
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

  private _resetForm() {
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

  formatMonto(monto: number | null): string {
    if (!monto) return '$0.00';
    return new Intl.NumberFormat('es-MX', {
      style: 'currency', currency: 'MXN',
    }).format(monto);
  }

  confianzaLabel(c: 'alta' | 'media' | 'baja'): string {
    return { alta: 'Alta confianza', media: 'Confianza media', baja: 'Baja confianza' }[c];
  }

  confianzaColor(c: 'alta' | 'media' | 'baja'): string {
    return { alta: '#2dd36f', media: '#ffc409', baja: '#eb445a' }[c];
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
}
