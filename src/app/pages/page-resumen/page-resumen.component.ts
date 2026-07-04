import { CommonModule, DOCUMENT } from '@angular/common';
import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { IonContent, IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  analyticsOutline,
  airplaneOutline,
  appsOutline,
  bagHandleOutline,
  barChartOutline,
  basketOutline,
  bulbOutline,
  busOutline,
  calendarClearOutline,
  carOutline,
  cardOutline,
  cashOutline,
  cafeOutline,
  closeOutline,
  constructOutline,
  documentTextOutline,
  fastFoodOutline,
  fitnessOutline,
  gameControllerOutline,
  heartOutline,
  homeOutline,
  medkitOutline,
  notificationsOutline,
  personCircleOutline,
  pieChartOutline,
  pricetagOutline,
  receiptOutline,
  restaurantOutline,
  schoolOutline,
  shirtOutline,
  statsChartOutline,
  storefrontOutline,
  trendingDownOutline,
  trendingUpOutline,
  walletOutline,
  phonePortraitOutline,
  cartOutline,
} from 'ionicons/icons';

import { Gasto } from '../../interfaces/gasto.interface';
import { SupabaseService } from '../../services/supabase.service';

type PeriodKey = '1M' | '2M' | '3M' | '6M';
type EvolutionMode = 'normal' | 'acumulado';
type ModalType = 'category' | 'period' | 'analysis' | null;

interface PeriodOption {
  key: PeriodKey;
  label: string;
  months: number;
}

interface ExpenseTransaction {
  id: string;
  amount: number;
  concept: string;
  merchant: string;
  payment: string;
  date: Date;
  dateValue: string;
  monthKey: string;
  monthLabel: string;
  week: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
}

interface ChartPoint {
  key: string;
  label: string;
  value: number;
}

interface ChartDot extends ChartPoint {
  x: number;
  y: number;
}

interface PeriodSummary {
  key: PeriodKey;
  title: string;
  context: string;
  evolutionLabel: string;
  averageLabel: string;
  total: number;
  previousTotal: number;
  change: number;
  changeType: 'increase' | 'decrease';
  comparisonText: string;
  transactions: ExpenseTransaction[];
  previousTransactions: ExpenseTransaction[];
  evolution: ChartPoint[];
}

interface CategoryView {
  id: string;
  name: string;
  icon: string;
  color: string;
  amount: number;
  previousAmount: number;
  percentage: number;
  growth: number;
  movementCount: number;
  topMerchant: string;
}

interface DonutSegment {
  id: string;
  name: string;
  color: string;
  path: string;
  liftTransform: string;
}

interface Recommendation {
  title: string;
  text: string;
  icon: string;
}

interface MockCategory {
  name: 'Comida' | 'Transporte' | 'Hogar' | 'Ocio';
  icon: string;
  color: string;
  profiles: Array<{
    merchant: string;
    concept: string;
    payment: string;
  }>;
}

interface MockMonth {
  date: Date;
  totals: Record<MockCategory['name'], number>;
}

const PERIOD_OPTIONS: PeriodOption[] = [
  { key: '1M', label: '1M', months: 1 },
  { key: '2M', label: '2M', months: 2 },
  { key: '3M', label: '3M', months: 3 },
  { key: '6M', label: '6M', months: 6 },
];

const EMPTY_CATEGORY: CategoryView = {
  id: 'empty',
  name: 'Sin categoria',
  icon: 'receipt-outline',
  color: '#3880ff',
  amount: 0,
  previousAmount: 0,
  percentage: 0,
  growth: 0,
  movementCount: 0,
  topMerchant: 'Sin datos',
};

@Component({
  selector: 'app-page-resumen',
  templateUrl: './page-resumen.component.html',
  styleUrls: ['./page-resumen.component.scss'],
  standalone: true,
  imports: [CommonModule, IonContent, IonIcon, IonSpinner],
})
export class PageResumenComponent implements OnInit, OnDestroy {
  readonly periodOptions = PERIOD_OPTIONS;

  isLoading = true;
  usingMockData = false;
  selectedPeriod: PeriodKey = '3M';
  evolutionMode: EvolutionMode = 'normal';
  selectedCategoryId = EMPTY_CATEGORY.id;
  activeModal: ModalType = null;
  modalPoint: ChartPoint | null = null;
  modalCategoryFilter: CategoryView | null = null;
  modalCategory: CategoryView | null = null;

  transactions: ExpenseTransaction[] = [];
  categories: CategoryView[] = [];
  currentPeriod: PeriodSummary = this.createEmptyPeriod();
  recomendacion: Recommendation = {
    title: 'Resumen listo',
    text: 'Registra tus gastos para ver patrones y recomendaciones mas precisas.',
    icon: 'analytics-outline',
  };

  private anchorDate = new Date();

