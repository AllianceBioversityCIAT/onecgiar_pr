import { readFileSync } from 'fs';
import { join } from 'path';
import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';
import { WordCounterService } from '../../../../shared/services/word-counter.service';
import { ApiService } from '../../../../shared/services/api/api.service';
import { BilateralContextService } from '../../services/bilateral-context.service';
import { PhasesService } from '../../../../shared/services/global/phases.service';
import { KpCgspaceBrowseComponent } from '../../../result-framework-reporting/pages/entity-aow/pages/entity-aow-aow/components/aow-hlo-table/components/aow-hlo-table-create-modal/components/kp-cgspace-browse/kp-cgspace-browse.component';
import { resolveLegacyTypeForDepthSearch } from '../../shared/bilateral-title-legacy-type';
import { BILATERAL_MANUAL_CREATE_COPY } from '../../../../internationalization/bilateral-manual-create.copy';
import { RESULT_TYPES_BY_LEVEL } from '../../shared/result-types-by-level';
import { BilateralManualCreateFormComponent } from './bilateral-manual-create-form.component';

const MISSING = BILATERAL_MANUAL_CREATE_COPY.missingFieldLabels;

@Component({
  selector: 'app-kp-cgspace-browse',
  template: '',
  standalone: true
})
class KpCgspaceBrowseStubComponent {
  readonly busy = input(false);
  readonly showBusyOverlay = input(false);
  readonly phaseYear = input(2026);
  readonly isAdmin = input(false);
  readonly itemSelected = output<any>();
  readonly switchToManual = output<void>();
}

function makeApiMock() {
  return {
    dataControlSE: { reportingCurrentPhase: { phaseYear: 2026 } },
    // RNB-2: the form only creates for an admin or a member of the current centre; admin by default.
    rolesSE: { isAdmin: true, rolesVersion: 0, getMyCenters: jest.fn().mockReturnValue([]) },
    alertsFe: { show: jest.fn() },
    resultsSE: {
      GET_checkTitleUniqueness: jest.fn().mockReturnValue(of({ response: { isUnique: true } })),
      GET_depthSearch: jest.fn().mockReturnValue(of([])),
      GET_mqapValidation: jest
        .fn()
        .mockReturnValue(of({ response: { title: 'Retrieved KP title', metadata: [{ source: 'CGSpace' }] } }))
    }
  };
}

