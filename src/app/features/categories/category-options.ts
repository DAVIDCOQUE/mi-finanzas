import { CATEGORY_ICONS } from '../../core/icons';
import { Choice } from '../../shared/components/choice-group';

const ICON_LABELS: Readonly<Record<string, string>> = {
  'cart-outline': 'Carrito',
  'home-outline': 'Casa',
  'receipt-outline': 'Factura',
  'wifi-outline': 'Wifi',
  'bus-outline': 'Bus',
  'car-outline': 'Carro',
  'barbell-outline': 'Pesas',
  'school-outline': 'Estudio',
  'language-outline': 'Idiomas',
  'restaurant-outline': 'Restaurante',
  'cafe-outline': 'Café',
  'bicycle-outline': 'Bicicleta',
  'bag-handle-outline': 'Bolsa',
  'game-controller-outline': 'Juegos',
  'medkit-outline': 'Salud',
  'briefcase-outline': 'Trabajo',
  'laptop-outline': 'Computador',
  'trending-up-outline': 'Crecimiento',
  'cash-outline': 'Dinero',
  'airplane-outline': 'Viajes',
  'gift-outline': 'Regalo',
  'paw-outline': 'Mascotas',
  'shirt-outline': 'Ropa',
  'phone-portrait-outline': 'Teléfono',
  'ellipsis-horizontal-outline': 'Otros',
};

export const ICON_CHOICES: readonly Choice[] = CATEGORY_ICONS.map((id) => ({
  id,
  icon: id,
  label: ICON_LABELS[id] ?? id,
}));

export const COLOR_CHOICES: readonly Choice[] = [
  ['#2f855a', 'Verde'],
  ['#0987a0', 'Turquesa'],
  ['#2b6cb0', 'Azul'],
  ['#4c51bf', 'Índigo'],
  ['#805ad5', 'Violeta'],
  ['#b83280', 'Magenta'],
  ['#c53030', 'Rojo'],
  ['#dd6b20', 'Naranja'],
  ['#b7791f', 'Ocre'],
  ['#8b5e34', 'Marrón'],
  ['#718096', 'Gris'],
].map(([color, label]) => ({ id: color, color, label }));