  private readonly mockCategories: MockCategory[] = [
    {
      name: 'Comida',
      icon: 'restaurant-outline',
      color: '#ff8a00',
      profiles: [
        { merchant: 'Walmart', concept: 'Compra de alimentos', payment: 'Debito' },
        { merchant: 'Vips', concept: 'Consumo en restaurante', payment: 'Credito' },
        { merchant: 'Starbucks', concept: 'Cafe y alimentos', payment: 'Debito' },
        { merchant: 'Uber Eats', concept: 'Pedido de comida', payment: 'Efectivo' },
      ],
    },
    {
      name: 'Transporte',
      icon: 'car-outline',
      color: '#2f80ed',
      profiles: [
        { merchant: 'Pemex', concept: 'Carga de gasolina', payment: 'Debito' },
        { merchant: 'Uber', concept: 'Viaje por aplicacion', payment: 'Credito' },
        { merchant: 'Metro', concept: 'Transporte publico', payment: 'Efectivo' },
        { merchant: 'Estacionamiento Centro', concept: 'Estacionamiento', payment: 'Efectivo' },
      ],
    },
    {
      name: 'Hogar',
      icon: 'home-outline',
      color: '#4bc76e',
      profiles: [
        { merchant: 'CFE', concept: 'Servicio de electricidad', payment: 'Transferencia' },
        { merchant: 'Home Depot', concept: 'Articulos para el hogar', payment: 'Credito' },
        { merchant: 'Telmex', concept: 'Servicio de internet', payment: 'Debito' },
        { merchant: 'Plomeria Garcia', concept: 'Mantenimiento del hogar', payment: 'Efectivo' },
      ],
    },
    {
      name: 'Ocio',
      icon: 'game-controller-outline',
      color: '#8a4be8',
      profiles: [
        { merchant: 'Netflix', concept: 'Suscripcion digital', payment: 'Credito' },
        { merchant: 'Cinepolis', concept: 'Boletos de cine', payment: 'Debito' },
        { merchant: 'Steam', concept: 'Compra digital', payment: 'Debito' },
        { merchant: 'Spotify', concept: 'Suscripcion de musica', payment: 'Credito' },
      ],
    },
  ];