describe('BilateralManualCreateFormComponent', () => {
  let fixture: ComponentFixture<BilateralManualCreateFormComponent>;
  let component: BilateralManualCreateFormComponent;
  let api: ReturnType<typeof makeApiMock>;

  async function setup() {
    api = makeApiMock();
    await TestBed.configureTestingModule({
      imports: [BilateralManualCreateFormComponent],
      providers: [
        WordCounterService,
        { provide: ApiService, useValue: api },
        { provide: PhasesService, useValue: { phases: { reporting: [{ id: 9, phase_name: '2025' }] } } }
      ]
    })
      .overrideComponent(BilateralManualCreateFormComponent, {
        remove: { imports: [KpCgspaceBrowseComponent] },
        add: { imports: [KpCgspaceBrowseStubComponent] }
      })
      .compileComponents();

    fixture = TestBed.createComponent(BilateralManualCreateFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await setup();
  });

  function fillNonKpForm(title = 'Valid bilateral title') {
    component.onLevelSelected(4);
    component.onTypeSelected(8);
    component.onTitleInput(title);
  }

  function completeTitleGate() {
    tick(500);
    fixture.detectChanges();
  }

  it('lists missing fields for an empty form after type gate', () => {
    expect(component.missingFields()).toEqual([MISSING.resultLevel]);
    component.onLevelSelected(4);
    expect(component.missingFields()).toEqual([MISSING.resultType]);
    component.onTypeSelected(8);
    expect(component.missingFields()).toEqual([MISSING.resultTitle]);
  });

  it('blocks create when title exceeds 30 words', () => {
    component.onLevelSelected(4);
    component.onTypeSelected(8);
    component.onTitleInput(Array.from({ length: 31 }, (_, i) => `word${i}`).join(' '));
    expect(component.missingFields()).toContain(MISSING.titleTooLong);
    expect(component.canCreate()).toBe(false);
  });

  it('offers only output types for level 4', () => {
    component.onLevelSelected(4);
    const labels = component.availableResultTypes().map(t => t.label);
    expect(labels).toContain('Knowledge Product');
    expect(labels).not.toContain('Policy Change');
  });

  it('resets type and title when level changes', () => {
    component.onLevelSelected(4);
    component.onTypeSelected(6);
    component.onTitleInput('Draft title');
    component.onLevelSelected(3);
    expect(component.resultTypeId()).toBeNull();
    expect(component.title()).toBe('');
  });

  it('emits create payload when valid after title gate passes', fakeAsync(() => {
    const spy = jest.spyOn(component.create, 'emit');
    fillNonKpForm();
    completeTitleGate();
    expect(component.canCreate()).toBe(true);
    component.onCreateClick();
    expect(spy).toHaveBeenCalledWith({
      levelId: 4,
      typeId: 8,
      title: 'Valid bilateral title'
    });
  }));

  it('does not emit create when invalid', () => {
    const spy = jest.spyOn(component.create, 'emit');
    component.onLevelSelected(4);
    component.onTypeSelected(8);
    component.onCreateClick();
    expect(spy).not.toHaveBeenCalled();
    expect(component.showValidationErrors()).toBe(true);
  });

  it('disables submit while creating input is true', fakeAsync(() => {
    fillNonKpForm();
    completeTitleGate();
    fixture.componentRef.setInput('creating', true);
    fixture.detectChanges();
    expect(component.canCreate()).toBe(false);
  }));

  it('shows a full-form creating overlay with spinner while create is in flight', fakeAsync(() => {
    fillNonKpForm();
    completeTitleGate();
    fixture.componentRef.setInput('creating', true);
    fixture.detectChanges();

    const overlay = fixture.nativeElement.querySelector('[data-testid="bmcf-creating-overlay"]');
    expect(overlay).toBeTruthy();
    expect(overlay.getAttribute('role')).toBe('status');
    expect(overlay.querySelector('.bmcf-creating-overlay-spinner')).toBeTruthy();
    expect(overlay.textContent).toContain('Creating…');
  }));

  describe('title uniqueness gate (BIL-MCD-T-4)', () => {
    it('blocks create when exact duplicate found', fakeAsync(() => {
      api.resultsSE.GET_checkTitleUniqueness.mockReturnValue(
        of({ response: { isUnique: false, existing: { id: 1, title: 'Taken', result_code: 100, version_id: 9 } } })
      );
      fillNonKpForm('Taken title');
      completeTitleGate();
      expect(component.blockingExactTitleFound()).toBe(true);
      expect(component.missingFields()).toContain(MISSING.titleExists);
      expect(component.canCreate()).toBe(false);
      const spy = jest.spyOn(component.create, 'emit');
      component.onCreateClick();
      expect(spy).not.toHaveBeenCalled();
    }));

    it('sets titleCheckFailed when uniqueness gate errors', fakeAsync(() => {
      api.resultsSE.GET_checkTitleUniqueness.mockReturnValue(throwError(() => new Error('network')));
      fillNonKpForm();
      completeTitleGate();
      expect(component.titleCheckFailed()).toBe(true);
      expect(component.missingFields()).toContain(MISSING.titleCheckFailed);
      expect(component.canCreate()).toBe(false);
    }));

    // Night sweep 2026-09-23, C-1: typing back to the title that was just checked left
    // "Validating title…" forever (distinctUntilChanged dropped the repeat). Control negative: with
    // distinctUntilChanged back in the pipe this test fails (loading stays true, Create disabled).
    it('C-1: re-checks a title equal to the last one checked, so Create re-enables', fakeAsync(() => {
      fillNonKpForm('Valid bilateral title');
      completeTitleGate();
      expect(component.canCreate()).toBe(true);

      component.onTitleInput('Valid bilateral titl');
      component.onTitleInput('Valid bilateral title');
      completeTitleGate();

      expect(component.loadingTitleCheck()).toBe(false);
      expect(component.canCreate()).toBe(true);
    }));

    it('blocks create while title check is in flight', () => {
      fillNonKpForm();
      expect(component.loadingTitleCheck()).toBe(true);
      expect(component.canCreate()).toBe(false);
    });

    it('shows similar titles without blocking create', fakeAsync(() => {
      api.resultsSE.GET_depthSearch.mockReturnValue(
        of([{ id: 42, title: 'Similar output', version_id: 9 }])
      );
      fillNonKpForm('Unique title');
      completeTitleGate();
      expect(component.depthSearchList().length).toBe(1);
      expect(component.blockingExactTitleFound()).toBe(false);
      expect(component.canCreate()).toBe(true);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[data-testid="similar-titles-list"]')).toBeTruthy();
    }));

    it('maps Policy Change to Policy legacy type in depth search', fakeAsync(() => {
      component.onLevelSelected(3);
      component.onTypeSelected(1);
      component.onTitleInput('Policy draft');
      tick(500);
      expect(api.resultsSE.GET_depthSearch).toHaveBeenCalledWith('Policy draft', 'Policy');
    }));
  });

  describe('KP browse and manual entry (BIL-MCD-T-5)', () => {
    it('template embeds kp-cgspace-browse', () => {
      const html = readFileSync(
        join(__dirname, 'bilateral-manual-create-form.component.html'),
        'utf8'
      );
      expect(html).toContain('app-kp-cgspace-browse');
    });

    it('forwards project and program context to kp-cgspace-browse (KPPJ-R-9)', () => {
      const html = readFileSync(
        join(__dirname, 'bilateral-manual-create-form.component.html'),
        'utf8'
      );
      expect(html.indexOf('[projectCode]="projectCode()"')).toBeGreaterThan(-1);
      expect(html.indexOf('[projectTitle]="projectTitle()"')).toBeGreaterThan(-1);
      expect(html.indexOf('[projectSummary]="projectSummary()"')).toBeGreaterThan(-1);
      expect(html.indexOf('[projectDescription]="projectDescription()"')).toBeGreaterThan(-1);
      expect(html.indexOf('[leadCenterAcronym]="leadCenterAcronym()"')).toBeGreaterThan(-1);
      expect(html.indexOf('[programCode]="programCode()"')).toBeGreaterThan(-1);
      expect(html.indexOf('[programName]="programName()"')).toBeGreaterThan(-1);
      expect(html.indexOf('[enableProjectRepositoryFilter]="true"')).toBeGreaterThan(-1);
    });

    it('requires synced handle for knowledge product type', () => {
      component.onLevelSelected(4);
      component.onTypeSelected(6);
      expect(component.missingFields()).toContain(MISSING.repositoryHandle);
      expect(component.canCreate()).toBe(false);
    });

    it('renders browse stub when KP type selected without sync', () => {
      component.onLevelSelected(4);
      component.onTypeSelected(6);
      fixture.detectChanges();
      expect(fixture.debugElement.query(By.css('app-kp-cgspace-browse'))).toBeTruthy();
    });

    it('prefers handleUrl over itemUrl when storing the synced KP link', fakeAsync(() => {
      component.onLevelSelected(4);
      component.onTypeSelected(6);
      component.onCgspaceItemSelected({
        uuid: 'b874412c-c6ba-4f68-b423-c8b785a2ad4e',
        handle: '10568/128401',
        handleUrl: 'https://hdl.handle.net/10568/128401',
        itemUrl: 'https://cgspace.cgiar.org/items/b874412c-c6ba-4f68-b423-c8b785a2ad4e',
        title: 'Browse title',
        type: 'Article',
        year: 2025,
        authors: [],
        affiliations: [],
        countries: [],
        doi: null,
        uri: '',
        repository: 'cgspace'
      });
      tick(500);
      expect(api.resultsSE.GET_mqapValidation).toHaveBeenCalledWith(
        'https://hdl.handle.net/10568/128401'
      );
      expect(component.kpHandle()).toBe('https://hdl.handle.net/10568/128401');
    }));

    it('populates title and handle after browse selection + MQAP sync', fakeAsync(() => {
      component.onLevelSelected(4);
      component.onTypeSelected(6);
      component.onCgspaceItemSelected({
        uuid: 'u1',
        handle: '20.500.12348/123',
        handleUrl: 'https://hdl.handle.net/20.500.12348/123',
        itemUrl: 'https://hdl.handle.net/20.500.12348/123',
        title: 'Browse title',
        type: 'Article',
        year: 2025,
        authors: [],
        affiliations: [],
        countries: [],
        doi: null,
        uri: '',
        repository: 'cgspace'
      });
      tick(500);
      expect(api.resultsSE.GET_mqapValidation).toHaveBeenCalled();
      expect(component.kpHandleSynced()).toBe(true);
      expect(component.title()).toBe('Retrieved KP title');
      expect(component.titleReadOnly()).toBe(true);
    }));

    describe('synced KP title over the word cap (KTW-R-1, KTW-R-2)', () => {
      const longTitle = Array.from({ length: 33 }, (_, i) => `word${i}`).join(' ');

      function syncKpWithLongTitle() {
        api.resultsSE.GET_mqapValidation.mockReturnValue(
          of({ response: { title: longTitle, metadata: [{ source: 'CGSpace' }] } })
        );
        component.onLevelSelected(4);
        component.onTypeSelected(6);
        component.onCgspaceItemSelected({
          uuid: 'u1',
          handle: '20.500.12348/123',
          handleUrl: 'https://hdl.handle.net/20.500.12348/123',
          itemUrl: 'https://hdl.handle.net/20.500.12348/123',
          title: 'Browse title',
          type: 'Article',
          year: 2025,
          authors: [],
          affiliations: [],
          countries: [],
          doi: null,
          uri: '',
          repository: 'cgspace'
        });
        tick(500);
        fixture.detectChanges();
      }

      it('does not list titleTooLong for a read-only synced title (KTW-S-2)', fakeAsync(() => {
        syncKpWithLongTitle();
        expect(component.titleReadOnly()).toBe(true);
        expect(component.title()).toBe(longTitle);
        expect(component.missingFields()).not.toContain(MISSING.titleTooLong);
      }));

      it('paints no invalid state and no gauge on a read-only synced title (KTW-S-2)', fakeAsync(() => {
        syncKpWithLongTitle();
        component.showValidationErrors.set(true);
        fixture.detectChanges();
        const textarea: HTMLElement = fixture.nativeElement.querySelector('#bmcf-title-input');
        expect(textarea.classList.contains('bmcf-textarea--invalid')).toBe(false);
        expect(textarea.hasAttribute('aria-invalid')).toBe(false);
        expect(fixture.nativeElement.querySelector('[data-testid="title-word-gauge"]')).toBeNull();
      }));

      it('keeps the other title rules for a read-only synced title (KTW-S-2)', fakeAsync(() => {
        syncKpWithLongTitle();
        component.blockingExactTitleFound.set(true);
        expect(component.missingFields()).toContain(MISSING.titleExists);
        expect(component.missingFields()).not.toContain(MISSING.titleTooLong);
      }));

      it('enforces the cap again after the handle is edited post-sync (KTW-S-3)', fakeAsync(() => {
        syncKpWithLongTitle();
        component.onKpHandleInput('x');
        expect(component.titleReadOnly()).toBe(false);
        component.onTitleInput(longTitle);
        expect(component.missingFields()).toContain(MISSING.titleTooLong);
      }));
    });

    it('surfaces validator error for invalid manual handle', () => {
      component.onLevelSelected(4);
      component.onTypeSelected(6);
      component.kpEntryMode.set('manual');
      component.syncKpHandle();
      expect(component.kpHandleError().status).toBe(true);
      expect(api.resultsSE.GET_mqapValidation).not.toHaveBeenCalled();
    });

    it('surfaces already-reported MQAP error when selecting a browse item', fakeAsync(() => {
      const alreadyReportedMessage =
        'This knowledge product has already been reported in the PRMS Reporting Tool.';
      api.resultsSE.GET_mqapValidation.mockReturnValueOnce(
        throwError(() => ({ error: { message: alreadyReportedMessage } }))
      );

      component.onLevelSelected(4);
      component.onTypeSelected(6);
      component.onCgspaceItemSelected({
        uuid: 'u1',
        handle: '10568/182780',
        handleUrl: 'https://hdl.handle.net/10568/182780',
        itemUrl: 'https://cgspace.cgiar.org/items/u1',
        title: 'PRMS Operational Report',
        type: 'Report',
        year: 2026,
        authors: [],
        affiliations: [],
        countries: [],
        doi: null,
        uri: '',
        repository: 'cgspace'
      });
      tick();

      expect(component.kpHandleSynced()).toBe(false);
      expect(component.kpHandleError().message).toBe(alreadyReportedMessage);
      expect(api.alertsFe.show).toHaveBeenCalledWith(
        expect.objectContaining({ description: alreadyReportedMessage, status: 'error' })
      );

      fixture.detectChanges();
      const errorEl = fixture.debugElement.query(By.css('[data-testid="kp-handle-error"]'));
      expect(errorEl?.nativeElement?.textContent?.trim()).toBe(alreadyReportedMessage);
    }));

    it('emits handle in create payload for synced KP', fakeAsync(() => {
      const spy = jest.spyOn(component.create, 'emit');
      component.onLevelSelected(4);
      component.onTypeSelected(6);
      component.onKpHandleInput('https://hdl.handle.net/20.500.12348/999');
      component.syncKpHandle();
      tick(500);
      completeTitleGate();
      component.onCreateClick();
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          typeId: 6,
          handle: 'https://hdl.handle.net/20.500.12348/999'
        })
      );
    }));
  });


  describe('inline Result Type radio group (ITSM-1533, BIL-RTC-R-1..R-3)', () => {
    const radios = () =>
      Array.from(
        fixture.nativeElement.querySelectorAll('#bmcf-type-field input[type="radio"][name="bmcf-result-type"]')
      ) as HTMLInputElement[];

    it('R-1.1: renders every type of the level as a radio without any toggle', () => {
      component.onLevelSelected(4);
      fixture.detectChanges();
      expect(radios()).toHaveLength(4);
      const labels = Array.from(fixture.nativeElement.querySelectorAll('#bmcf-type-field .bmcf-type-option')).map(
        (el: any) => el.textContent.trim()
      );
      expect(labels).toEqual(RESULT_TYPES_BY_LEVEL[4].map(t => t.label));

      component.onLevelSelected(3);
      fixture.detectChanges();
      expect(radios()).toHaveLength(3);
    });

    it('R-1.1: clicking a radio selects the type and clears the missing "Result type"', () => {
      component.onLevelSelected(4);
      fixture.detectChanges();
      const eight = radios()[RESULT_TYPES_BY_LEVEL[4].findIndex(t => t.id === 8)];
      eight.click();
      fixture.detectChanges();
      expect(component.resultTypeId()).toBe(8);
      expect(radios().find(r => r.checked)).toBe(eight);
      expect(component.missingFields()).not.toContain(MISSING.resultType);
    });

    it('R-1.1 (BUT): no click-outside overlay element exists at any point', () => {
      const overlay = () => fixture.nativeElement.querySelector('.bmcf-dropdown-overlay');
      expect(overlay()).toBeNull();
      component.onLevelSelected(4);
      fixture.detectChanges();
      expect(overlay()).toBeNull();
      radios()[0]?.click();
      fixture.detectChanges();
      expect(overlay()).toBeNull();
    });

    it('R-1.2: switching level clears the type and renders unchecked radios', () => {
      component.onLevelSelected(4);
      fixture.detectChanges();
      radios()[0]?.click();
      fixture.detectChanges();
      component.onLevelSelected(3);
      fixture.detectChanges();
      expect(component.resultTypeId()).toBeNull();
      expect(radios()).toHaveLength(3);
      expect(radios().every(r => !r.checked)).toBe(true);
    });

    it('R-1.3: focusFirstMissingField focuses the first radio when no type is selected', () => {
      component.onLevelSelected(4);
      fixture.detectChanges();
      component.focusFirstMissingField();
      expect(document.activeElement).toBe(radios()[0]);
    });

    it('R-3: create payload is unchanged after picking a type through the radio group', fakeAsync(() => {
      const spy = jest.spyOn(component.create, 'emit');
      component.onLevelSelected(4);
      fixture.detectChanges();
      radios()[RESULT_TYPES_BY_LEVEL[4].findIndex(t => t.id === 8)]?.click();
      component.onTitleInput('Valid bilateral title');
      completeTitleGate();
      component.onCreateClick();
      expect(spy).toHaveBeenCalledWith({ levelId: 4, typeId: 8, title: 'Valid bilateral title' });
    }));
  });

  // @akili-spec bugfix/bilateral-result-type-dropdown-clip — /akili-test suite: covers what the T-1
  // red→green specs above do not (footer click path, a11y semantics, no-popup constraint, state → DOM
  // binding, title/KP reveal). Layout/clipping is proven in the browser (T-2), not here.
  describe('Result Type radio group — test suite (ITSM-1533)', () => {
    const typeField = (): HTMLFieldSetElement => fixture.nativeElement.querySelector('#bmcf-type-field');
    const radios = () =>
      Array.from(typeField().querySelectorAll('input[type="radio"]')) as HTMLInputElement[];
    const selectLevel = (levelId: number) => {
      component.onLevelSelected(levelId);
      fixture.detectChanges();
    };

    it('R-1.3: clicking the footer "field left" button focuses the first type radio', () => {
      selectLevel(4);
      const footerButton: HTMLButtonElement = fixture.nativeElement.querySelector(
        '[data-testid="missing-fields-button"]'
      );
      expect(footerButton).not.toBeNull();
      footerButton.click();
      fixture.detectChanges();
      expect(document.activeElement).toBe(radios()[0]);
    });

    it('R-1.3: once a type is chosen, the footer jump targets the title, not the type group', () => {
      selectLevel(4);
      radios()[0].click();
      fixture.detectChanges();
      component.focusFirstMissingField();
      expect(radios()).not.toContain(document.activeElement);
      expect((document.activeElement as HTMLElement)?.id).toBe('bmcf-title-input');
    });

    it('R-2: exposes a fieldset whose legend reads "Result Type *"', () => {
      selectLevel(3);
      expect(typeField().tagName).toBe('FIELDSET');
      const legend = typeField().querySelector('legend');
      expect(legend?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Result Type *');
    });

    it('R-2: every radio has a programmatic label equal to its type and all share one name', () => {
      selectLevel(4);
      const expected = RESULT_TYPES_BY_LEVEL[4];
      expect(radios()).toHaveLength(expected.length);
      radios().forEach((radio, i) => {
        expect(radio.closest('label')?.textContent?.trim()).toBe(expected[i].label);
        expect(radio.name).toBe('bmcf-result-type');
        expect(Number(radio.value)).toBe(expected[i].id);
      });
    });

    it('R-2: the selected state follows component state (only one checked, selected style on it)', () => {
      selectLevel(4);
      component.onTypeSelected(7);
      fixture.detectChanges();
      const checked = radios().filter(r => r.checked);
      expect(checked).toHaveLength(1);
      expect(Number(checked[0].value)).toBe(7);
      const selectedLabels = typeField().querySelectorAll('.bmcf-type-option--selected');
      expect(selectedLabels).toHaveLength(1);
      expect(selectedLabels[0]).toBe(checked[0].closest('label'));
    });

    it('R-1.1 (BUT): the type field contains no popup trigger, listbox or dropdown', () => {
      selectLevel(4);
      expect(typeField().querySelector('button')).toBeNull();
      expect(typeField().querySelector('[aria-haspopup], [role="listbox"], [role="option"]')).toBeNull();
      expect(fixture.nativeElement.querySelector('.bmcf-select, .bmcf-dropdown, .bmcf-dropdown-overlay')).toBeNull();
    });

    it('R-1.1 (AND IT MUST): Outcome types are selectable by click just like Output', () => {
      selectLevel(3);
      const outcome = RESULT_TYPES_BY_LEVEL[3];
      const last = radios()[outcome.length - 1];
      last.click();
      fixture.detectChanges();
      expect(component.resultTypeId()).toBe(outcome[outcome.length - 1].id);
      expect(component.missingFields()).not.toContain(MISSING.resultType);
    });

    it('R-3: the title field appears only after a type is picked through the radio group', () => {
      selectLevel(4);
      const titleField = () => fixture.nativeElement.querySelector('[data-testid="field-title"]');
      expect(titleField()).toBeNull();
      radios()[RESULT_TYPES_BY_LEVEL[4].findIndex(t => t.id === 8)].click();
      fixture.detectChanges();
      expect(titleField()).not.toBeNull();
    });

    it('R-3: picking Knowledge Product through the radio group reveals the KP section', () => {
      selectLevel(4);
      const kp = () => fixture.nativeElement.querySelector('[data-testid="kp-section"]');
      expect(kp()).toBeNull();
      radios()[RESULT_TYPES_BY_LEVEL[4].findIndex(t => t.id === 6)].click();
      fixture.detectChanges();
      expect(kp()).not.toBeNull();
      expect(component.missingFields()).not.toContain(MISSING.resultType);
    });
  });
});

