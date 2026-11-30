import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { SectionBottomBarComponent } from './section-bottom-bar.component';
import { ResultSectionsService } from '../result-sections-sidebar/result-sections.service';
import { SaveButtonService } from '../../../../../../custom-fields/save-button/save-button.service';
import { DataControlService } from '../../../../../../shared/services/data-control.service';
import { RolesService } from '../../../../../../shared/services/global/roles.service';
import { SectionBottomBarSlotService } from './section-bottom-bar-slot.service';
import { UnsavedNavigationIntentService } from '../../../../../../shared/services/unsaved-changes/unsaved-navigation-intent.service';
import { ScrollChromeService } from '../../../../../../shared/services/scroll-chrome.service';

describe('SectionBottomBarComponent', () => {
  let fixture: ComponentFixture<SectionBottomBarComponent>;
  let component: SectionBottomBarComponent;
  let router: Router;
  let sectionsMock: any;
  /** Url que el caso en curso simula; el mock del servicio deriva la posición de aquí. */
  let currentUrl = '/result/result-detail/1234/partners?phase=7';
  let saveMock: any;
  let dataControlMock: any;
  let rolesMock: any;
  /**
   * Green check de la seccion abierta. RSC-1 (2026-09-08) le quito a este componente la lectura
   * de esta señal para su propio pill (ver `isComplete` en el `.ts`) — se mantiene aqui solo
   * porque `ResultSectionsService`'s el shape la expone y otros consumidores (el rail, Submit)
   * siguen dependiendo de ella. Los casos que antes la fijaban para probar que GANABA sobre el
   * scan del DOM ahora prueban lo contrario — ver el describe `completion status`.
   */
  let sectionIsDone = true;
  /** Reporting phase year of the open result — what gates the save-on-Next behaviour. */
  let phaseYear: number | null = null;
  /** What the mocked `saveAndSettle` reports back. */
  let saveOutcome: 'saved' | 'failed' | 'not-started' = 'saved';

  const SECTIONS = [
    { path: 'general-information', prName: 'General information' },
    { path: 'partners', prName: 'Partners' },
    { path: 'evidences', prName: 'Evidence' }
  ];

  const html = () => fixture.nativeElement as HTMLElement;
  const q = (sel: string) => html().querySelector(sel) as HTMLElement;

  // `settled`: the cases below describe a section whose count already arrived; the arrival itself
  // (P2-4123, "Checking fields…" until the count holds still) has its own describe at the end.
  const build = async (url = '/result/result-detail/1234/partners?phase=7', settled = true) => {
    currentUrl = url;
    buildSectionsMock();
    // El año se fija POR CASO, despues del beforeEach que construyo el mock: publicarlo aqui es lo
    // unico que hace que cada caso mida su propia fase y no la del anterior.
    dataControlMock.currentResultSignal.set({ phase_year: phaseYear });
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [SectionBottomBarComponent],
      providers: [
        provideRouter([]),
        { provide: ResultSectionsService, useValue: sectionsMock },
        { provide: SaveButtonService, useValue: saveMock },
        { provide: DataControlService, useValue: dataControlMock },
        { provide: RolesService, useValue: rolesMock }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    jest.spyOn(router, 'url', 'get').mockReturnValue(url);
    jest.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(SectionBottomBarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    if (settled) {
      component.feedbackReady.set(true);
      fixture.detectChanges();
    }
  };

  /**
   * `ResultSectionsService` es el dueño de "qué sección está abierta": el componente ya no lo
   * calcula desde el Router, lo lee de ahí, así que el mock tiene que publicarlo. Se deriva de la
   * misma url que fija cada `build(...)`, de modo que los casos siguen expresando lo mismo
   * (sección 2 de 3, una ruta fuera de la lista, los extremos).
   */
  const buildSectionsMock = () => {
    const path = currentUrl.split('?')[0].split('/').filter(Boolean).pop() ?? '';
    const index = SECTIONS.findIndex(sec => sec.path === path);
    sectionsMock = {
      sections: signal(SECTIONS),
      currentIndex: signal(index),
      navigableCount: signal(SECTIONS.length),
      currentPosition: signal(index + 1),
      hasCurrentSection: signal(index >= 0),
      currentSectionIsDone: signal(sectionIsDone),
      sectionLink: (s: any) => `/result/result-detail/1234/${s.path}`,
      sectionQueryParams: () => ({ phase: 7 })
    };
  };

  beforeEach(() => {
    currentUrl = '/result/result-detail/1234/partners?phase=7';
    buildSectionsMock();
    saveOutcome = 'saved';
    saveMock = {
      isSaving: signal(false),
      // Mirrors the real contract: it runs the trigger and reports how that save ended.
      saveAndSettle: jest.fn(async (trigger: () => void) => {
        trigger();
        return saveOutcome;
      })
    };
    dataControlMock = {
      fieldFeedbackList: signal<string[]>([]),
      // El denominador del aro de progreso. Va en el mock porque el componente lo lee al construirse:
      // sin él, CUALQUIER test de esta suite muere con "mandatoryFieldsTotal is not a function".
      mandatoryFieldsTotal: signal<number>(0),
      feedbackLoading: signal<boolean>(false),
      currentResultSignal: signal({ phase_year: phaseYear })
    };
    rolesMock = { readOnly: false };
    sectionIsDone = true;
    phaseYear = null;
  });

  describe('position', () => {
    it('reads the position from the route, 1-based', async () => {
      await build();

      expect(q('[data-testid="section-bottom-bar-position"]').textContent.trim()).toBe('Section 2 of 3');
    });

    it('hides the position on a route that is not one of the sections', async () => {
      await build('/result/result-detail/1234/something-else');

      expect(q('[data-testid="section-bottom-bar-position"]')).toBeNull();
    });
  });

  describe('navigation', () => {
    it('disables Back on the first section', async () => {
      await build('/result/result-detail/1234/general-information');

      expect((q('[data-testid="section-bottom-bar-back"]') as HTMLButtonElement).disabled).toBe(true);
      expect((q('[data-testid="section-bottom-bar-next"]') as HTMLButtonElement).disabled).toBe(false);
    });

    it('disables Next on the last section', async () => {
      await build('/result/result-detail/1234/evidences');

      expect((q('[data-testid="section-bottom-bar-next"]') as HTMLButtonElement).disabled).toBe(true);
      expect((q('[data-testid="section-bottom-bar-back"]') as HTMLButtonElement).disabled).toBe(false);
    });

    it('navigates to the next section keeping the phase', async () => {
      await build();
      q('[data-testid="section-bottom-bar-next"]').click();

      expect(router.navigate).toHaveBeenCalledWith(['/result/result-detail/1234/evidences'], { queryParams: { phase: 7 } });
    });

    it('navigates to the previous section', async () => {
      await build();
      q('[data-testid="section-bottom-bar-back"]').click();

      expect(router.navigate).toHaveBeenCalledWith(['/result/result-detail/1234/general-information'], { queryParams: { phase: 7 } });
    });

    it('does not navigate past the ends', async () => {
      await build('/result/result-detail/1234/evidences');
      component.goNext();

      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('unsaved-changes silent-save intent', () => {
    // UCA-T-5: the guard reads the intent flag synchronously as part of the SAME navigation's
    // canDeactivate check, so `markSilent()` must happen strictly before `router.navigate` is
    // invoked — not merely "both happened" — or the guard races the flag and shows the dialog
    // anyway.
    it('calls intentSE.markSilent() before router.navigate on Next', async () => {
      await build();
      const intentSE = TestBed.inject(UnsavedNavigationIntentService);
      const calls: string[] = [];
      jest.spyOn(intentSE, 'markSilent').mockImplementation(() => calls.push('markSilent'));
      (router.navigate as jest.Mock).mockImplementation(() => {
        calls.push('navigate');
        return Promise.resolve(true);
      });

      q('[data-testid="section-bottom-bar-next"]').click();

      expect(calls).toEqual(['markSilent', 'navigate']);
    });

    it('calls intentSE.markSilent() before router.navigate on Back', async () => {
      await build();
      const intentSE = TestBed.inject(UnsavedNavigationIntentService);
      const calls: string[] = [];
      jest.spyOn(intentSE, 'markSilent').mockImplementation(() => calls.push('markSilent'));
      (router.navigate as jest.Mock).mockImplementation(() => {
        calls.push('navigate');
        return Promise.resolve(true);
      });

      q('[data-testid="section-bottom-bar-back"]').click();

      expect(calls).toEqual(['markSilent', 'navigate']);
    });

    // A sidebar `routerLink` click navigates via the Router directly, never through this
    // component's `goTo()` — it must NOT be treated as a silent-save navigation.
    //
    // `build()` mocks `router.navigate` (so the Next/Back tests above can assert call order
    // without a real route table) — a mocked `navigate()` never emits a real `NavigationStart`
    // through `router.events`, so a prior version of this test asserting against that mock proved
    // nothing: a hypothetical implementation that called `markSilent()` from a global
    // `router.events` subscription (instead of only inside `goTo()`) would ALSO pass, since no
    // real router event would fire either way. Restoring the real `navigate()` here — the ONE
    // thing this test changes versus the rest of the suite — makes the navigation genuinely walk
    // through `router.events`, so that hypothetical implementation would actually trip the spy and
    // this test would catch it.
    it('does not call markSilent() for a navigation triggered from outside goTo() (e.g. a sidebar click)', async () => {
      await build();
      const intentSE = TestBed.inject(UnsavedNavigationIntentService);
      const spy = jest.spyOn(intentSE, 'markSilent');
      (router.navigate as jest.Mock).mockRestore();

      // No route matches (`provideRouter([])`), so the promise settles to `false` (or rejects,
      // depending on Router version) — either way `NavigationStart` has already gone through
      // `router.events` by the time this resolves, which is all this test needs.
      await router.navigate(['/result/result-detail/1234/evidences']).catch(() => undefined);

      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('completion status', () => {
    it('says the section is complete when nothing is missing', async () => {
      await build();

      expect(q('[data-testid="section-bottom-bar-complete"]').textContent).toContain('Section complete');
      expect(q('[data-testid="section-bottom-bar-pending"]')).toBeNull();
    });

    it('counts the missing fields instead', async () => {
      sectionIsDone = false;
      dataControlMock.fieldFeedbackList = signal(['Result title', 'Description']);
      await build();

      expect(q('[data-testid="section-bottom-bar-complete"]')).toBeNull();
      expect(q('[data-testid="section-bottom-bar-pending"]').textContent).toContain('2 fields missing');
    });

    it('keeps the count singular for one field', async () => {
      sectionIsDone = false;
      dataControlMock.fieldFeedbackList = signal(['Result title']);
      await build();

      expect(q('[data-testid="section-bottom-bar-pending"]').textContent).toContain('1 field missing');
    });

    it('names the missing fields when clicked, and closes again', async () => {
      sectionIsDone = false;
      dataControlMock.fieldFeedbackList = signal(['Result title', 'Description']);
      await build();

      expect(q('#sbb-pending-list')).toBeNull();

      q('[data-testid="section-bottom-bar-pending"]').click();
      fixture.detectChanges();
      const items = Array.from(html().querySelectorAll('#sbb-pending-list li')).map(li => li.textContent.trim());
      expect(items).toEqual(['Result title', 'Description']);

      component.closePending();
      fixture.detectChanges();
      expect(q('#sbb-pending-list')).toBeNull();
    });

    /**
     * RSC-1 (2026-09-08, supersedes P2-3542 for this pill). The ask: the pill must update live, as
     * the user types, instead of waiting for a save round-trip to refresh the green check. So the
     * pill now follows the DOM scan unconditionally — the green check still owns the sidebar rail
     * and gating Submit (untouched), but this pill no longer waits for it.
     */
    it('follows the DOM scan even when the green check disagrees (RSC-1)', async () => {
      sectionIsDone = false;
      dataControlMock.fieldFeedbackList = signal<string[]>([]);
      await build();

      expect(q('[data-testid="section-bottom-bar-complete"]').textContent).toContain('Section complete');
      expect(q('[data-testid="section-bottom-bar-pending"]')).toBeNull();
    });

    it('counts fields as missing even when the green check says the section is done (RSC-1)', async () => {
      sectionIsDone = true;
      dataControlMock.fieldFeedbackList = signal(['Result title']);
      await build();

      expect(q('[data-testid="section-bottom-bar-complete"]')).toBeNull();
      expect(q('[data-testid="section-bottom-bar-pending"]').textContent).toContain('1 field missing');
    });

    /**
     * La barra se reusa en IPSR y en el result creator, fuera de la lista de secciones de
     * result-detail: alli no hay green check de seccion que leer y el scan del DOM sigue siendo
     * lo unico disponible.
     */
    it('falls back to the DOM scan on a route outside the section list', async () => {
      sectionIsDone = false;
      dataControlMock.fieldFeedbackList = signal<string[]>([]);
      await build('/result/result-detail/1234/something-else');

      expect(q('[data-testid="section-bottom-bar-complete"]').textContent).toContain('Section complete');
    });
  });

  describe('save', () => {
    it('emits on click', async () => {
      await build();
      const spy = jest.fn();
      component.clickSave.subscribe(spy);

      q('[data-testid="section-bottom-bar-save"]').click();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('does not emit while a save is in flight', async () => {
      saveMock.isSaving = signal(true);
      await build();
      const spy = jest.fn();
      component.clickSave.subscribe(spy);

      component.onClickSave();
      expect(spy).not.toHaveBeenCalled();
      expect(q('[data-testid="section-bottom-bar-save"]').textContent.trim()).toBe('Saving…');
    });

    // The guard lives in the component, not only in CSS — a styling regression must not make a
    // vetoed save reachable.
    it('does not emit when the consumer vetoed it', async () => {
      await build();
      fixture.componentRef.setInput('disabled', true);
      fixture.detectChanges();
      const spy = jest.fn();
      component.clickSave.subscribe(spy);

      component.onClickSave();
      expect(spy).not.toHaveBeenCalled();
    });

    it('shows the default Save draft label', async () => {
      await build();

      expect(q('[data-testid="section-bottom-bar-save"]').textContent.trim()).toBe('Save draft');
    });

    it('hides Save for a read-only user', async () => {
      rolesMock.readOnly = true;
      await build();

      expect(q('[data-testid="section-bottom-bar-save"]')).toBeNull();
    });

    it('keeps Save for a read-only user the section marked editable', async () => {
      rolesMock.readOnly = true;
      await build();
      // setInput (not a plain assignment) is what marks an OnPush view dirty.
      fixture.componentRef.setInput('editable', true);
      fixture.detectChanges();

      expect(component.canSave).toBe(true);
      expect(q('[data-testid="section-bottom-bar-save"]')).toBeTruthy();
    });

    // PAU-R-4 / DD-7: the QA review lock gives way to a global admin, nobody else.
    describe('QA review lock and the admin flag', () => {
      const QA_REASON = 'This result is under QA review, so it can only be viewed until QA releases it.';
      const openInQa = async (isAdmin: boolean | undefined) => {
        rolesMock.readOnly = false;
        if (isAdmin !== undefined) rolesMock.isAdmin = isAdmin;
        dataControlMock.currentResult = { id: 1234, inQA: 1, is_phase_open: 1 };
        await build();
      };

      it('cannot save and explains the QA review for a non-admin, even when the form is not read-only', async () => {
        await openInQa(false);

        expect(component.canSave).toBe(false);
        expect(component.viewOnlyReason()).toBe(QA_REASON);
      });

      it('can save and does not show the QA reason for an admin', async () => {
        await openInQa(true);

        expect(component.canSave).toBe(true);
        expect(component.viewOnlyReason()).not.toBe(QA_REASON);
      });

      it('stays locked when the roles service has no admin flag (fails closed)', async () => {
        await openInQa(undefined);

        expect(component.canSave).toBe(false);
        expect(component.viewOnlyReason()).toBe(QA_REASON);
      });
    });

    it('provides the syncSlot element for teleporting the sync button', async () => {
      await build();
      TestBed.flushEffects();
      const slotSE = TestBed.inject(SectionBottomBarSlotService);
      expect(slotSE.syncSlot()).toBeTruthy();
      expect(slotSE.syncSlot()?.classList.contains('sbb-sync-slot')).toBe(true);
    });
  });

  /**
   * P2-3659 / P2-3654 — `Next` used to be pure navigation, so everything typed in the open section
   * was discarded unless the user had also pressed `Save draft`. QA reproduced the loss on four
   * sections of result 9142 (10 Sep 2026), confirmed by a hard reload.
   */
  describe('save on Next (P2-3659)', () => {
    const clickNext = async () => {
      q('[data-testid="section-bottom-bar-next"]').click();
      await Promise.resolve();
      await Promise.resolve();
      fixture.detectChanges();
    };

    it('saves the section before navigating, from the 2026 phase on', async () => {
      phaseYear = 2026;
      await build();
      const saved = jest.fn();
      component.clickSave.subscribe(saved);

      await clickNext();

      expect(saved).toHaveBeenCalledTimes(1);
      expect(router.navigate).toHaveBeenCalledWith(['/result/result-detail/1234/evidences'], { queryParams: { phase: 7 } });
    });

    it('stays on the section when the save failed', async () => {
      phaseYear = 2026;
      saveOutcome = 'failed';
      await build();

      await clickNext();

      expect(saveMock.saveAndSettle).toHaveBeenCalledTimes(1);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    /**
     * A section whose handler never reaches the network — its own guard blocked it, or it opened a
     * confirmation modal — must keep `Next` working exactly as it did before this behaviour existed.
     */
    it('navigates anyway when nothing was actually sent', async () => {
      phaseYear = 2026;
      saveOutcome = 'not-started';
      await build();

      await clickNext();

      expect(router.navigate).toHaveBeenCalledWith(['/result/result-detail/1234/evidences'], { queryParams: { phase: 7 } });
    });

    /**
     * 🛑 The gate is the phase YEAR, not the portfolio: prtest holds 2025-phase results inside the
     * P25 portfolio, and an automatic write on a closed phase is what the epic's governing rule
     * forbids.
     */
    it('does not save on a 2025-phase result — it only navigates', async () => {
      phaseYear = 2025;
      await build();
      const saved = jest.fn();
      component.clickSave.subscribe(saved);

      await clickNext();

      expect(saved).not.toHaveBeenCalled();
      expect(saveMock.saveAndSettle).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/result/result-detail/1234/evidences'], { queryParams: { phase: 7 } });
    });

    it('does not save while the phase year is still unknown', async () => {
      phaseYear = null;
      await build();

      await clickNext();

      expect(saveMock.saveAndSettle).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('does not save for a read-only user — there is no Save to trigger', async () => {
      phaseYear = 2026;
      rolesMock.readOnly = true;
      await build();

      await clickNext();

      expect(saveMock.saveAndSettle).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('does not save when the consumer vetoed the save', async () => {
      phaseYear = 2026;
      await build();
      fixture.componentRef.setInput('disabled', true);
      fixture.detectChanges();

      await clickNext();

      expect(saveMock.saveAndSettle).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('blocks a second click while the first save is still running', async () => {
      phaseYear = 2026;
      let release: (value: 'saved') => void = () => undefined;
      saveMock.saveAndSettle = jest.fn(() => new Promise(resolve => (release = resolve)));
      await build();

      q('[data-testid="section-bottom-bar-next"]').click();
      await Promise.resolve();
      fixture.detectChanges();

      const next = q('[data-testid="section-bottom-bar-next"]') as HTMLButtonElement;
      expect(next.disabled).toBe(true);
      expect(next.textContent).toContain('Saving…');

      next.click();
      expect(saveMock.saveAndSettle).toHaveBeenCalledTimes(1);

      release('saved');
      await Promise.resolve();
      await Promise.resolve();
      fixture.detectChanges();
      expect(router.navigate).toHaveBeenCalledTimes(1);
    });

    /**
     * Measured on prtest (result 9142, 11 Sep 2026): the save reloads the result, the reload resets
     * `currentResultSignal` to `{}`, and `sections()` is EMPTY while the portfolio is unknown. The
     * first version of this read the destination after the save and therefore went nowhere — with
     * `saveAndSettle` reporting `saved` and no error anywhere.
     */
    it('still navigates when the save empties the section list while it runs', async () => {
      phaseYear = 2026;
      saveMock.saveAndSettle = jest.fn(async (trigger: () => void) => {
        trigger();
        sectionsMock.sections.set([]);
        sectionsMock.currentIndex.set(-1);
        return 'saved';
      });
      await build();

      await clickNext();

      expect(router.navigate).toHaveBeenCalledWith(['/result/result-detail/1234/evidences'], { queryParams: { phase: 7 } });
    });

    it('leaves Back as plain navigation', async () => {
      phaseYear = 2026;
      await build();

      q('[data-testid="section-bottom-bar-back"]').click();

      expect(saveMock.saveAndSettle).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/result/result-detail/1234/general-information'], { queryParams: { phase: 7 } });
    });
  });

  /*
   * Candado de posición (14-sep-2026). `Save draft` no tiene NI UNA regla de estilo propia: este
   * componente no lleva `.scss` y `.sbb-save` no aparece en ninguna hoja global. Todo su
   * posicionamiento lo da el contenedor anclado, así que el botón se pinta bien solo mientras sea
   * su descendiente.
   *
   * Ya falló una vez: el botón llevaba `absolute bottom-[14px] right-[40px]` en su propia clase, y
   * al mover el indicador a un contenedor nuevo esas utilidades se quedaron con el contenedor. El
   * botón cayó al flujo normal —segunda línea, pegado a la izquierda— y al estirar el alto del
   * bloque se llevó al indicador fuera de la franja. jsdom no tiene layout, así que esto no se
   * puede medir en píxeles aquí: lo que se vigila es la RELACIÓN de la que depende el layout.
   */
  describe('anclaje de la barra', () => {
    it('keeps Save draft inside the anchored row, next to the progress indicator', async () => {
      await build();

      const save = q('[data-testid="section-bottom-bar-save"]');
      const anchored = fixture.nativeElement.querySelector('.absolute.bottom-\\[14px\\].right-\\[40px\\]');

      expect(anchored).toBeTruthy();
      expect(anchored.contains(save)).toBe(true);
    });

    /*
     * 15-sep-2026. Ángel reportó que «no se ven los botones de next y back… si muevo el scroll
     * hacia abajo desaparece», y su vídeo (jam.dev/c/b908dd61) muestra a un reportero subiendo el
     * scroll para poder volver a la sección anterior. Respuesta de Yeck: que NADA de esta barra se
     * oculte, y que no haya superficie blanca. jsdom no pinta, así que lo que se vigila es lo que
     * decide el pintado: las clases del contenedor, que no quede ni rastro del plegado, y que los
     * controles sigan montados cuando el servicio dice que el chrome está oculto.
     */
    it('paints no strip of its own — no white, no rule, no reserved height', async () => {
      await build();

      const cls = q('[data-testid="section-bottom-bar"]').className;
      expect(cls).toContain('bg-transparent');
      expect(cls).toContain('min-h-0');
      expect(cls).not.toContain('bg-white');
      expect(cls).not.toContain('border-t');
      expect(cls).not.toContain('min-h-[66px]');
    });

    it('anchors BOTH groups, so neither rides the scrolling form', async () => {
      await build();

      const toolbar = q('[data-testid="section-bottom-bar-toolbar"]');
      const anchored = q('[data-testid="section-bottom-bar-anchored"]');

      expect(toolbar.className).toContain('absolute');
      expect(toolbar.className).toContain('bottom-[14px]');
      expect(anchored.className).toContain('absolute');
      expect(anchored.className).toContain('bottom-[14px]');
      // Hermanos, no anidados: el de la izquierda no puede arrastrar al de la derecha.
      expect(toolbar.contains(anchored)).toBe(false);
    });

    it('keeps Save draft inside its anchored row, never a bare child of the bar', async () => {
      await build();

      const save = q('[data-testid="section-bottom-bar-save"]');
      const anchored = q('[data-testid="section-bottom-bar-anchored"]');
      const bar = q('[data-testid="section-bottom-bar"]');

      expect(anchored.contains(save)).toBe(true);
      // Hijo directo de la barra = sin posicionamiento propio, se iría al flujo.
      expect(save.parentElement).not.toBe(bar);
    });

    /* El plegado se fue del template: ni la directiva ni sus clases pueden quedar sueltas. */
    it('carries no trace of the fold', async () => {
      await build();

      const folding = fixture.nativeElement.querySelector(
        '[appChromeFold], [ng-reflect-app-chrome-fold], .chrome-fold, .chrome-fold--folded, .chrome-fold--down'
      );
      expect(folding).toBeNull();
    });

    /* La prueba de fondo: el servicio que antes la plegaba ya no la toca. */
    it('shows Back, Next, the indicator and Save even while the chrome reports itself hidden', async () => {
      sectionIsDone = false;
      dataControlMock.fieldFeedbackList = signal(['Result title', 'Description']);
      await build();
      const chromeSE = TestBed.inject(ScrollChromeService);

      chromeSE.hidden.set(true);
      fixture.detectChanges();

      const back = q('[data-testid="section-bottom-bar-back"]');
      const next = q('[data-testid="section-bottom-bar-next"]');
      const save = q('[data-testid="section-bottom-bar-save"]');
      const pending = q('[data-testid="section-bottom-bar-pending"]');

      expect(back).toBeTruthy();
      expect(next).toBeTruthy();
      expect(save).toBeTruthy();
      expect(pending).toBeTruthy();
      for (const el of [back, next, save, pending]) {
        expect(el.className).not.toContain('opacity-0');
        expect(el.className).not.toContain('pointer-events-none');
        expect(el.getAttribute('aria-hidden')).toBeNull();
      }
      expect(q('[data-testid="section-bottom-bar"]').className).toContain('bg-transparent');
    });
  });

  /**
   * P2-4123 — the counter must not run down (or up) while a section arrives.
   * Reproduced on prtest (result 10174): returning to Contributors & Partners painted 7 -> 3 -> 1,
   * the 7 left by the previous section and the 3 by the loading skeleton / fields still filling in.
   */
  describe('arrival of the count (P2-4123)', () => {
    const SETTLE = SectionBottomBarComponent.FEEDBACK_SETTLE_MS;
    const pending = () => q('[data-testid="section-bottom-bar-pending"]');
    const checking = () => q('[data-testid="section-bottom-bar-checking"]');
    // Render first so the bar's effect sees the signals just set (and re-arms or drops its timer)
    // BEFORE the clock moves; then render again to paint whatever the timer decided.
    const render = () => {
      TestBed.tick();
      fixture.detectChanges();
    };
    const advance = (ms: number) => {
      render();
      jest.advanceTimersByTime(ms);
      render();
    };

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('shows no number while the section is still loading, then the final count only', async () => {
      sectionIsDone = false;
      dataControlMock.fieldFeedbackList = signal(['A', 'B', 'C', 'D', 'E', 'F', 'G']); // left by the previous section
      await build(undefined, false);
      dataControlMock.feedbackLoading.set(true); // the new section's skeleton is up
      dataControlMock.fieldFeedbackList.set(['A', 'B', 'C']);
      advance(SETTLE * 3);

      expect(checking()).not.toBeNull();
      expect(pending()).toBeNull();

      dataControlMock.feedbackLoading.set(false);
      dataControlMock.fieldFeedbackList.set(['A', 'B', 'C']); // first frames after the GET
      advance(SETTLE - 100);
      dataControlMock.fieldFeedbackList.set(['Lead center']); // fields finished filling in
      advance(SETTLE - 1);
      expect(pending()).toBeNull(); // still not still long enough: no intermediate value painted

      advance(1);
      expect(checking()).toBeNull();
      expect(pending().textContent).toContain('1 field missing');
    });

    it('goes straight to "Section complete" when nothing is missing, without counting down', async () => {
      dataControlMock.fieldFeedbackList = signal(['A', 'B']);
      await build(undefined, false);
      dataControlMock.fieldFeedbackList.set([]);
      advance(SETTLE);

      expect(pending()).toBeNull();
      expect(q('[data-testid="section-bottom-bar-complete"]').textContent).toContain('Section complete');
    });

    it('stays live once settled: typing updates the count immediately', async () => {
      sectionIsDone = false;
      dataControlMock.fieldFeedbackList = signal(['Title', 'Description']);
      await build(undefined, false);
      advance(SETTLE);
      expect(pending().textContent).toContain('2 fields missing');

      dataControlMock.fieldFeedbackList.set(['Title']);
      render();
      expect(pending().textContent).toContain('1 field missing');
    });

    it('drops its settle timer on destroy', async () => {
      await build(undefined, false);
      fixture.destroy();
      expect(() => jest.advanceTimersByTime(SETTLE * 2)).not.toThrow();
    });
  });
});