  constructor(
    private supabaseService: SupabaseService,
    @Inject(DOCUMENT) private readonly document: Document,
  ) {
    addIcons({
      alertCircleOutline,
      analyticsOutline,
      airplaneOutline,
      appsOutline,
      bagHandleOutline,
      barChartOutline,
      basketOutline,
      bulbOutline,
      busOutline,
      calendarClearOutline,
      carOutline,
      cardOutline,
      cashOutline,
      cafeOutline,
      closeOutline,
      constructOutline,
      documentTextOutline,
      fastFoodOutline,
      fitnessOutline,
      gameControllerOutline,
      heartOutline,
      homeOutline,
      medkitOutline,
      notificationsOutline,
      personCircleOutline,
      pieChartOutline,
      pricetagOutline,
      receiptOutline,
      restaurantOutline,
      schoolOutline,
      shirtOutline,
      statsChartOutline,
      storefrontOutline,
      trendingDownOutline,
      trendingUpOutline,
      walletOutline,
      phonePortraitOutline,
      cartOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.cargarDatos();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.cargarDatos();
  }

  ngOnDestroy(): void {
    this.activeModal = null;
    this.document.body.classList.remove('gf-modal-open');
  }

  async cargarDatos(): Promise<void> {
    this.isLoading = true;

    try {
      const gastos = await this.supabaseService.getGastos();
      this.usingMockData = gastos.length === 0;
      this.transactions = gastos.length
        ? gastos.map(gasto => this.mapGastoToTransaction(gasto))
        : this.buildMockTransactions();
    } catch (error) {
      console.error('Error cargando resumen:', error);
      this.usingMockData = true;
      this.transactions = this.buildMockTransactions();
    } finally {
      this.anchorDate = this.getLatestDate(this.transactions) ?? new Date();
      this.refreshView();
      this.isLoading = false;
    }
  }

  selectPeriod(period: PeriodKey): void {
    this.selectedPeriod = period;
    this.evolutionMode = 'normal';
    this.refreshView();
  }

  setEvolutionMode(mode: EvolutionMode): void {
    this.evolutionMode = mode;
  }

  selectCategory(categoryId: string): void {
    this.selectedCategoryId = categoryId;
  }

  selectCategoryFromDonut(event: MouseEvent): void {
    if (!this.categories.length || this.currentPeriod.total <= 0) return;

    const donut = event.currentTarget as HTMLElement | null;
    if (!donut) return;

    const rect = donut.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = event.clientX - centerX;
    const dy = event.clientY - centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const radius = rect.width / 2;
    const outerRadius = radius * 0.9;
    const innerRadius = radius * 0.52;

    if (distance < innerRadius || distance > outerRadius) return;

    const angle = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
    const clickedPercent = angle / 360 * 100;
    let cumulative = 0;

    const category = this.categories.find((item, index) => {
      cumulative += item.percentage;
      return clickedPercent <= cumulative || index === this.categories.length - 1;
    });

    if (category) {
      this.selectCategory(category.id);
    }
  }

  openCategoryDetail(category: CategoryView = this.selectedCategory): void {
    this.modalCategory = category;
    this.modalCategoryFilter = null;
    this.modalPoint = null;
    this.showModal('category');
  }

  openPeriodDetail(point: ChartPoint): void {
    this.modalPoint = point;
    this.modalCategoryFilter = null;
    this.modalCategory = null;
    this.showModal('period');
  }

  openCategoryPeriodDetail(category: CategoryView, point: ChartPoint): void {
    this.modalPoint = point;
    this.modalCategoryFilter = category;
    this.modalCategory = null;
    this.showModal('period');
  }

  openAnalysis(): void {
    this.modalCategory = this.growthCategory;
    this.modalCategoryFilter = null;
    this.modalPoint = null;
    this.showModal('analysis');
  }

  closeModal(): void {
    this.activeModal = null;
    this.modalPoint = null;
    this.modalCategoryFilter = null;
    this.modalCategory = null;
    this.document.body.classList.remove('gf-modal-open');
  }

  private showModal(type: Exclude<ModalType, null>): void {
    this.activeModal = type;
    this.document.body.classList.add('gf-modal-open');
  }

  get selectedCategory(): CategoryView {
    return this.categories.find(category => category.id === this.selectedCategoryId)
      ?? this.categories[0]
      ?? EMPTY_CATEGORY;
  }

  get topCategory(): CategoryView {
    return this.categories[0] ?? EMPTY_CATEGORY;
  }

  get growthCategory(): CategoryView {
    return [...this.categories].sort((a, b) => {
      const diffA = a.amount - a.previousAmount;
      const diffB = b.amount - b.previousAmount;
      return diffB - diffA;
    })[0] ?? EMPTY_CATEGORY;
  }

  get periodModeLabel(): string {
    return this.selectedPeriod === '1M' ? 'Semanal' : 'Mensual';
  }

  get trendIcon(): string {
    return this.currentPeriod.changeType === 'increase'
      ? 'trending-up-outline'
      : 'trending-down-outline';
  }

  get displayedEvolution(): ChartPoint[] {
    return this.evolutionMode === 'acumulado'
      ? this.toCumulativePoints(this.currentPeriod.evolution)
      : this.currentPeriod.evolution;
  }

  get averageValue(): number {
    const divisor = Math.max(this.currentPeriod.evolution.length, 1);
    return this.currentPeriod.total / divisor;
  }

  get donutGradient(): string {
    if (!this.categories.length || this.currentPeriod.total <= 0) {
      return 'conic-gradient(#e2e8f0 0% 100%)';
    }

    let offset = 0;
    const parts = this.categories.map((category, index) => {
      const start = offset;
      const end = index === this.categories.length - 1
        ? 100
        : Math.min(100, offset + category.percentage);
      offset = end;
      return `${category.color} ${start}% ${end}%`;
    });

    return `conic-gradient(${parts.join(', ')})`;
  }

  get donutSegments(): DonutSegment[] {
    if (!this.categories.length || this.currentPeriod.total <= 0) {
      return [];
    }

    const center = 140;
    const outerRadius = 124;
    const innerRadius = 72;
    let startAngle = 0;

    return this.categories.map((category, index) => {
      const share = category.amount / this.currentPeriod.total;
      const endAngle = index === this.categories.length - 1
        ? 360
        : startAngle + share * 360;
      const midAngle = startAngle + (endAngle - startAngle) / 2;
      const lift = 10;
      const segment: DonutSegment = {
        id: category.id,
        name: category.name,
        color: category.color,
        path: this.describeDonutSegment(
          center,
          center,
          outerRadius,
          innerRadius,
          startAngle,
          Math.min(endAngle, 359.99)
        ),
        liftTransform: `translate(${this.roundOne(Math.sin(this.toRadians(midAngle)) * lift)}px, ${this.roundOne(-Math.cos(this.toRadians(midAngle)) * lift)}px)`,
      };

      startAngle = endAngle;
      return segment;
    });
  }

  get heroPath(): string {
    const dots = this.buildChartDots(this.currentPeriod.evolution, 330, 126, 18);
    if (!dots.length) return '';

    return dots
      .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
      .join(' ');
  }

  get heroDots(): ChartDot[] {
    return this.buildChartDots(this.currentPeriod.evolution, 330, 126, 18);
  }

  get categoryEvolution(): ChartPoint[] {
    return this.getCategoryEvolution(this.selectedCategory);
  }

  get modalTitle(): string {
    if (this.activeModal === 'category') {
      return `Detalle de ${this.modalCategory?.name ?? this.selectedCategory.name}`;
    }

    if (this.activeModal === 'analysis') {
      return `Analisis de ${this.modalCategory?.name ?? this.growthCategory.name}`;
    }

    if (this.activeModal === 'period' && this.modalPoint) {
      const category = this.modalCategoryFilter;
      const periodLabel = this.selectedPeriod === '1M'
        ? `${this.modalPoint.label} de ${this.currentMonthName()}`
        : this.modalPoint.label;
      return category ? `${category.name} - ${periodLabel}` : `Gastos de ${periodLabel}`;
    }

    return 'Detalle';
  }

  get modalTransactions(): ExpenseTransaction[] {
    if (this.activeModal === 'category') {
      const categoryId = this.modalCategory?.id ?? this.selectedCategory.id;
      return this.currentPeriod.transactions
        .filter(transaction => transaction.categoryId === categoryId)
        .sort((a, b) => b.date.getTime() - a.date.getTime());
    }

    if (this.activeModal === 'analysis') {
      const categoryId = this.modalCategory?.id ?? this.growthCategory.id;
      return this.currentPeriod.transactions
        .filter(transaction => transaction.categoryId === categoryId)
        .sort((a, b) => b.date.getTime() - a.date.getTime());
    }

    if (this.activeModal === 'period') {
      return this.getTransactionsForPoint(this.modalPoint, this.modalCategoryFilter?.id);
    }

    return [];
  }

  get modalCategoryData(): CategoryView {
    return this.modalCategory ?? this.modalCategoryFilter ?? this.selectedCategory;
  }

  categoryShare(category: CategoryView): number {
    return this.currentPeriod.total > 0
      ? this.roundOne((category.amount / this.currentPeriod.total) * 100)
      : 0;
  }

  chartHeight(value: number, points: ChartPoint[]): number {
    const max = Math.max(...points.map(point => point.value), 1);
    return Math.max(8, (value / max) * 100);
  }

  trackByCategory(_index: number, category: CategoryView): string {
    return category.id;
  }

  trackByPoint(_index: number, point: ChartPoint): string {
    return point.key;
  }

  trackByTransaction(_index: number, transaction: ExpenseTransaction): string {
    return transaction.id;
  }

  formatMonto(value: number): string {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(value);
  }

  formatCompactMonto(value: number): string {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(value);
  }

  formatDate(value: Date): string {
    return value.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  sumTransactions(transactions: ExpenseTransaction[]): number {
    return transactions.reduce((total, transaction) => total + transaction.amount, 0);
  }

  averageTransactions(transactions: ExpenseTransaction[]): number {
    return transactions.length
      ? this.sumTransactions(transactions) / transactions.length
      : 0;
  }

  highestTransaction(transactions: ExpenseTransaction[]): ExpenseTransaction | null {
    return [...transactions].sort((a, b) => b.amount - a.amount)[0] ?? null;
  }

  topCategoryName(transactions: ExpenseTransaction[]): string {
    const grouped = this.groupSum(transactions, transaction => transaction.categoryName);
    return this.maxEntry(grouped)[0];
  }

  topMerchantName(transactions: ExpenseTransaction[]): string {
    const grouped = this.groupSum(transactions, transaction => transaction.merchant);
    return this.maxEntry(grouped)[0];
  }

  topPaymentName(transactions: ExpenseTransaction[]): string {
    const grouped = this.groupCount(transactions, transaction => transaction.payment);
    return this.maxEntry(grouped)[0];
  }

  private refreshView(): void {
    this.currentPeriod = this.createPeriodSummary(this.selectedPeriod);
    this.categories = this.createCategories();

    if (!this.categories.some(category => category.id === this.selectedCategoryId)) {
      this.selectedCategoryId = this.categories[0]?.id ?? EMPTY_CATEGORY.id;
    }

    this.recomendacion = this.buildRecommendation();
  }

  private createEmptyPeriod(): PeriodSummary {
    return {
      key: this.selectedPeriod,
      title: 'TOTAL ACUMULADO',
      context: 'Periodo sin datos',
      evolutionLabel: 'Evolucion',
      averageLabel: 'Promedio',
      total: 0,
      previousTotal: 0,
      change: 0,
      changeType: 'increase',
      comparisonText: 'Sin comparacion anterior',
      transactions: [],
      previousTransactions: [],
      evolution: [],
    };
  }

  private createPeriodSummary(periodKey: PeriodKey): PeriodSummary {
    const option = this.periodOptions.find(item => item.key === periodKey) ?? this.periodOptions[2];
    const months = this.buildMonthStarts(option.months);
    const start = months[0] ?? this.startOfMonth(this.anchorDate);
    const end = this.addMonths(this.startOfMonth(this.anchorDate), 1);
    const previousStart = this.addMonths(start, -option.months);
    const periodTransactions = this.transactionsInRange(start, end);
    const previousTransactions = this.transactionsInRange(previousStart, start);
    const total = this.sumTransactions(periodTransactions);
    const previousTotal = this.sumTransactions(previousTransactions);
    const change = previousTotal > 0
      ? ((total - previousTotal) / previousTotal) * 100
      : 0;
    const changeType = total >= previousTotal ? 'increase' : 'decrease';

    return {
      key: periodKey,
      title: `TOTAL ACUMULADO (${option.label})`,
      context: this.buildPeriodContext(option, months),
      evolutionLabel: option.months === 1
        ? `Semanas de ${this.fullMonthLabel(this.anchorDate)}`
        : `Ultimos ${option.months} meses`,
      averageLabel: option.months === 1 ? 'Promedio semanal' : 'Promedio mensual',
      total,
      previousTotal,
      change: this.roundOne(Math.abs(change)),
      changeType,
      comparisonText: this.buildComparisonText(option, total, previousTotal, changeType),
      transactions: periodTransactions,
      previousTransactions,
      evolution: option.months === 1
        ? this.buildWeeklyEvolution(periodTransactions)
        : this.buildMonthlyEvolution(months, periodTransactions),
    };
  }

  private createCategories(): CategoryView[] {
    const categories = new Map<string, CategoryView>();

    for (const transaction of this.currentPeriod.transactions) {
      const category = this.ensureCategory(categories, transaction);
      category.amount += transaction.amount;
      category.movementCount += 1;
    }

    for (const transaction of this.currentPeriod.previousTransactions) {
      const category = this.ensureCategory(categories, transaction);
      category.previousAmount += transaction.amount;
    }

    return [...categories.values()]
      .filter(category => category.amount > 0)
      .map(category => ({
        ...category,
        percentage: this.currentPeriod.total > 0
          ? this.roundOne((category.amount / this.currentPeriod.total) * 100)
          : 0,
        growth: category.previousAmount > 0
          ? this.roundOne(((category.amount - category.previousAmount) / category.previousAmount) * 100)
          : category.amount > 0 ? 100 : 0,
        topMerchant: this.getTopMerchantForCategory(category.id),
      }))
      .sort((a, b) => b.amount - a.amount);
  }

  private ensureCategory(
    categories: Map<string, CategoryView>,
    transaction: ExpenseTransaction
  ): CategoryView {
    const existing = categories.get(transaction.categoryId);
    if (existing) return existing;

    const created: CategoryView = {
      id: transaction.categoryId,
      name: transaction.categoryName,
      icon: transaction.categoryIcon,
      color: transaction.categoryColor,
      amount: 0,
      previousAmount: 0,
      percentage: 0,
      growth: 0,
      movementCount: 0,
      topMerchant: 'Sin datos',
    };

    categories.set(created.id, created);
    return created;
  }

  private buildRecommendation(): Recommendation {
    const category = this.growthCategory.id !== EMPTY_CATEGORY.id
      ? this.growthCategory
      : this.topCategory;

    if (this.currentPeriod.total <= 0) {
      return {
        title: 'Aun no hay gastos',
        text: 'Cuando registres movimientos, aqui veras tendencias y categorias principales.',
        icon: 'analytics-outline',
      };
    }

    if (this.currentPeriod.changeType === 'decrease') {
      return {
        title: 'Buen avance',
        text: `Gastaste ${this.currentPeriod.change}% menos que en el periodo anterior. ${category.name} concentra ${category.percentage}% del total.`,
        icon: 'trending-down-outline',
      };
    }

    return {
      title: 'Ojo con los gastos',
      text: `El gasto subio ${this.currentPeriod.change}%. Revisa ${category.name}, que suma ${this.formatMonto(category.amount)} en este periodo.`,
      icon: 'alert-circle-outline',
    };
  }

  private getCategoryEvolution(category: CategoryView): ChartPoint[] {
    if (this.selectedPeriod === '1M') {
      return this.currentPeriod.evolution.map(point => ({
        ...point,
        value: this.currentPeriod.transactions
          .filter(transaction =>
            transaction.week === point.key &&
            transaction.categoryId === category.id
          )
          .reduce((total, transaction) => total + transaction.amount, 0),
      }));
    }

    const months = this.buildMonthStarts(this.periodOptions.find(option =>
      option.key === this.selectedPeriod
    )?.months ?? 3);

    return months.map(month => {
      const key = this.monthKey(month);
      return {
        key,
        label: this.shortMonthLabel(month),
        value: this.currentPeriod.transactions
          .filter(transaction =>
            transaction.monthKey === key &&
            transaction.categoryId === category.id
          )
          .reduce((total, transaction) => total + transaction.amount, 0),
      };
    });
  }

  private getTransactionsForPoint(
    point: ChartPoint | null,
    categoryId?: string
  ): ExpenseTransaction[] {
    if (!point) return [];

    const transactions = this.currentPeriod.transactions.filter(transaction => {
      const periodMatches = this.selectedPeriod === '1M'
        ? transaction.week === point.key
        : transaction.monthKey === point.key;
      const categoryMatches = categoryId ? transaction.categoryId === categoryId : true;
      return periodMatches && categoryMatches;
    });

    return transactions.sort((a, b) => b.date.getTime() - a.date.getTime());
  }

  private buildWeeklyEvolution(transactions: ExpenseTransaction[]): ChartPoint[] {
    return ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4'].map(week => ({
      key: week,
      label: week,
      value: transactions
        .filter(transaction => transaction.week === week)
        .reduce((total, transaction) => total + transaction.amount, 0),
    }));
  }

