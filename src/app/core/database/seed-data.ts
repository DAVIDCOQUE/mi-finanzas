import {
  Category, CategoryKind, Entity, EntityData, Goal, GoalIndicator, Settings, SETTINGS_ID,
} from '../models';
import { createId } from '../utils/id';

type CategorySeed = readonly [name: string, icon: string, color: string];

/** Llegaron después de la primera versión: también se añaden a las bases ya creadas. */
const ADDED_CATEGORIES: readonly CategorySeed[] = [
  ['Pareja', 'heart-outline', '#dd2a86'],
  ['Familia', 'people-outline', '#2f6bff'],
  ['Inversión', 'stats-chart-outline', '#0891b2'],
  ['Ropa', 'shirt-outline', '#9a45f0'],
  ['Regalos', 'gift-outline', '#e5303f'],
  ['Viajes', 'airplane-outline', '#5b5bf0'],
];

const EXPENSE_CATEGORIES: readonly CategorySeed[] = [
  ['Alimentación', 'cart-outline', '#0a9a54'],
  ['Vivienda', 'home-outline', '#2f6bff'],
  ['Servicios', 'receipt-outline', '#b37700'],
  ['Internet', 'wifi-outline', '#0891b2'],
  ['Transporte', 'bus-outline', '#5b5bf0'],
  ['Gimnasio', 'barbell-outline', '#d9480f'],
  ['Educación', 'school-outline', '#1f6fe0'],
  ['Inglés', 'language-outline', '#8247f5'],
  ['Comidas fuera', 'restaurant-outline', '#e5303f'],
  ['Cafés y bebidas', 'cafe-outline', '#a8602a'],
  ['Domicilios', 'bicycle-outline', '#ea580c'],
  ['Compras personales', 'bag-handle-outline', '#dd2a86'],
  ['Entretenimiento', 'game-controller-outline', '#9a45f0'],
  ['Salud', 'medkit-outline', '#ee3b5b'],
  ...ADDED_CATEGORIES,
  ['Otros', 'ellipsis-horizontal-outline', '#64748b'],
];

const INCOME_CATEGORIES: readonly CategorySeed[] = [
  ['Salario', 'briefcase-outline', '#12904c'],
  ['Freelance', 'laptop-outline', '#0d9488'],
  ['Inversiones', 'trending-up-outline', '#16a34a'],
  ['Otros ingresos', 'cash-outline', '#64748b'],
];

function withEntityFields<T extends object>(data: T, now: string): T & Entity {
  return { ...data, id: createId(), createdAt: now, updatedAt: now };
}

function buildCategories(kind: CategoryKind, seeds: readonly CategorySeed[], now: string): Category[] {
  return seeds.map(([name, icon, color]) =>
    withEntityFields<EntityData<Category>>({ name, kind, icon, color, isActive: true }, now),
  );
}

export function buildDefaultCategories(now: string): Category[] {
  return [
    ...buildCategories('expense', EXPENSE_CATEGORIES, now),
    ...buildCategories('income', INCOME_CATEGORIES, now),
  ];
}

/** Categorías añadidas después, salvo las que ya existan con ese nombre. */
export function buildAddedCategories(existing: readonly Category[], now: string): Category[] {
  const names = new Set(
    existing.filter(({ kind }) => kind === 'expense').map(({ name }) => name.toLocaleLowerCase('es')),
  );
  return buildCategories('expense', ADDED_CATEGORIES, now).filter(
    ({ name }) => !names.has(name.toLocaleLowerCase('es')),
  );
}

export function buildDefaultGoals(now: string): Goal[] {
  const indicator = (data: Omit<GoalIndicator, 'id' | 'current'>): GoalIndicator => ({
    ...data,
    id: createId(),
    current: 0,
  });
  const goals: Omit<EntityData<Goal>, 'deadline' | 'status' | 'sortOrder'>[] = [
    {
      name: 'Fondo de emergencia',
      description: 'Ahorrar para cubrir gastos imprevistos.',
      icon: 'shield-checkmark-outline',
      indicators: [indicator({ label: 'Ahorrado', kind: 'money', target: 100_000_000 })],
    },
    {
      name: 'Aprender algo nuevo',
      description: 'Completar un curso.',
      icon: 'school-outline',
      indicators: [indicator({ label: 'Avance del curso', kind: 'percentage', target: 100 })],
    },
    {
      name: 'Hacer ejercicio',
      description: 'Mantener el hábito durante 12 semanas.',
      icon: 'barbell-outline',
      indicators: [indicator({ label: 'Semanas completadas', kind: 'count', target: 12 })],
    },
  ];
  return goals.map((goal, sortOrder) =>
    withEntityFields<EntityData<Goal>>(
      { ...goal, deadline: '2027-12-31', status: 'active', sortOrder },
      now,
    ),
  );
}

export function buildDefaultSettings(now: string): Settings {
  return {
    id: SETTINGS_ID,
    createdAt: now,
    updatedAt: now,
    theme: 'light',
    mainCurrency: 'COP',
    lastAccountId: null,
    lastBackupAt: null,
  };
}