// RNB-2 (P2-3941, PO decision option A): like the AI flow, the manual form refuses to create for a
// centre the user is not assigned to. Own describe because the gate is cached per component instance.
describe('BilateralManualCreateFormComponent — centre membership gate (RNB-2)', () => {
  async function build(isAdmin: boolean, centers: { center_id: string; center_acronym: string }[]) {
    const api = makeApiMock();
    api.rolesSE = { isAdmin, rolesVersion: 0, getMyCenters: jest.fn().mockReturnValue(centers) } as any;
    await TestBed.configureTestingModule({
      imports: [BilateralManualCreateFormComponent],
      providers: [
        WordCounterService,
        { provide: ApiService, useValue: api },
        { provide: PhasesService, useValue: { phases: { reporting: [{ id: 9, phase_name: '2025' }] } } }
      ]
    })
      .overrideComponent(BilateralManualCreateFormComponent, {
        remove: { imports: [KpCgspaceBrowseComponent] },
        add: { imports: [KpCgspaceBrowseStubComponent] }
      })
      .compileComponents();
    const fixture = TestBed.createComponent(BilateralManualCreateFormComponent);
    TestBed.inject(BilateralContextService).setCenter('IFPRI', 'IFPRI', 'CENTER-07');
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  // The title gate is debounced (500 ms); wait it out for real, the fixture is built outside fakeAsync.
  async function fill(component: BilateralManualCreateFormComponent, fixture: ComponentFixture<unknown>) {
    component.onLevelSelected(4);
    component.onTypeSelected(8);
    component.onTitleInput('Valid bilateral title');
    await new Promise(resolve => setTimeout(resolve, 600));
    fixture.detectChanges();
  }

  it('lets a member of the centre create', async () => {
    const { fixture, component } = await build(false, [{ center_id: 'CENTER-07', center_acronym: 'IFPRI' }]);
    const spy = jest.spyOn(component.create, 'emit');
    await fill(component, fixture);
    expect(component.canCreate()).toBe(true);
    component.onCreateClick();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('lets an admin create', async () => {
    const { fixture, component } = await build(true, []);
    await fill(component, fixture);
    expect(component.canCreate()).toBe(true);
  });

  it('refuses a user with no centre: cannot create and emits nothing', async () => {
    const { fixture, component } = await build(false, []);
    const spy = jest.spyOn(component.create, 'emit');
    await fill(component, fixture);
    expect(component.isCenterAllowed()).toBe(false);
    expect(component.canCreate()).toBe(false);
    component.onCreateClick();
    expect(spy).not.toHaveBeenCalled();
  });

  it('refuses a member of ANOTHER centre', async () => {
    const { fixture, component } = await build(false, [{ center_id: 'CENTER-99', center_acronym: 'IRRI' }]);
    const spy = jest.spyOn(component.create, 'emit');
    await fill(component, fixture);
    expect(component.canCreate()).toBe(false);
    component.onCreateClick();
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('resolveLegacyTypeForDepthSearch', () => {
  it('maps bilateral result types to legacy buckets', () => {
    expect(resolveLegacyTypeForDepthSearch(1)).toBe('Policy');
    expect(resolveLegacyTypeForDepthSearch(7)).toBe('Innovation');
    expect(resolveLegacyTypeForDepthSearch(4)).toBe('OICR');
    expect(resolveLegacyTypeForDepthSearch(8)).toBe('OICR');
    expect(resolveLegacyTypeForDepthSearch(6)).toBe('');
  });
});