  private buildMonthlyEvolution(
    months: Date[],
    transactions: ExpenseTransaction[]
  ): ChartPoint[] {
    return months.map(month => {
      const key = this.monthKey(month);
      return {
        key,
        label: this.shortMonthLabel(month),
        value: transactions
          .filter(transaction => transaction.monthKey === key)
          .reduce((total, transaction) => total + transaction.amount, 0),
      };
    });
  }

  private buildComparisonText(
    option: PeriodOption,
    total: number,
    previousTotal: number,
    changeType: 'increase' | 'decrease'
  ): string {
    if (previousTotal <= 0) {
      return total > 0 ? 'Sin comparacion anterior' : 'Sin gastos registrados';
    }

    const change = this.roundOne(Math.abs(((total - previousTotal) / previousTotal) * 100));
    const direction = changeType === 'increase' ? 'mas' : 'menos';
    const periodText = option.months === 1
      ? 'el mes pasado'
      : `los ${option.months} meses anteriores`;

    return `${change}% ${direction} que ${periodText}`;
  }

  private buildPeriodContext(option: PeriodOption, months: Date[]): string {
    if (option.months === 1) {
      return `Periodo: ${this.fullMonthLabel(this.anchorDate)}`;
    }

    const first = months[0] ?? this.anchorDate;
    const last = months[months.length - 1] ?? this.anchorDate;
    return `Periodo: ultimos ${option.months} meses (${this.shortMonthLabel(first)} - ${this.shortMonthLabel(last)})`;
  }

