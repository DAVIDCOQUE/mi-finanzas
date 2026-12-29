import { Budget, Category, CURRENCIES, CurrencyCode, GoalIndicator } from '../models';
import { AI_FORMAT_VERSION, AiState } from './ai-import';
import { computeBalances } from './balances';
import { computeCategorySpending } from './reports';
import { toMonthKey } from './date';

function toUnits(minor: number, currency: CurrencyCode): number {
  return minor / 10 ** CURRENCIES[currency].decimals;
}

/** Estado actual con los mismos nombres de campo que debe devolver la IA. */
function describeState(state: AiState, includeAmounts: boolean): object {
  const { accounts, creditCards, categories, budgets, goals, recurringExpenses, transactions, currency } = state;
  const month = toMonthKey(state.today);
  const balances = computeBalances(accounts, transactions);
  const nameOf = (items: readonly { id: string; name: string }[], id: string) =>
    items.find((item) => item.id === id)?.name ?? '';
  const names = (kind: Category['kind']) =>
    categories.filter((item) => item.kind === kind && item.isActive).map(({ name }) => name);
  const amounts = <T extends object>(fields: T) => (includeAmounts ? fields : {});
  const toIndicator = ({ label, kind, current, target }: GoalIndicator) => {
    const show = (value: number) => (kind === 'money' ? toUnits(value, currency) : value);
    return { label, kind, ...amounts({ current: show(current), target: show(target) }) };
  };
  const toBudget = ({ categoryId, amount }: Budget) => ({
    category: nameOf(categories, categoryId),
    ...amounts({ amount: toUnits(amount, currency) }),
  });

  return {
    accounts: accounts.filter(({ isActive }) => isActive).map(({ id, name, type, currency }) => {
      const balance = toUnits(balances.get(id) ?? 0, currency);
      const card = creditCards.find(({ accountId }) => accountId === id);
      return {
        name,
        type,
        currency,
        ...amounts(type === 'credit' ? { debt: 0 - balance } : { balance }),
        ...amounts(card ? { creditLimit: toUnits(card.creditLimit, currency) } : {}),
      };
    }),
    expenseCategories: names('expense'),
    incomeCategories: names('income'),
    recurring: recurringExpenses.filter(({ isActive }) => isActive).map((item) => {
      const account = accounts.find(({ id }) => id === item.accountId);
      return {
        name: item.name,
        day: item.dueDay,
        ...amounts({ amount: toUnits(item.amount, account?.currency ?? currency) }),
      };
    }),
    budgets: budgets.filter((budget) => budget.month === month).map(toBudget),
    goals: goals.map(({ name, status, deadline, indicators }) => ({
      name, status, deadline, indicators: indicators.map(toIndicator),
    })),
    ...amounts({
      spentThisMonth: computeCategorySpending(
        accounts,
        transactions.filter((item) => toMonthKey(item.date) === month),
        currency,
      ).map(({ categoryId, amount }) => ({
        category: nameOf(categories, categoryId),
        amount: toUnits(amount, currency),
      })),
    }),
  };
}

/** Instrucciones para que un asistente de IA genere datos que la app pueda leer. */
export function buildAiPrompt(state: AiState, includeAmounts: boolean): string {
  return `Eres mi asistente de finanzas y trabajas con mi app «Mi Finanzas». Cuando te pida crear o cambiar algo, responde con UN solo bloque de código JSON con el formato de abajo. Yo lo copio, lo pego en la app, reviso los cambios y confirmo.

REGLAS
- Usa lo que ya sabes de mí por este chat. No inventes importes, fechas ni nombres: si falta un dato obligatorio, pregúntame antes de generar el bloque.
- Incluye solo lo que se crea o cambia, no todo de nuevo. Omite las secciones que no uses.
- Los elementos se reconocen por su nombre. Si ya existe, se actualizan solo los campos que envíes; si no existe, se crea. Para cambiar un nombre usa "newName" (cuentas, gastos fijos y metas).
- Importes: números sin comillas, símbolos ni puntos de miles (25000, no "25.000"). Moneda principal: ${state.currency}. Otras: ${Object.keys(CURRENCIES).filter((code) => code !== state.currency).join(', ')}.
- Fechas AAAA-MM-DD y meses AAAA-MM. Hoy es ${state.today}. Los movimientos no pueden tener fecha futura.
- No uses campos distintos de los del ejemplo ni comentarios dentro del JSON.

FORMATO (los valores son solo de ejemplo)
\`\`\`json
{
  "miFinanzas": ${AI_FORMAT_VERSION},
  "remove": { "goals": ["Meta vieja"], "recurring": ["Suscripción"], "budgets": ["Transporte"] },
  "categories": [{ "name": "Mascotas", "kind": "expense" }],
  "accounts": [
    { "name": "Mi banco", "type": "bank", "currency": "COP", "balance": 1000000 },
    { "name": "Mi tarjeta", "type": "credit", "currency": "COP", "debt": 200000, "creditLimit": 2000000, "statementDay": 20, "paymentDay": 5 }
  ],
  "recurring": [{ "name": "Arriendo", "amount": 800000, "category": "Vivienda", "account": "Mi banco", "day": 5 }],
  "transactions": [
    { "type": "expense", "amount": 25000, "account": "Mi banco", "category": "Transporte", "date": "${state.today}", "description": "Taxi" },
    { "type": "income", "amount": 500000, "account": "Mi banco", "category": "Freelance" },
    { "type": "transfer", "amount": 100000, "account": "Mi banco", "toAccount": "Mi tarjeta" },
    { "recurring": "Arriendo", "month": "${toMonthKey(state.today)}" }
  ],
  "budgets": [{ "category": "Alimentación", "amount": 400000 }],
  "goals": [
    {
      "name": "Aprender a cocinar", "description": "Diez recetas nuevas", "deadline": "2027-12-31", "status": "active",
      "indicators": [{ "label": "Recetas", "kind": "count", "current": 0, "target": 10 }]
    }
  ]
}
\`\`\`

DETALLES
- accounts.type: bank, wallet (billetera digital), cash, savings, investment o credit.
- "balance" es el dinero que hay ahora y "debt" lo que se debe ahora, en positivo; ambos ya incluyen los movimientos del mismo bloque. "debt" solo va en cuentas credit, que exigen creditLimit, statementDay y paymentDay. Un préstamo se registra como credit, con creditLimit igual al monto prestado.
- recurring son gastos que se repiten cada mes. Crearlos no descuenta dinero: se descuentan al pagarlos. Para registrar un pago usa en transactions { "recurring": "nombre" }, y "amount" solo si fue distinto.
- transfer mueve dinero entre mis cuentas. Pagar una tarjeta es un transfer hacia ella, nunca un gasto. Si las monedas son distintas, agrega "toAmount".
- budgets es el límite mensual por categoría de gastos. Sin "month" aplica a este mes.
- goals.status: active, paused o completed. indicators.kind: percentage (0 a 100), money o count. Si envías "indicators", reemplaza la lista completa de esa meta.
- Usa las categorías que ya existen. Crea una nueva solo si ninguna sirve.

LO QUE TENGO AHORA EN LA APP${includeAmounts ? '' : ' (sin importes)'}
\`\`\`json
${JSON.stringify(describeState(state, includeAmounts), null, 1)}
\`\`\`
`;
}
