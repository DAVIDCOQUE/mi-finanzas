import { CATEGORY_ICONS } from '../core/icons';
import { AccentColor } from '../core/models';
import { Choice } from './components/choice-group';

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
  'book-outline': 'Libro',
  'heart-outline': 'Corazón',
  'people-outline': 'Personas',
  'stats-chart-outline': 'Gráfica',
  'shield-checkmark-outline': 'Protección',
  'trophy-outline': 'Trofeo',
  'flag-outline': 'Bandera',
  'ellipsis-horizontal-outline': 'Otros',
};

export const ICON_CHOICES: readonly Choice[] = CATEGORY_ICONS.map((id) => ({
  id,
  icon: id,
  label: ICON_LABELS[id] ?? id,
}));

export const COLOR_CHOICES: readonly Choice[] = [
  ['#0a9a54', 'Verde'],
  ['#0891b2', 'Turquesa'],
  ['#2f6bff', 'Azul'],
  ['#5b5bf0', 'Índigo'],
  ['#9a45f0', 'Violeta'],
  ['#dd2a86', 'Magenta'],
  ['#e5303f', 'Rojo'],
  ['#ea580c', 'Naranja'],
  ['#b37700', 'Ocre'],
  ['#a8602a', 'Marrón'],
  ['#64748b', 'Gris'],
].map(([color, label]) => ({ id: color, color, label }));

/** Colores de la app. Sus tonos exactos para cada tema están en `styles.scss`. */
export const ACCENT_CHOICES: readonly (Choice & { id: AccentColor })[] = [
  { id: 'green', color: '#008046', label: 'Verde' },
  { id: 'turquoise', color: '#00778a', label: 'Turquesa' },
  { id: 'blue', color: '#1d5fe0', label: 'Azul' },
  { id: 'purple', color: '#7c3aed', label: 'Violeta' },
  { id: 'pink', color: '#c81e78', label: 'Rosa' },
  { id: 'red', color: '#cf1f2b', label: 'Rojo' },
  { id: 'orange', color: '#b84a00', label: 'Naranja' },
  // En el tema oscuro el negro pasa a ser blanco, y la muestra enseña los dos.
  { id: 'black', color: 'linear-gradient(135deg, #1a1a1a 50%, #e8e8e8 50%)', label: 'Blanco y negro' },
];