  private buildChartDots(
    points: ChartPoint[],
    width: number,
    height: number,
    padding: number
  ): ChartDot[] {
    if (!points.length) return [];

    const max = Math.max(...points.map(point => point.value), 1);
    const min = Math.min(...points.map(point => point.value), 0);
    const range = Math.max(max - min, 1);
    const plotWidth = width - padding * 2;
    const plotHeight = height - padding * 2;

    return points.map((point, index) => ({
      ...point,
      x: padding + (points.length === 1 ? plotWidth / 2 : (index * plotWidth) / (points.length - 1)),
      y: padding + ((max - point.value) / range) * plotHeight,
    }));
  }

  private toCumulativePoints(points: ChartPoint[]): ChartPoint[] {
    let total = 0;
    return points.map(point => {
      total += point.value;
      return {
        ...point,
        value: total,
      };
    });
  }

  private describeDonutSegment(
    cx: number,
    cy: number,
    outerRadius: number,
    innerRadius: number,
    startAngle: number,
    endAngle: number
  ): string {
    const outerStart = this.pointOnCircle(cx, cy, outerRadius, startAngle);
    const outerEnd = this.pointOnCircle(cx, cy, outerRadius, endAngle);
    const innerEnd = this.pointOnCircle(cx, cy, innerRadius, endAngle);
    const innerStart = this.pointOnCircle(cx, cy, innerRadius, startAngle);
    const largeArc = endAngle - startAngle > 180 ? 1 : 0;

    return [
      `M ${outerStart.x} ${outerStart.y}`,
      `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
      `L ${innerEnd.x} ${innerEnd.y}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
      'Z',
    ].join(' ');
  }

