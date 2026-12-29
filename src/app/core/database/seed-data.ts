import {
  Category, CategoryKind, Entity, EntityData, Goal, GoalIndicator, Settings, SETTINGS_ID,
} from '../models';
import { createId } from '../utils/id';

type CategorySeed = readonly [name: string, icon: string, color: string];

const EXPENSE_CATEGORIES: readonly CategorySeed[] = [
  ['Alimentación', 'cart-outline', '#2f855a'],
  ['Vivienda', 'home-outline', '#2b6cb0'],
  ['Servicios', 'receipt-outline', '#b7791f'],
  ['Internet', 'wifi-outline', '#0987a0'],
  ['Transporte', 'bus-outline', '#4c51bf'],
  ['Gimnasio', 'barbell-outline', '#c05621'],
  ['Educación', 'school-outline', '#2c5282'],
  ['Inglés', 'language-outline', '#6b46c1'],
  ['Comidas fuera', 'restaurant-outline', '#c53030'],
  ['Cafés y bebidas', 'cafe-outline', '#8b5e34'],
  ['Domicilios', 'bicycle-outline', '#dd6b20'],
  ['Compras personales', 'bag-handle-outline', '#b83280'],
  ['Entretenimiento', 'game-controller-outline', '#805ad5'],
  ['Salud', 'medkit-outline', '#e53e3e'],
  ['Otros', 'ellipsis-horizontal-outline', '#718096'],
];

const INCOME_CATEGORIES: readonly CategorySeed[] = [
  ['Salario', 'briefcase-outline', '#276749'],
  ['Freelance', 'laptop-outline', '#2c7a7b'],
  ['Inversiones', 'trending-up-outline', '#38a169'],
  ['Otros ingresos', 'cash-outline', '#718096'],
];

function withEntityFields<T extends object>(data: T, now: string): T & Entity {
  return { ...data, id: createId(), createdAt: now, updatedAt: now };
}

export function buildDefaultCategories(now: string): Category[] {
  const build = (kind: CategoryKind, seeds: readonly CategorySeed[]) =>
    seeds.map(([name, icon, color]) =>
      withEntityFields<EntityData<Category>>({ name, kind, icon, color, isActive: true }, now),
    );
  return [...build('expense', EXPENSE_CATEGORIES), ...build('income', INCOME_CATEGORIES)];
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
