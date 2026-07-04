import { addIcons } from 'ionicons';
import {
  airplaneOutline,
  bagHandleOutline,
  basketOutline,
  busOutline,
  cafeOutline,
  carOutline,
  cardOutline,
  cartOutline,
  cashOutline,
  constructOutline,
  ellipsisHorizontalCircleOutline,
  ellipsisHorizontalOutline,
  fastFoodOutline,
  fishOutline,
  fitnessOutline,
  gameControllerOutline,
  heartOutline,
  homeOutline,
  medkitOutline,
  phonePortraitOutline,
  pricetagOutline,
  receiptOutline,
  restaurantOutline,
  schoolOutline,
  shirtOutline,
  storefrontOutline,
  walletOutline,
} from 'ionicons/icons';

type CategoriaIcon = {
  nombre?: string | null;
  icono?: string | null;
};

const CATEGORY_ICON_ALIASES: Record<string, string> = {
  restaurant: 'restaurant-outline',
  food: 'restaurant-outline',
  comida: 'restaurant-outline',
  fastfood: 'fast-food-outline',
  'fast food': 'fast-food-outline',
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
  servicio: 'construct-outline',
  mascotas: 'fish-outline',
  mascota: 'fish-outline',
  mascostas: 'fish-outline',
  pet: 'fish-outline',
  pets: 'fish-outline',
  otros: 'ellipsis-horizontal-circle-outline',
  otro: 'ellipsis-horizontal-circle-outline',
};

export function registerCategoryIcons(): void {
  addIcons({
    airplaneOutline,
    bagHandleOutline,
    basketOutline,
    busOutline,
    cafeOutline,
    carOutline,
    cardOutline,
    cartOutline,
    cashOutline,
    constructOutline,
    ellipsisHorizontalCircleOutline,
    ellipsisHorizontalOutline,
    fastFoodOutline,
    fishOutline,
    fitnessOutline,
    gameControllerOutline,
    heartOutline,
    homeOutline,
    medkitOutline,
    phonePortraitOutline,
    pricetagOutline,
    receiptOutline,
    restaurantOutline,
    schoolOutline,
    shirtOutline,
    storefrontOutline,
    walletOutline,
  });
}

export function getCategoryIcon(
  categoria?: CategoriaIcon | null,
  fallback = 'receipt-outline'
): string {
  const iconoInferido = inferCategoryIcon(categoria?.nombre ?? '', '');
  if (iconoInferido) return iconoInferido;

  const icono = normalizeCategoryIcon(categoria?.icono);
  if (icono) return icono;

  return fallback;
}

export function inferCategoryIcon(nombre: string, fallback = 'receipt-outline'): string {
  const texto = normalizeCategoryText(nombre);

  if (texto.includes('mascota') || texto.includes('mascosta') || texto.includes('pet')) return 'fish-outline';
  if (texto.includes('comida') || texto.includes('restaurante') || texto.includes('cafe')) return 'restaurant-outline';
  if (texto.includes('compra') || texto.includes('super') || texto.includes('tienda')) return 'cart-outline';
  if (texto.includes('transporte') || texto.includes('gasolina')) return 'car-outline';
  if (texto.includes('educacion') || texto.includes('escuela')) return 'school-outline';
  if (texto.includes('entretenimiento') || texto.includes('ocio')) return 'game-controller-outline';
  if (texto.includes('salud') || texto.includes('farmacia')) return 'medkit-outline';
  if (texto.includes('servicio')) return 'construct-outline';
  if (texto.includes('otros') || texto.includes('otro')) return 'ellipsis-horizontal-circle-outline';

  return fallback;
}

export function normalizeCategoryIcon(icono?: string | null): string | null {
  const value = icono?.trim();
  if (!value) return null;

  return CATEGORY_ICON_ALIASES[normalizeCategoryText(value)] ?? value;
}

export function normalizeCategoryText(value?: string | null): string {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, ' ')
    .trim();
}