  private pointOnCircle(
    cx: number,
    cy: number,
    radius: number,
    angle: number
  ): { x: number; y: number } {
    const radians = this.toRadians(angle);
    return {
      x: this.roundOne(cx + Math.sin(radians) * radius),
      y: this.roundOne(cy - Math.cos(radians) * radius),
    };
  }

  private toRadians(angle: number): number {
    return angle * Math.PI / 180;
  }

  private mapGastoToTransaction(gasto: Gasto): ExpenseTransaction {
    const date = this.parseDate(gasto.fecha_gasto) ?? this.parseDate(gasto.creado_en) ?? new Date();
    const categoryName = gasto.categoria?.nombre ?? 'Sin categoria';
    const categoryId = `cat-${gasto.categoria?.id ?? gasto.categoria_id ?? categoryName}`;
    const categoryIcon = this.getCategoryIcon(categoryName, gasto.categoria?.icono);
    const categoryColor = gasto.categoria?.color ?? this.colorForCategory(categoryName);

    return {
      id: String(gasto.id),
      amount: gasto.monto ?? 0,
      concept: gasto.concepto || gasto.descripcion || 'Gasto registrado',
      merchant: gasto.comercio || 'Sin comercio',
      payment: gasto.metodo_pago || 'Sin metodo',
      date,
      dateValue: this.toLocalDateValue(date),
      monthKey: this.monthKey(date),
      monthLabel: this.shortMonthLabel(date),
      week: this.weekLabel(date),
      categoryId,
      categoryName,
      categoryIcon,
      categoryColor,
    };
  }

