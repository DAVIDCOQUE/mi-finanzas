import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'tabs',
    loadComponent: () => import('./features/tabs/tabs.page').then((m) => m.TabsPage),
    children: [
      {
        path: 'dashboard',
        title: 'Inicio · Mi Finanzas',
        loadComponent: () => import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'transactions',
        title: 'Movimientos · Mi Finanzas',
        loadComponent: () =>
          import('./features/transactions/transactions.page').then((m) => m.TransactionsPage),
      },
      {
        path: 'accounts',
        title: 'Cuentas · Mi Finanzas',
        loadComponent: () => import('./features/accounts/accounts.page').then((m) => m.AccountsPage),
      },
      {
        path: 'goals',
        title: 'Metas · Mi Finanzas',
        loadComponent: () => import('./features/goals/goals.page').then((m) => m.GoalsPage),
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  {
    path: 'transactions/new',
    title: 'Registrar · Mi Finanzas',
    loadComponent: () =>
      import('./features/transactions/transaction-form.page').then((m) => m.TransactionFormPage),
  },
  {
    path: 'transactions/:id',
    title: 'Editar movimiento · Mi Finanzas',
    loadComponent: () =>
      import('./features/transactions/transaction-form.page').then((m) => m.TransactionFormPage),
  },
  {
    path: 'accounts/new',
    title: 'Nueva cuenta · Mi Finanzas',
    loadComponent: () =>
      import('./features/accounts/account-form.page').then((m) => m.AccountFormPage),
  },
  {
    path: 'accounts/:id',
    title: 'Editar cuenta · Mi Finanzas',
    loadComponent: () =>
      import('./features/accounts/account-form.page').then((m) => m.AccountFormPage),
  },
  {
    path: 'credit-cards/:id',
    title: 'Tarjeta · Mi Finanzas',
    loadComponent: () => import('./features/credit-cards/credit-card.page').then((m) => m.CreditCardPage),
  },
  {
    path: 'categories',
    title: 'Categorías · Mi Finanzas',
    loadComponent: () => import('./features/categories/categories.page').then((m) => m.CategoriesPage),
  },
  {
    path: 'categories/new',
    title: 'Nueva categoría · Mi Finanzas',
    loadComponent: () => import('./features/categories/category-form.page').then((m) => m.CategoryFormPage),
  },
  {
    path: 'categories/:id',
    title: 'Editar categoría · Mi Finanzas',
    loadComponent: () => import('./features/categories/category-form.page').then((m) => m.CategoryFormPage),
  },
  {
    path: 'budgets',
    title: 'Presupuestos · Mi Finanzas',
    loadComponent: () => import('./features/budgets/budgets.page').then((m) => m.BudgetsPage),
  },
  {
    path: 'budgets/new',
    title: 'Nuevo presupuesto · Mi Finanzas',
    loadComponent: () => import('./features/budgets/budget-form.page').then((m) => m.BudgetFormPage),
  },
  {
    path: 'budgets/:id',
    title: 'Editar presupuesto · Mi Finanzas',
    loadComponent: () => import('./features/budgets/budget-form.page').then((m) => m.BudgetFormPage),
  },
  {
    path: 'recurring',
    title: 'Gastos fijos · Mi Finanzas',
    loadComponent: () => import('./features/recurring/recurring.page').then((m) => m.RecurringPage),
  },
  {
    path: 'recurring/new',
    title: 'Nuevo gasto fijo · Mi Finanzas',
    loadComponent: () => import('./features/recurring/recurring-form.page').then((m) => m.RecurringFormPage),
  },
  {
    path: 'recurring/:id',
    title: 'Editar gasto fijo · Mi Finanzas',
    loadComponent: () => import('./features/recurring/recurring-form.page').then((m) => m.RecurringFormPage),
  },
  {
    path: 'ai-import',
    title: 'Agregar con IA · Mi Finanzas',
    loadComponent: () => import('./features/ai-import/ai-import.page').then((m) => m.AiImportPage),
  },
  {
    path: 'reports',
    title: 'Estadísticas · Mi Finanzas',
    loadComponent: () => import('./features/reports/reports.page').then((m) => m.ReportsPage),
  },
  {
    path: 'goals/new',
    title: 'Nueva meta · Mi Finanzas',
    loadComponent: () => import('./features/goals/goal-form.page').then((m) => m.GoalFormPage),
  },
  {
    path: 'goals/:id',
    title: 'Editar meta · Mi Finanzas',
    loadComponent: () => import('./features/goals/goal-form.page').then((m) => m.GoalFormPage),
  },
  {
    path: 'backup',
    title: 'Respaldo y datos · Mi Finanzas',
    loadComponent: () => import('./features/backup/backup.page').then((m) => m.BackupPage),
  },
  {
    path: 'settings',
    title: 'Configuración · Mi Finanzas',
    loadComponent: () => import('./features/settings/settings.page').then((m) => m.SettingsPage),
  },
  { path: '', pathMatch: 'full', redirectTo: 'tabs/dashboard' },
  { path: '**', redirectTo: 'tabs/dashboard' },
];
