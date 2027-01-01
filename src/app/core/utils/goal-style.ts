import { Goal } from '../models';

export interface GoalStyle {
  icon: string;
  color: string;
}

export const DEFAULT_GOAL_ICON = 'flag-outline';

/** De lo más específico a lo más general: gana la primera coincidencia. */
const STYLES: readonly (readonly [words: RegExp, icon: string, color: string])[] = [
  [/ingles|idioma|frances|portugues|aleman|italiano/, 'language-outline', '#9a45f0'],
  [/trading|invers|invertir|bolsa|cripto|acciones/, 'stats-chart-outline', '#0891b2'],
  [/emergencia|deuda|seguro/, 'shield-checkmark-outline', '#2f6bff'],
  [/casa|vivienda|apartamento|hogar/, 'home-outline', '#a8602a'],
  [/carro|moto|vehiculo/, 'car-outline', '#5b5bf0'],
  [/viaj|vacacion/, 'airplane-outline', '#0891b2'],
  [/dinero|patrimonio|ahorr|ingreso|fondo|sueldo|financ/, 'cash-outline', '#0a9a54'],
  [/fisic|ejercicio|gimnasio|entren|deporte|correr|peso|muscul/, 'barbell-outline', '#ea580c'],
  [/salud|medic|dormir|sueno/, 'heart-outline', '#e5303f'],
  [/leer|libro|lectura/, 'book-outline', '#b37700'],
  [/estudi|curso|carrera|aprender|universidad|certifica|titulo/, 'school-outline', '#5b5bf0'],
  [/trabajo|empleo|negocio|empresa|cliente|freelance/, 'briefcase-outline', '#2f6bff'],
  [/pareja|novi[oa]|espos[oa]/, 'heart-outline', '#dd2a86'],
  [/famili|amig/, 'people-outline', '#dd2a86'],
];
const FALLBACK: GoalStyle = { icon: DEFAULT_GOAL_ICON, color: '#dd2a86' };

/** Icono y color propuestos según el nombre de la meta. */
export function suggestGoalStyle(name: string): GoalStyle {
  const text = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Las palabras deben empezar por la clave, para que «repeso» no cuente como «peso».
  const match = STYLES.find(([words]) => new RegExp(`\\b(?:${words.source})`).test(text));
  return match ? { icon: match[1], color: match[2] } : FALLBACK;
}

/** Aspecto elegido por el usuario o, si no eligió ninguno, el propuesto. */
export function getGoalStyle({ name, icon, color }: Pick<Goal, 'name' | 'icon' | 'color'>): GoalStyle {
  if (color) {
    return { icon, color };
  }
  const suggestion = suggestGoalStyle(name);
  return { icon: icon === DEFAULT_GOAL_ICON ? suggestion.icon : icon, color: suggestion.color };
}