  private buildMockTransactions(): ExpenseTransaction[] {
    const months: MockMonth[] = [
      {
        date: new Date(2025, 11, 1),
        totals: { Comida: 1100, Transporte: 440, Hogar: 396, Ocio: 264 },
      },
      {
        date: new Date(2026, 0, 1),
        totals: { Comida: 1155, Transporte: 462, Hogar: 416, Ocio: 277 },
      },
      {
        date: new Date(2026, 1, 1),
        totals: { Comida: 1250, Transporte: 500, Hogar: 425, Ocio: 322 },
      },
      {
        date: new Date(2026, 2, 1),
        totals: { Comida: 1150, Transporte: 470, Hogar: 400, Ocio: 330 },
      },
      {
        date: new Date(2026, 3, 1),
        totals: { Comida: 1360, Transporte: 540, Hogar: 455, Ocio: 325 },
      },
      {
        date: new Date(2026, 4, 1),
        totals: { Comida: 1572, Transporte: 560, Hogar: 480, Ocio: 208 },
      },
    ];
    const result: ExpenseTransaction[] = [];

    months.forEach((month, monthIndex) => {
      this.mockCategories.forEach((category, categoryIndex) => {
        const total = month.totals[category.name];
        const parts = this.splitExact(total, month.date.getMonth() === 4
          ? [0.23, 0.27, 0.24, 0.26]
          : [0.43, 0.34, 0.23]);
        const days = parts.length === 4 ? [3, 10, 17, 25] : [5, 14, 24];

        parts.forEach((amount, index) => {
          const date = new Date(month.date.getFullYear(), month.date.getMonth(), days[index] ?? 1);
          const profile = category.profiles[(index + monthIndex + categoryIndex) % category.profiles.length];
          result.push({
            id: `mock-${this.monthKey(date)}-${category.name}-${index}`,
            amount,
            concept: profile.concept,
            merchant: profile.merchant,
            payment: profile.payment,
            date,
            dateValue: this.toLocalDateValue(date),
            monthKey: this.monthKey(date),
            monthLabel: this.shortMonthLabel(date),
            week: this.weekLabel(date),
            categoryId: `mock-${category.name}`,
            categoryName: category.name,
            categoryIcon: category.icon,
            categoryColor: category.color,
          });
        });
      });
    });

    return result;
  }

  private buildMonthStarts(count: number): Date[] {
    const anchor = this.startOfMonth(this.anchorDate);
    return Array.from({ length: count }, (_item, index) =>
      this.addMonths(anchor, index - count + 1)
    );
  }

  private transactionsInRange(start: Date, end: Date): ExpenseTransaction[] {
    return this.transactions.filter(transaction =>
      transaction.date >= start && transaction.date < end
    );
  }

  private getTopMerchantForCategory(categoryId: string): string {
    const grouped = this.groupSum(
      this.currentPeriod.transactions.filter(transaction => transaction.categoryId === categoryId),
      transaction => transaction.merchant
    );
    return this.maxEntry(grouped)[0];
  }

  private groupSum(
    transactions: ExpenseTransaction[],
    keySelector: (transaction: ExpenseTransaction) => string
  ): Record<string, number> {
    return transactions.reduce<Record<string, number>>((groups, transaction) => {
      const key = keySelector(transaction);
      groups[key] = (groups[key] ?? 0) + transaction.amount;
      return groups;
    }, {});
  }

  private groupCount(
    transactions: ExpenseTransaction[],
    keySelector: (transaction: ExpenseTransaction) => string
  ): Record<string, number> {
    return transactions.reduce<Record<string, number>>((groups, transaction) => {
      const key = keySelector(transaction);
      groups[key] = (groups[key] ?? 0) + 1;
      return groups;
    }, {});
  }

  private maxEntry(groups: Record<string, number>): [string, number] {
    return Object.entries(groups).sort((a, b) => b[1] - a[1])[0] ?? ['Sin datos', 0];
  }

  private splitExact(total: number, ratios: number[]): number[] {
    const amounts: number[] = [];
    let used = 0;

    ratios.forEach((ratio, index) => {
      if (index === ratios.length - 1) {
        amounts.push(total - used);
      } else {
        const amount = Math.round(total * ratio);
        amounts.push(amount);
        used += amount;
      }
    });

    return amounts;
  }

