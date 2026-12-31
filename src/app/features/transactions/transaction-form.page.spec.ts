import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IonRouterOutlet, NavController, provideIonicAngular } from '@ionic/angular';
import { AppDatabase } from '../../core/database/app-database';
import { AccountService } from '../../core/services/account.service';
import { SettingsService } from '../../core/services/settings.service';
import { todayIso } from '../../core/utils/date';
import { TransactionFormPage } from './transaction-form.page';

describe('TransactionFormPage', () => {
  let db: AppDatabase;
  let fixture: ComponentFixture<TransactionFormPage>;
  let page: HTMLElement;
  let accountIds: string[];

  const press = (selector: string, text: string) => {
    const target = [...page.querySelectorAll<HTMLElement>(selector)].find(
      (element) => element.textContent?.trim() === text,
    );
    expect(target, `${selector} «${text}»`).toBeDefined();
    target!.click();
    fixture.detectChanges();
  };
  const save = () => press('.app-form-footer ion-button', 'Guardar');
  const checked = () =>
    [...page.querySelectorAll<HTMLInputElement>('app-choice-group input:checked')].map((input) =>
      input.closest('label')?.textContent?.trim(),
    );

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideIonicAngular(),
        // La prueba no navega: la página se crea fuera del contenedor de Ionic.
        { provide: IonRouterOutlet, useValue: { canGoBack: () => false } },
        { provide: NavController, useValue: { navigateRoot: vi.fn() } },
      ],
    });
    db = TestBed.inject(AppDatabase);
    await db.open();
    await TestBed.inject(SettingsService).load();
    accountIds = [];
    for (const name of ['Banco', 'Billetera']) {
      const account = await TestBed.inject(AccountService).save({
        name, type: 'bank', currency: 'COP', initialBalance: 0, isActive: true,
      });
      accountIds.push(account.id);
    }
    await TestBed.inject(SettingsService).setLastAccount(accountIds[1]);
    fixture = TestBed.createComponent(TransactionFormPage);
    page = fixture.nativeElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(page.querySelector('app-keypad')).not.toBeNull();
    });
  });

  afterEach(async () => {
    fixture.destroy();
    await db.delete();
  });

  it('parte de un gasto de hoy con la última cuenta usada', () => {
    expect(checked()).toEqual(['Billetera']);
    expect(page.querySelector<HTMLInputElement>('input[type=date]')?.value).toBe(todayIso());
  });

  it('guarda un gasto con solo importe y categoría', async () => {
    for (const key of ['2', '5', '0', '0', '0']) {
      press('app-keypad button', key);
    }
    press('app-choice-group label', 'Transporte');
    save();
    await vi.waitFor(async () => expect(await db.transactions.count()).toBe(1));
    expect(await db.transactions.toCollection().first()).toMatchObject({
      type: 'expense', amount: 2_500_000, accountId: accountIds[1], date: todayIso(),
    });
  });

  it('no guarda si falta un dato y explica cuál', async () => {
    save();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('importe');
    press('app-keypad button', '5');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('categoría');
    expect(await db.transactions.count()).toBe(0);
  });

  it('no ofrece eliminar un movimiento que aún no existe', () => {
    expect(page.querySelector('ion-header ion-button')).toBeNull();
  });

  it('no duplica el gasto con un doble toque en Guardar', async () => {
    press('app-keypad button', '5');
    press('app-choice-group label', 'Transporte');
    save();
    save();
    await vi.waitFor(async () => expect(await db.transactions.count()).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(await db.transactions.count()).toBe(1);
  });
});
