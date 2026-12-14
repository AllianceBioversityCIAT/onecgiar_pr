import { NO_ERRORS_SCHEMA, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { QA_SP_GENERIC_ERROR, QA_SP_RELOAD_MESSAGE_TYPE, QualityAssuranceComponent, resolveQaSpEmbed } from './quality-assurance.component';
import { ApiService } from '../../shared/services/api/api.service';
import { ResultLevelService } from '../results/pages/result-creator/services/result-level.service';
import { QualityAssuranceService } from './quality-assurance.service';
import { environment } from '../../../environments/environment';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { CustomFieldsModule } from '../../custom-fields/custom-fields.module';
import { RolesService } from '../../shared/services/global/roles.service';

/**
 * P2-3911 — Science Program view of the new QA. The environment file is per-environment and
 * gitignored, so assertions are built from `environment.qaUrl` instead of a hardcoded host.
 */
describe('QualityAssuranceComponent (P2-3911 SP link)', () => {
  let component: QualityAssuranceComponent;
  let fixture: ComponentFixture<QualityAssuranceComponent>;
  let codeCounter: number;
  let getQaSpLink: jest.Mock;
  let apiMock: any;

  const qaOrigin = new URL(environment.qaUrl).origin;
  const initiatives = [
    { official_code: 'SP01', initiative_id: 1, full_name: 'Program 1' },
    { official_code: 'SP02', initiative_id: 2, full_name: 'Program 2' }
  ];

  // Real DomSanitizer: the wrapped value is what Angular binds to the iframe.
  const lastUrl = () => (component.sanitizedUrl() as any)?.changingThisBreaksApplicationSecurity as string;
  const postFromQa = (origin = qaOrigin, data: any = { type: QA_SP_RELOAD_MESSAGE_TYPE, reason: 'code_invalid' }) =>
    component.handleQaMessage(new MessageEvent('message', { origin, data }));

  beforeEach(async () => {
    codeCounter = 0;
    getQaSpLink = jest.fn(() => {
      codeCounter += 1;
      return of({ response: { code: `code+${codeCounter}/=`, expiresAt: '2026-11-17T12:01:00Z' } });
    });
    apiMock = {
      rolesSE: {
        isAdmin: false,
        validateReadOnly: jest.fn(),
        roles: {
          initiative: [
            { role_id: 6, initiative_id: 1 },
            { role_id: 6, initiative_id: 2 }
          ]
        },
        rolesVersion: 0
      },
      dataControlSE: {
        myInitiativesListReportingByPortfolio: initiatives,
        detailSectionTitle: jest.fn(),
        getCurrentPhases: () => of({ response: [] }),
        reportingCurrentPhase: { portfolioAcronym: 'P25' },
        show_qa_full_screen: false
      },
      resultsSE: {
        GET_AllInitiatives: jest.fn(() => of({ response: initiatives })),
        GET_QaSpLink: getQaSpLink,
        GET_ClarisaQaToken: jest.fn(() => of({ response: { token: 'legacy-token' } }))
      }
    };

    await TestBed.configureTestingModule({
      declarations: [QualityAssuranceComponent],
      providers: [
        { provide: ApiService, useValue: apiMock },
        { provide: QualityAssuranceService, useValue: {} },
        { provide: ResultLevelService, useValue: {} }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(QualityAssuranceComponent);
    component = fixture.componentInstance;
    // The environment file is per-environment and gitignored: never depend on its qaSpEmbed value.
    component.qaSpEmbed = 'new';
  });

  afterEach(() => {
    fixture.destroy();
    jest.restoreAllMocks();
  });

  describe('code per load', () => {
    it('asks for a code on first load and points the iframe at {qaUrl}/sp?code=…', () => {
      component.ngOnInit();

      expect(getQaSpLink).toHaveBeenCalledWith('SP01');
      expect(lastUrl()).toBe(`${environment.qaUrl.replace(/\/+$/, '')}/sp?code=${encodeURIComponent('code+1/=')}`);
      expect(lastUrl()).not.toMatch(/[^:]\/\/sp\?/);
      expect(component.showIframe()).toBe(true);
    });

    it('asks for a NEW code every time the program changes', () => {
      component.ngOnInit();
      component.selectOptionEvent('SP02');
      component.selectOptionEvent('SP01');

      expect(getQaSpLink.mock.calls.map(c => c[0])).toEqual(['SP01', 'SP02', 'SP01']);
      expect(lastUrl()).toContain(encodeURIComponent('code+3/='));
    });

    it('admin sees all programs and gets a code for the first one', () => {
      apiMock.rolesSE.isAdmin = true;

      component.ngOnInit();

      expect(apiMock.resultsSE.GET_AllInitiatives).toHaveBeenCalledWith('P25');
      expect(component.allInitiatives).toEqual(initiatives);
      expect(getQaSpLink).toHaveBeenCalledWith('SP01');
    });

    it('drops a pending request when the user switches program', () => {
      const pending = new Subject<any>();
      getQaSpLink.mockReturnValueOnce(pending.asObservable());
      component.selectOptionEvent('SP01');
      component.selectOptionEvent('SP02');

      pending.next({ response: { code: 'stale', expiresAt: 'x' } });

      expect(lastUrl()).not.toContain('stale');
      expect(lastUrl()).toContain(encodeURIComponent('code+1/='));
    });

    it('does not ask for a code without a program', () => {
      apiMock.dataControlSE.myInitiativesListReportingByPortfolio = [];
      component.ngOnInit();

      expect(getQaSpLink).not.toHaveBeenCalled();
      expect(component.showIframe()).toBe(false);
    });
  });

  describe('errors from the back', () => {
    it.each([
      ['This program is not in QA yet', 404],
      ['Quality Assurance is not available right now', 503],
      ['You do not have access to Quality Assurance for this program', 403]
    ])('shows "%s" and a Reload button', (message, status) => {
      getQaSpLink.mockReturnValueOnce(throwError(() => ({ status, error: { message } })));

      component.selectOptionEvent('SP01');

      expect(component.errorMessage()).toBe(message);
      expect(component.showReloadButton()).toBe(true);
      expect(component.showIframe()).toBe(false);
    });

    it('falls back to a generic message', () => {
      getQaSpLink.mockReturnValueOnce(throwError(() => ({ status: 0 })));

      component.selectOptionEvent('SP01');

      expect(component.errorMessage()).toBe(QA_SP_GENERIC_ERROR);
    });

    it('Reload asks for a new code and clears the error', () => {
      getQaSpLink.mockReturnValueOnce(throwError(() => ({ status: 502 })));
      component.selectOptionEvent('SP01');

      component.reload();

      expect(getQaSpLink).toHaveBeenCalledTimes(2);
      expect(component.errorMessage()).toBeNull();
      expect(component.showReloadButton()).toBe(false);
      expect(component.showIframe()).toBe(true);
    });
  });

  describe('qa-sp:reload-required', () => {
    beforeEach(() => component.ngOnInit());

    it('ignores messages from another origin', () => {
      postFromQa('https://evil.example.com');

      expect(getQaSpLink).toHaveBeenCalledTimes(1);
      expect(component.showReloadButton()).toBe(false);
    });

    it('ignores other message types from the QA origin', () => {
      postFromQa(qaOrigin, { type: 'something-else' });

      expect(getQaSpLink).toHaveBeenCalledTimes(1);
    });

    it('reloads once with a new code, then shows the Reload button (no loop)', () => {
      postFromQa();
      expect(getQaSpLink).toHaveBeenCalledTimes(2);
      expect(component.showReloadButton()).toBe(false);

      postFromQa();
      postFromQa();
      expect(getQaSpLink).toHaveBeenCalledTimes(2);
      expect(component.showReloadButton()).toBe(true);
    });

    it('a user action (Reload) re-arms the single automatic reload', () => {
      postFromQa();
      postFromQa();
      component.reload();
      expect(getQaSpLink).toHaveBeenCalledTimes(3);

      postFromQa();
      expect(getQaSpLink).toHaveBeenCalledTimes(4);
    });

    it('listens on window while alive and stops on destroy', () => {
      window.dispatchEvent(new MessageEvent('message', { origin: qaOrigin, data: { type: QA_SP_RELOAD_MESSAGE_TYPE } }));
      expect(getQaSpLink).toHaveBeenCalledTimes(2);

      component.ngOnDestroy();
      window.dispatchEvent(new MessageEvent('message', { origin: qaOrigin, data: { type: QA_SP_RELOAD_MESSAGE_TYPE } }));
      expect(getQaSpLink).toHaveBeenCalledTimes(2);
    });
  });

  describe('template', () => {
    it('renders the iframe with title "Quality Assurance" and no sandbox', () => {
      fixture.detectChanges();

      const iframe: HTMLIFrameElement = fixture.nativeElement.querySelector('iframe');
      expect(iframe).toBeTruthy();
      expect(iframe.getAttribute('title')).toBe('Quality Assurance');
      expect(iframe.hasAttribute('sandbox')).toBe(false);
    });

    it('renders the back error message', () => {
      getQaSpLink.mockReturnValue(throwError(() => ({ status: 404, error: { message: 'This program is not in QA yet' } })));
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('This program is not in QA yet');
      expect(fixture.nativeElement.querySelector('app-pr-button.qa_reload')).toBeTruthy();
    });
  });

  it('never builds //sp when qaUrl has a trailing slash', () => {
    component.qaUrl = 'https://qa.example.test';
    component.selectOptionEvent('SP01');
    expect(lastUrl()).toBe(`https://qa.example.test/sp?code=${encodeURIComponent('code+1/=')}`);
  });

  describe("qaSpEmbed switch ('new' in TEST, 'legacy' in PROD)", () => {
    it.each([
      ['new', 'new'],
      ['legacy', 'legacy'],
      [undefined, 'legacy'],
      ['NEW', 'legacy'],
      [true, 'legacy']
    ])('resolves %p to %p (only an explicit "new" switches)', (value, expected) => {
      expect(resolveQaSpEmbed(value)).toBe(expected);
    });

    describe("'legacy'", () => {
      beforeEach(() => {
        component.qaSpEmbed = 'legacy';
      });

      it('uses the CLARISA token and the old /crp URL, never the new code route', () => {
        component.ngOnInit();

        expect(apiMock.resultsSE.GET_ClarisaQaToken).toHaveBeenCalledWith('SP01');
        expect(getQaSpLink).not.toHaveBeenCalled();
        expect(lastUrl()).toBe(`${environment.qaUrl}/crp?crp_id=SP01&token=legacy-token`);
        expect(component.showIframe()).toBe(true);
      });

      it('asks for a new token on program change', () => {
        component.ngOnInit();
        component.selectOptionEvent('SP02');

        expect(apiMock.resultsSE.GET_ClarisaQaToken.mock.calls.map(c => c[0])).toEqual(['SP01', 'SP02']);
        expect(lastUrl()).toContain('crp_id=SP02');
      });

      it('ignores qa-sp:reload-required messages', () => {
        component.ngOnInit();
        postFromQa();

        expect(apiMock.resultsSE.GET_ClarisaQaToken).toHaveBeenCalledTimes(1);
        expect(component.showReloadButton()).toBe(false);
      });

      it('shows the generic error when the token does not come back', () => {
        apiMock.resultsSE.GET_ClarisaQaToken.mockReturnValueOnce(throwError(() => ({ status: 500 })));
        component.selectOptionEvent('SP01');

        expect(component.errorMessage()).toBe(QA_SP_GENERIC_ERROR);
        expect(component.showIframe()).toBe(false);
      });

      it('shows the generic error when the token is empty', () => {
        apiMock.resultsSE.GET_ClarisaQaToken.mockReturnValueOnce(of({ response: { token: null } }));
        component.selectOptionEvent('SP01');

        expect(component.errorMessage()).toBe(QA_SP_GENERIC_ERROR);
      });
    });
  });

  it('originOf returns null for an invalid URL', () => {
    expect(QualityAssuranceComponent.originOf('not a url')).toBeNull();
  });

  describe('full-screen button placement (P2-3911)', () => {
    const el = () => fixture.nativeElement as HTMLElement;

    it("'new': renders the button in its own bar above the iframe, not over it", () => {
      fixture.detectChanges();

      const bar = el().querySelector('.qa_toolbar');
      const button = bar?.querySelector('button.expand_icon') as HTMLButtonElement;
      const iframe = el().querySelector('iframe.embedded');
      expect(button).toBeTruthy();
      expect(button.type).toBe('button');
      expect(button.getAttribute('aria-label')).toBe('Open Quality Assurance in full screen');
      expect(button.getAttribute('title')).toBe('Open Quality Assurance in full screen');
      expect(button.getAttribute('aria-pressed')).toBe('false');
      // The bar precedes the iframe in the flow instead of being positioned on top of it.
      expect(bar.compareDocumentPosition(iframe) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(bar.contains(iframe)).toBe(false);
    });

    it("'new': toggles full screen and swaps the accessible label", () => {
      fixture.detectChanges();
      (el().querySelector('.qa_toolbar button') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(apiMock.dataControlSE.show_qa_full_screen).toBe(true);
      expect(el().querySelector('.iframe_container').classList).toContain('expand');
      const button = el().querySelector('.qa_toolbar button');
      expect(button.getAttribute('aria-label')).toBe('Exit full screen');
      expect(button.getAttribute('aria-pressed')).toBe('true');
      expect(button.textContent).toContain('Minimize');
    });

    it("'legacy': keeps the floating button and no toolbar", () => {
      component.qaSpEmbed = 'legacy';
      fixture.detectChanges();

      expect(el().querySelector('.qa_toolbar')).toBeNull();
      expect(el().querySelector('div.expand_icon')).toBeTruthy();
      expect(el().querySelector('.iframe_container').classList).not.toContain('iframe_container_new');
    });
  });
});

/**
 * QSE-FR-1.S1 — the REAL `app-pr-select` (CustomFieldsModule), not a stub: the bug was the select
 * rendering its read-only text branch for non-admins because the global `RolesService.readOnly` is
 * true. A stub cannot see that. Template tags other than the select are still ignored.
 */
describe('QualityAssuranceComponent (QSE select editability, real app-pr-select)', () => {
  let fixture: ComponentFixture<QualityAssuranceComponent>;

  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    const initiatives = [{ official_code: 'SP01', initiative_id: 1, full_name: 'Program 1' }];
    const apiMock = {
      rolesSE: {
        isAdmin: false,
        validateReadOnly: jest.fn(),
        roles: { initiative: [{ role_id: 6, initiative_id: 1 }] },
        rolesVersion: 0
      },
      dataControlSE: {
        myInitiativesListReportingByPortfolio: initiatives,
        detailSectionTitle: jest.fn(),
        getCurrentPhases: () => of({ response: [] }),
        reportingCurrentPhase: { portfolioAcronym: 'P25' },
        show_qa_full_screen: false
      },
      resultsSE: {
        GET_AllInitiatives: jest.fn(() => of({ response: initiatives })),
        GET_QaSpLink: jest.fn(() => of({ response: { code: 'c', expiresAt: 'x' } })),
        GET_ClarisaQaToken: jest.fn(() => of({ response: { token: 't' } }))
      }
    };

    await TestBed.configureTestingModule({
      declarations: [QualityAssuranceComponent],
      imports: [HttpClientTestingModule, CustomFieldsModule],
      providers: [
        { provide: ApiService, useValue: apiMock },
        { provide: QualityAssuranceService, useValue: {} },
        { provide: ResultLevelService, useValue: {} }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    // The global lock a non-admin gets from `validateReadOnly` (`readOnly = role_id != 1`).
    TestBed.inject(RolesService).readOnly = true;

    fixture = TestBed.createComponent(QualityAssuranceComponent);
    fixture.componentInstance.qaSpEmbed = 'new';
  });

  afterEach(() => fixture.destroy());

  it.each(['new', 'legacy'] as const)("renders the interactive dropdown for a read-only non-admin in '%s' mode, not the read-only text", mode => {
    fixture.componentInstance.qaSpEmbed = mode;
    fixture.detectChanges();

    expect(el().querySelector('app-pr-select .custom_select')).not.toBeNull();
    expect(el().querySelector('app-pr-select .text-secondary-400')).toBeNull();
  });
});

/**
 * QSE-FR-1.S2 / QSE-FR-2 — options and selection. Roles and the program list are the fixtures; the
 * mixed role ids, the mixed id types (string in roles, number in the list) and the duplicate rows are
 * deliberate: a fixture on which the filter, the numeric compare or the dedupe could be dropped
 * unnoticed would prove nothing.
 */
describe('QualityAssuranceComponent (QSE entity options)', () => {
  const GUEST = 2;
  const MEMBER = 6;
  let fixture: ComponentFixture<QualityAssuranceComponent>;
  let component: QualityAssuranceComponent;
  let getQaSpLink: jest.Mock;
  let apiMock: any;
  let rolesVersion: WritableSignal<number>;
  let codeCounter: number;

  const programs = [
    { official_code: 'SP01', initiative_id: 1, full_name: 'Program 1' },
    { official_code: 'SP02', initiative_id: 2, full_name: 'Program 2' },
    { official_code: 'SP06', initiative_id: 6, full_name: 'Program 6' },
    { official_code: 'SP09', initiative_id: 9, full_name: 'Program 9' }
  ];
  const el = () => fixture.nativeElement as HTMLElement;
  const codes = () => component.entityOptions().map(o => o.official_code);
  const setRoles = (initiative: any[] | undefined) => (apiMock.rolesSE.roles = initiative ? { initiative } : {});
  const bumpRoles = () => {
    rolesVersion.update(v => v + 1);
    fixture.detectChanges();
  };
  const lastUrl = () => (component.sanitizedUrl() as any)?.changingThisBreaksApplicationSecurity as string;
  const placeholder = () => el().querySelector('app-no-data-text[title="Select an Initiative to display the content"]');
  const fourProgramRoles = [
    { role_id: 3, initiative_id: '1' },
    { role_id: 4, initiative_id: 2 },
    { role_id: 5, initiative_id: '6' },
    { role_id: 6, initiative_id: 9 }
  ];

  beforeEach(async () => {
    codeCounter = 0;
    rolesVersion = signal(0);
    getQaSpLink = jest.fn(() => {
      codeCounter += 1;
      return of({ response: { code: `code${codeCounter}`, expiresAt: 'x' } });
    });
    apiMock = {
      rolesSE: {
        isAdmin: false,
        validateReadOnly: jest.fn(),
        roles: { initiative: fourProgramRoles },
        get rolesVersion() {
          return rolesVersion();
        }
      },
      dataControlSE: {
        myInitiativesListReportingByPortfolio: programs,
        detailSectionTitle: jest.fn(),
        getCurrentPhases: () => of({ response: [] }),
        reportingCurrentPhase: { portfolioAcronym: 'P25' },
        show_qa_full_screen: false
      },
      resultsSE: {
        GET_AllInitiatives: jest.fn(() => of({ response: programs })),
        GET_QaSpLink: getQaSpLink,
        GET_ClarisaQaToken: jest.fn(() => of({ response: { token: 't' } }))
      }
    };

    await TestBed.configureTestingModule({
      declarations: [QualityAssuranceComponent],
      providers: [
        { provide: ApiService, useValue: apiMock },
        { provide: QualityAssuranceService, useValue: {} },
        { provide: ResultLevelService, useValue: {} }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(QualityAssuranceComponent);
    component = fixture.componentInstance;
    component.qaSpEmbed = 'new';
  });

  afterEach(() => fixture.destroy());

  it('S1: four program roles list four programs, select SP01 and ask for one code', () => {
    fixture.detectChanges();

    expect(codes()).toEqual(['SP01', 'SP02', 'SP06', 'SP09']);
    expect(component.official_code).toBe('SP01');
    expect(getQaSpLink.mock.calls).toEqual([['SP01']]);
  });

  it('S2: a Guest-only program is not listed', () => {
    setRoles([
      { role_id: MEMBER, initiative_id: 1 },
      { role_id: GUEST, initiative_id: 2 },
      { role_id: 3, initiative_id: 6 }
    ]);
    fixture.detectChanges();

    expect(codes()).toEqual(['SP01', 'SP06']);
  });

  it('S2: one program role lists and auto-selects exactly that program', () => {
    setRoles([{ role_id: 3, initiative_id: 6 }]);
    fixture.detectChanges();

    expect(codes()).toEqual(['SP06']);
    expect(component.official_code).toBe('SP06');
    expect(getQaSpLink.mock.calls).toEqual([['SP06']]);
  });

  it('S3: no program role yet lists nothing, asks for no code, shows the placeholder, and fills when the roles arrive', () => {
    setRoles(undefined);
    fixture.detectChanges();

    expect(component.entityOptions()).toEqual([]);
    expect(getQaSpLink).not.toHaveBeenCalled();
    expect(placeholder()).not.toBeNull();
    expect(el().querySelector('.iframe_container')).toBeNull();

    // Roles arrive AFTER the first render (cache first, server later): no reload, no observer fire.
    setRoles([
      { role_id: MEMBER, initiative_id: 1 },
      { role_id: MEMBER, initiative_id: 2 }
    ]);
    bumpRoles();

    expect(codes()).toEqual(['SP01', 'SP02']);
    expect(component.official_code).toBe('SP01');
    expect(getQaSpLink.mock.calls).toEqual([['SP01']]);
    expect(el().querySelector('.iframe_container')).not.toBeNull();
  });

  it('S4: an admin gets the GET_AllInitiatives list, whatever the roles say, and allInitiatives is kept', () => {
    apiMock.rolesSE.isAdmin = true;
    setRoles(undefined);
    fixture.detectChanges();

    expect(apiMock.resultsSE.GET_AllInitiatives).toHaveBeenCalledWith('P25');
    expect(component.entityOptions()).toEqual(programs);
    expect(component.allInitiatives).toEqual(programs);
    expect(getQaSpLink.mock.calls).toEqual([['SP01']]);
  });

  it('S5: legacy lists a Guest program too and asks for no new-QA code', () => {
    component.qaSpEmbed = 'legacy';
    setRoles([
      { role_id: MEMBER, initiative_id: 1 },
      { role_id: GUEST, initiative_id: 2 }
    ]);
    fixture.detectChanges();

    expect(codes()).toEqual(['SP01', 'SP02', 'SP06', 'SP09']);
    expect(getQaSpLink).not.toHaveBeenCalled();
    expect(apiMock.resultsSE.GET_ClarisaQaToken).toHaveBeenCalledWith('SP01');
  });

  it.each(['new', 'legacy'] as const)("S6 '%s': Guest and Member rows on one program list it once", mode => {
    component.qaSpEmbed = mode;
    apiMock.dataControlSE.myInitiativesListReportingByPortfolio = [programs[0], { ...programs[0] }, programs[1]];
    setRoles([
      { role_id: GUEST, initiative_id: 1 },
      { role_id: MEMBER, initiative_id: 1 },
      { role_id: MEMBER, initiative_id: 2 }
    ]);
    fixture.detectChanges();

    expect(codes()).toEqual(['SP01', 'SP02']);
  });

  describe('recompute (roles refreshed after the first render)', () => {
    it('keeps a still-valid selection and asks for no new code', () => {
      fixture.detectChanges();
      expect(getQaSpLink).toHaveBeenCalledTimes(1);

      setRoles([...fourProgramRoles, { role_id: MEMBER, initiative_id: 1 }]);
      bumpRoles();
      bumpRoles();

      expect(codes()).toEqual(['SP01', 'SP02', 'SP06', 'SP09']);
      expect(component.official_code).toBe('SP01');
      expect(getQaSpLink).toHaveBeenCalledTimes(1);
    });

    it('selects the first remaining program when the selected one is dropped', () => {
      fixture.detectChanges();

      setRoles([
        { role_id: MEMBER, initiative_id: 2 },
        { role_id: MEMBER, initiative_id: 9 }
      ]);
      bumpRoles();

      expect(codes()).toEqual(['SP02', 'SP09']);
      expect(component.official_code).toBe('SP02');
      expect(getQaSpLink.mock.calls.map(c => c[0])).toEqual(['SP01', 'SP02']);
    });

    it('clears the selection when no program is left: iframe hidden, no code requested', () => {
      fixture.detectChanges();
      expect(el().querySelector('.iframe_container')).not.toBeNull();

      setRoles(undefined);
      bumpRoles();

      expect(component.entityOptions()).toEqual([]);
      expect(component.official_code).toBeNull();
      expect(component.showIframe()).toBe(false);
      expect(el().querySelector('.iframe_container')).toBeNull();
      expect(placeholder()).not.toBeNull();
      expect(getQaSpLink).toHaveBeenCalledTimes(1);
    });

    it('drops the pending code request when no program is left', () => {
      const pending = new Subject<any>();
      getQaSpLink.mockReturnValueOnce(pending.asObservable());
      fixture.detectChanges();
      expect(pending.observed).toBe(true);

      setRoles(undefined);
      bumpRoles();
      pending.next({ response: { code: 'stale', expiresAt: 'x' } });

      expect(pending.observed).toBe(false);
      expect(component.showIframe()).toBe(false);
      expect(lastUrl()).toBeUndefined();
    });
  });

  it('FR-1.S2: picking SP06 asks for SP06, and picking SP01 again gets a third, new code', () => {
    fixture.detectChanges();
    const first = lastUrl();

    component.selectOptionEvent('SP06');
    const second = lastUrl();
    component.selectOptionEvent('SP01');
    const third = lastUrl();

    expect(getQaSpLink.mock.calls.map(c => c[0])).toEqual(['SP01', 'SP06', 'SP01']);
    expect(second).toContain('code2');
    expect(third).toContain('code3');
    expect(new Set([first, second, third]).size).toBe(3);
  });
});