  private getLatestDate(transactions: ExpenseTransaction[]): Date | null {
    return transactions
      .map(transaction => transaction.date)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
  }

  private parseDate(value: string | null | undefined): Date | null {
    if (!value) return null;

    if (!value.includes('T')) {
      const [year, month, day] = value.split('-').map(Number);
      return Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)
        ? new Date(year, month - 1, day)
        : null;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  private toLocalDateValue(date: Date): string {
    const pad = (value: number): string => value.toString().padStart(2, '0');
    return [
      date.getFullYear(),
      pad(date.getMonth() + 1),
      pad(date.getDate()),
    ].join('-');
  }

  private startOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  private addMonths(date: Date, months: number): Date {
    return new Date(date.getFullYear(), date.getMonth() + months, 1);
  }

  private monthKey(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  private weekLabel(date: Date): string {
    const day = date.getDate();
    if (day <= 7) return 'Sem 1';
    if (day <= 14) return 'Sem 2';
    if (day <= 21) return 'Sem 3';
    return 'Sem 4';
  }

  private shortMonthLabel(date: Date): string {
    const label = date.toLocaleDateString('es-MX', { month: 'short' }).replace('.', '');
    return this.capitalize(label);
  }

  private fullMonthLabel(date: Date): string {
    const label = date.toLocaleDateString('es-MX', {
      month: 'long',
      year: 'numeric',
    });
    return this.capitalize(label);
  }

  private currentMonthName(): string {
    return this.fullMonthLabel(this.anchorDate);
  }

  private capitalize(value: string): string {
    return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
  }

  private roundOne(value: number): number {
    return Math.round(value * 10) / 10;
  }

  private iconForCategory(name: string): string {
    const normalized = name.toLowerCase();
    if (
      normalized.includes('comida') ||
      normalized.includes('restaurant') ||
      normalized.includes('restaurante') ||
      normalized.includes('cafe')
    ) return 'restaurant-outline';
    if (
      normalized.includes('compra') ||
      normalized.includes('compras') ||
      normalized.includes('super') ||
      normalized.includes('tienda')
    ) return 'cart-outline';
    if (normalized.includes('transporte') || normalized.includes('auto')) return 'car-outline';
    if (normalized.includes('servicio')) return 'bulb-outline';
    if (normalized.includes('hogar') || normalized.includes('casa')) return 'home-outline';
    if (normalized.includes('ocio') || normalized.includes('entreten')) return 'game-controller-outline';
    return 'receipt-outline';
  }

  private getCategoryIcon(name: string, icon?: string | null): string {
    return this.normalizeIcon(icon) ?? this.iconForCategory(name);
  }

  private normalizeIcon(icon?: string | null): string | null {
    const value = icon?.trim();
    if (!value) return null;

    const key = value
      .toLowerCase()
      .replace(/_/g, '-')
      .replace(/\s+/g, '-');

    const aliases: Record<string, string> = {
      airplane: 'airplane-outline',
      app: 'apps-outline',
      apps: 'apps-outline',
      bag: 'bag-handle-outline',
      basket: 'basket-outline',
      bus: 'bus-outline',
      cafe: 'cafe-outline',
      car: 'car-outline',
      card: 'card-outline',
      cart: 'cart-outline',
      cash: 'cash-outline',
      comida: 'restaurant-outline',
      compra: 'cart-outline',
      compras: 'cart-outline',
      construct: 'construct-outline',
      food: 'restaurant-outline',
      fastfood: 'fast-food-outline',
      'fast-food': 'fast-food-outline',
      game: 'game-controller-outline',
      hogar: 'home-outline',
      home: 'home-outline',
      medkit: 'medkit-outline',
      ocio: 'game-controller-outline',
      phone: 'phone-portrait-outline',
      receipt: 'receipt-outline',
      restaurant: 'restaurant-outline',
      restaurante: 'restaurant-outline',
      school: 'school-outline',
      shirt: 'shirt-outline',
      shopping: 'cart-outline',
      store: 'storefront-outline',
      storefront: 'storefront-outline',
      tag: 'pricetag-outline',
      transport: 'car-outline',
      transporte: 'car-outline',
      wallet: 'wallet-outline',
    };

    return aliases[key] ?? key;
  }

  private colorForCategory(name: string): string {
    const normalized = name.toLowerCase();
    if (normalized.includes('comida') || normalized.includes('restaurant')) return '#ff8a00';
    if (normalized.includes('transporte') || normalized.includes('auto')) return '#2f80ed';
    if (normalized.includes('servicio')) return '#3880ff';
    if (normalized.includes('hogar') || normalized.includes('casa')) return '#4bc76e';
    if (normalized.includes('ocio') || normalized.includes('entreten')) return '#8a4be8';
    return '#6a64f1';
  }
}
