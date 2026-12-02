import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import {
  ResultSectionsService,
  ROLE_CANNOT_SUBMIT_NOTICE,
  SECTIONS_INCOMPLETE_TOOLTIP,
  UNSUBMIT_CLARIFICATION_TOOLTIP
} from './result-sections.service';
import { DataControlService } from '../../../../../../shared/services/data-control.service';
import { FieldsManagerService } from '../../../../../../shared/services/fields-manager.service';
import { GreenChecksService } from '../../../../../../shared/services/global/green-checks.service';
import { RolesService } from '../../../../../../shared/services/global/roles.service';
import { AiReviewService } from '../../../../../../shared/services/api/ai-review.service';
import { ApiService } from '../../../../../../shared/services/api/api.service';
import { SubmissionModalService } from '../submission-modal/submission-modal.service';
import { UnsubmitModalService } from '../unsubmit-modal/unsubmit-modal.service';
import { QA_REVIEW_LOCK_REASON } from '../../../../../../shared/utils/qa-review-lock.util';

describe('ResultSectionsService', () => {
  let service: ResultSectionsService;
  let dataControl: any;
  let fieldsManager: any;
  let greenChecks: any;
  let roles: any;
  let aiReview: any;
  let api: any;
  let submissionModal: any;
  let unsubmitModal: any;

  const build = () => {
    TestBed.configureTestingModule({
      providers: [
        ResultSectionsService,
        { provide: DataControlService, useValue: dataControl },
        { provide: FieldsManagerService, useValue: fieldsManager },
        { provide: GreenChecksService, useValue: greenChecks },
        { provide: RolesService, useValue: roles },
        { provide: AiReviewService, useValue: aiReview },
        { provide: ApiService, useValue: api },
        { provide: SubmissionModalService, useValue: submissionModal },
        { provide: UnsubmitModalService, useValue: unsubmitModal }
      ]
    });
    service = TestBed.inject(ResultSectionsService);
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    dataControl = {
      currentResult: {
        result_code: '1234',
        result_type_name: 'Policy change',
        version_id: 7,
        result_type_id: 1,
        status_id: 1,
        status_name: 'Editing',
        initiative_id: 9
      },
      currentResultSignal: signal({ portfolio: 'P25' }),
      greenChecksString: signal('[]'),
      green_checks: [],
      myInitiativesList: [{ initiative_id: 9, role: 'Leader' }]
    };
    fieldsManager = { portfolioAcronym: signal('P25'), isP25: signal(true), isP22: signal(false) };
    greenChecks = { submit: true };
    roles = { isAdmin: false, readOnly: false };
    aiReview = { aiReviewButtonState: 'idle', onAIReviewClick: jest.fn() };
    api = { globalVariablesSE: { get: { in_qa: false } } };
    submissionModal = { showModal: false };
    unsubmitModal = { showModal: false };
  });

  describe('sections', () => {
    it('returns nothing until the portfolio resolves', () => {
      fieldsManager.portfolioAcronym = signal(undefined);
      build();

      expect(service.isLoading()).toBe(true);
      expect(service.sections()).toEqual([]);
    });

    it('drops the wildcard route and the sections of the other portfolio', () => {
      build();
      const sections = service.sections();

      expect(sections.length).toBeGreaterThan(0);
      expect(sections.some(s => s.path === '**')).toBe(false);
      expect(sections.some(s => s.portfolioAcronym === 'P22')).toBe(false);
    });

    // The mirror of the case above. Both guards in `sections` (result-sections.service.ts:66-67)
    // are symmetric, but the default fixture only ever exercises the P25 one, so a broken
    // `isP22() && portfolioAcronym === 'P25'` guard used to slip through: a P22 result would
    // have shown the P25-only "Contributors & partners" section on top of its own "Partners &
    // Contributors", i.e. the same section twice with different forms.
    it('drops the P25 sections when the open result is P22', () => {
      fieldsManager = { portfolioAcronym: signal('P22'), isP25: signal(false), isP22: signal(true) };
      dataControl.currentResultSignal = signal({ portfolio: 'P22' });
      build();
      const sections = service.sections();

      expect(sections.length).toBeGreaterThan(0);
      expect(sections.some(s => s.path === '**')).toBe(false);
      expect(sections.some(s => s.portfolioAcronym === 'P25')).toBe(false);
      // …and its own portfolio's sections are still there, so the guard filtered, not emptied.
      expect(sections.some(s => s.portfolioAcronym === 'P22')).toBe(true);
    });

    // Portfolio-neutral sections (no `portfolioAcronym`) must survive both guards — otherwise a
    // stricter filter would leave a portfolio with no General information at all.
    it('keeps the portfolio-neutral sections on both portfolios', () => {
      build();
      expect(service.sections().some(s => s.path === 'general-information')).toBe(true);

      TestBed.resetTestingModule();
      fieldsManager = { portfolioAcronym: signal('P22'), isP25: signal(false), isP22: signal(true) };
      build();
      expect(service.sections().some(s => s.path === 'general-information')).toBe(true);
    });

    it('attaches the green-check validation to the matching section', () => {
      build();
      const target = service.sections()[0];
      dataControl.green_checks = [{ section_name: target.path, validation: 1 }];
      dataControl.greenChecksString.set('changed');

      expect(service.sections().find(s => s.path === target.path)?.validation).toBe(1);
    });

    // The previous implementation wrote `validation` onto the shared routing objects, so a
    // completed section stayed green after switching to a different, empty result.
    it('does not leak one result validation into the next', () => {
      build();
      const target = service.sections()[0];
      dataControl.green_checks = [{ section_name: target.path, validation: 1 }];
      dataControl.greenChecksString.set('first');
      expect(service.sections().find(s => s.path === target.path)?.validation).toBe(1);

      dataControl.green_checks = [];
      dataControl.greenChecksString.set('second');
      expect(service.sections().find(s => s.path === target.path)?.validation).toBeFalsy();
    });
  });

  // IRD-T-2 · Impact level info (type 9, P25 only) is placed by array order in `resultDetailRouting`
  // (IRD-DD-1): no sort or special case in the service. Lists for the other combinations are the
  // pre-change behaviour, computed from the routing data before the entry was added.
  describe('impact level section order (IRD-T-2)', () => {
    const paths = () => service.sections().map(s => s.path);
    const setup = (portfolio: 'P22' | 'P25', typeId: number) => {
      dataControl.currentResult.result_type_id = typeId;
      fieldsManager = { portfolioAcronym: signal(portfolio), isP25: signal(portfolio === 'P25'), isP22: signal(portfolio === 'P22') };
      build();
    };

    it('lists exactly General, Contributors, Geo, Impact level info, Evidence for P25 type 9', () => {
      setup('P25', 9);
      expect(paths()).toEqual(['general-information', 'contributor-partners', 'geographic-location', 'impact-level-info', 'evidences']);
    });

    it('exposes the exact path impact-level-info', () => {
      setup('P25', 9);
      expect(service.sections().some(s => s.path === 'impact-level-info')).toBe(true);
    });

    it('does not list Impact level info for P25 type 1 and keeps its pre-change list', () => {
      setup('P25', 1);
      expect(paths()).toEqual(['general-information', 'contributor-partners', 'geographic-location', 'policy-change1-info', 'evidences']);
    });

    it('does not list Impact level info for P22 type 9 and keeps its pre-change list', () => {
      setup('P22', 9);
      expect(paths()).toEqual(['general-information', 'theory-of-change', 'partners', 'geographic-location', 'links-to-results', 'evidences']);
    });
  });

  describe('progress', () => {
    it('is 0% with no green checks', () => {
      build();

      expect(service.doneCount()).toBe(0);
      expect(service.progressWidth()).toBe('0%');
      expect(service.progressLabel()).toBe(`0 of ${service.totalCount()} sections complete`);
    });

    it('counts the validated sections and renders the width', () => {
      build();
      const all = service.sections().filter(s => s.underConstruction !== true);
      dataControl.green_checks = all.slice(0, 1).map(s => ({ section_name: s.path, validation: 1 }));
      dataControl.greenChecksString.set('one-done');

      expect(service.doneCount()).toBe(1);
      expect(service.progressWidth()).toBe(`${Math.round((1 / all.length) * 100)}%`);
    });

    it('excludes under-construction sections, which never get a check', () => {
      build();

      expect(service.totalCount()).toBe(service.sections().filter(s => s.underConstruction !== true).length);
    });
  });

  describe('identity', () => {
    it('exposes the open result code, type and status', () => {
      build();

      expect(service.resultCode()).toBe('1234');
      expect(service.resultTypeName()).toBe('Policy change');
      expect(service.statusLabel()).toBe('Editing');
      expect(service.statusFg()).toBe('var(--pr-status-in-progress-fg)');
      expect(service.statusBg()).toBe('var(--pr-status-in-progress-bg)');
    });

    describe('impact result type label (IRD-T-7)', () => {
      it('reads "Impact result" for a P25 type 9 result', () => {
        dataControl.currentResult.result_type_id = 9;
        dataControl.currentResult.result_type_name = 'Impact contribution';
        dataControl.isP25ImpactResultSignal = () => true;
        build();

        expect(service.resultTypeName()).toBe('Impact result');
      });

      it('keeps the DB name for a P22-P24 type 9 result', () => {
        dataControl.currentResult.result_type_id = 9;
        dataControl.currentResult.result_type_name = 'Impact contribution';
        dataControl.isP25ImpactResultSignal = () => false;
        build();

        expect(service.resultTypeName()).toBe('Impact contribution');
      });

      it('keeps the DB name for a non-9 type', () => {
        dataControl.isP25ImpactResultSignal = () => false;
        build();

        expect(service.resultTypeName()).toBe('Policy change');
      });
    });

    it('uses the in-qa pair for a quality assessed result', () => {
      dataControl.currentResult.status_id = 2;
      dataControl.currentResult.status_name = 'Quality Assessed';
      build();

      // P2-3553 — this expectation used to demand the APPROVED green, which is how the defect
      // survived: the rail said "quality assessed" in the colour the platform uses for "approved",
      // while the Results Center table one click away said cyan. The rail no longer owns a palette.
      expect(service.statusLabel()).toBe('Quality Assessed');
      expect(service.statusFg()).toBe('var(--pr-status-in-qa-fg)');
      expect(service.statusBg()).toBe('var(--pr-status-in-qa-bg)');
    });

    // The other half of the same defect: the rail's private map had no entry for `6` at all, so an
    // APPROVED bilateral result fell through to the grey "unknown status" fallback — the platform
    // telling a reporter nothing about a result it had actually approved. This asserts it is not
    // the fallback, so a future map that "forgets" a status cannot pass by looking neutral.
    it('uses the approved pair for an approved result, never the unknown-status fallback', () => {
      dataControl.currentResult.status_id = 6;
      dataControl.currentResult.status_name = 'Approved';
      build();

      expect(service.statusFg()).toBe('var(--pr-status-approved-fg)');
      expect(service.statusBg()).toBe('var(--pr-status-approved-bg)');
      expect(service.statusBg()).not.toBe('var(--pr-status-not-started-bg)');
    });

    // Pending review is what a bilateral result wears while its Science Program looks at it.
    it('uses the submitted pair for a pending review result', () => {
      dataControl.currentResult.status_id = 5;
      dataControl.currentResult.status_name = 'Pending Review';
      build();

      expect(service.statusFg()).toBe('var(--pr-status-submitted-fg)');
      expect(service.statusBg()).toBe('var(--pr-status-submitted-bg)');
    });

    it('falls back to the neutral pair on an unknown status', () => {
      dataControl.currentResult.status_id = 99;
      build();

      expect(service.statusFg()).toBe('var(--pr-status-not-started-fg)');
      expect(service.statusBg()).toBe('var(--pr-status-not-started-bg)');
    });

    it('falls back to the results API code when the loaded result has none', () => {
      dataControl.currentResult.result_code = '';
      dataControl.currentResult.result_type_name = '';
      api.resultsSE = { currentResultCode: 9006 };
      build();

      expect(service.resultCode()).toBe('9006');
      expect(service.resultTypeName()).toBe('');
    });
  });

  describe('links', () => {
    it('builds the section route from the open result code', () => {
      build();

      expect(service.sectionLink({ path: 'general-information' } as any)).toBe('/result/result-detail/1234/general-information');
      expect(service.sectionQueryParams()).toEqual({ phase: 7 });
    });

    it('omits the phase when the result has no version', () => {
      dataControl.currentResult.version_id = null;
      build();

      expect(service.sectionQueryParams()).toEqual({});
    });
  });

  describe('actions gating', () => {
    it('shows AI review for a draft result that is not a knowledge product', () => {
      build();

      expect(service.showAiReview).toBe(true);
      expect(service.aiReviewDisabled).toBe(false);
    });

    // Hotfix 16-Oct-2026: P2-2385 reached production before the AI service could evaluate
    // Knowledge Products, so KPs are hidden again behind `AiReviewService.knowledgeProductsEnabled`.
    it('hides AI review for knowledge products (type 6) while the AI service does not evaluate them', () => {
      dataControl.currentResult.result_type_id = 6;
      aiReview.knowledgeProductsEnabled = false;
      build();

      expect(service.showAiReview).toBe(false);
    });

    // The day the switch flips, the P2-2385 behaviour comes back without touching this gate.
    it('shows AI review for knowledge products once the switch is on', () => {
      dataControl.currentResult.result_type_id = 6;
      aiReview.knowledgeProductsEnabled = true;
      build();

      expect(service.showAiReview).toBe(true);
      expect(service.aiReviewDisabled).toBe(false);
    });

    // The gates that DID survive for a Knowledge Product. Without these two the change above could
    // be over-applied — e.g. by returning a constant `true` — and nothing would have caught it.
    it('still hides AI review for a read-only viewer of a knowledge product', () => {
      dataControl.currentResult.result_type_id = 6;
      aiReview.knowledgeProductsEnabled = true;
      roles.readOnly = true;
      build();

      expect(service.showAiReview).toBe(false);
    });

    it('still hides AI review for a knowledge product that left Editing', () => {
      dataControl.currentResult.result_type_id = 6;
      aiReview.knowledgeProductsEnabled = true;
      dataControl.currentResult.status_id = 3;
      build();

      expect(service.showAiReview).toBe(false);
    });

    // P2-3558: the AI review WRITES the result (title / description / short_title / DAC scores), so
    // it must obey `RolesService.readOnly` — the same lock that hides the save bar. `readOnly` is
    // what makes a CLOSED phase read-only (`current-result.service.ts:37-41`, `is_phase_open === 0`),
    // so this, and not a `phase_year` threshold, is the phase rule for the button. It is equally the
    // rule for a non-member, a discontinued result, an AVISA result and a closed platform.
    it('hides AI review while the result is read-only, even on a draft with every section complete', () => {
      roles.readOnly = true;
      build();

      expect(service.showAiReview).toBe(false);
      expect(service.aiReviewDisabled).toBe(true);
    });

    it('keeps AI review out of reach for a read-only admin-less viewer of a closed phase', () => {
      // `is_phase_open === 0` -> `readOnly = !isAdmin`; the result itself is still status_id 1.
      roles.readOnly = true;
      roles.isAdmin = false;
      build();

      expect(service.showAiReview).toBe(false);
    });

    it('still offers AI review to an admin, who keeps write access on a closed phase', () => {
      roles.readOnly = false;
      roles.isAdmin = true;
      build();

      expect(service.showAiReview).toBe(true);
      expect(service.aiReviewDisabled).toBe(false);
    });

    it('disables AI review and Submit while sections are missing, with the tooltip', () => {
      greenChecks.submit = false;
      build();

      expect(service.aiReviewDisabled).toBe(true);
      expect(service.submitDisabled).toBe(true);
      expect(service.incompleteTooltip).toBe(SECTIONS_INCOMPLETE_TOOLTIP);
    });

    it('has no tooltip once every section is complete', () => {
      build();

      expect(service.incompleteTooltip).toBe('');
    });

    it('disables Submit while the result is locked in QA', () => {
      dataControl.currentResult.inQA = true;
      api.globalVariablesSE.get.in_qa = true;
      build();

      expect(service.submitDisabled).toBe(true);
      expect(service.showInQaNotice).toBe(true);
    });

    it('hides Submit for a plain member of the initiative', () => {
      dataControl.myInitiativesList = [{ initiative_id: 9, role: 'Member' }];
      build();

      expect(service.showSubmit).toBe(false);
    });

    // --- P2-3691. QA reported "no Submit button exists for a 100% complete result" as a blocker,
    // reproduced on results 9352 / 9356 with an account that is a plain `Member` of SP10. The
    // button was never missing: the role gate above removed it, and the backend agrees
    // (`submissions.service.ts` submitFunction -> roles 1/3/4/5, `401` otherwise). What the rail
    // owed that user was a REASON, and these lock it in. ---

    it('explains why Submit is missing when the role gate is what removed it', () => {
      dataControl.myInitiativesList = [{ initiative_id: 9, role: 'Member' }];
      greenChecks.submit = true;
      build();

      expect(service.showSubmit).toBe(false);
      expect(service.showRoleCannotSubmitNotice).toBe(true);
      expect(ROLE_CANNOT_SUBMIT_NOTICE).toContain('Lead, Co-Lead or Coordinator');
    });

    it('explains it to someone who does not belong to the result entity at all', () => {
      dataControl.myInitiativesList = [{ initiative_id: 42, role: 'Leader' }];
      build();

      expect(service.showSubmit).toBe(false);
      expect(service.showRoleCannotSubmitNotice).toBe(true);
    });

    it('stays quiet for a user who CAN submit', () => {
      build();

      expect(service.showSubmit).toBe(true);
      expect(service.showRoleCannotSubmitNotice).toBe(false);
    });

    it('stays quiet for an admin who is not a member', () => {
      dataControl.myInitiativesList = [];
      roles.isAdmin = true;
      build();

      expect(service.showRoleCannotSubmitNotice).toBe(false);
    });

    it('stays quiet once the result has left Editing', () => {
      dataControl.currentResult.status_id = 3;
      dataControl.myInitiativesList = [{ initiative_id: 9, role: 'Member' }];
      build();

      expect(service.showRoleCannotSubmitNotice).toBe(false);
    });

    it('shows Submit to an admin even when not a member', () => {
      dataControl.myInitiativesList = [];
      roles.isAdmin = true;
      build();

      expect(service.showSubmit).toBe(true);
    });

    it('swaps Submit for Unsubmit once the result is submitted (status 3)', () => {
      dataControl.currentResult.status_id = 3;
      build();

      expect(service.showSubmit).toBe(false);
      expect(service.showUnsubmit).toBe(true);
      expect(service.unsubmitDisabled).toBe(false);
    });

    // --- P2-3434: the two rules the revamp dropped from Unsubmit (regressions of P2-328 / P2-383). ---

    it('hides Unsubmit from a plain member of the initiative', () => {
      dataControl.currentResult.status_id = 3;
      dataControl.myInitiativesList = [{ initiative_id: 9, role: 'Member' }];
      build();

      expect(service.showUnsubmit).toBe(false);
    });

    it('hides Unsubmit from a user who does not belong to the result initiative', () => {
      dataControl.currentResult.status_id = 3;
      dataControl.myInitiativesList = [{ initiative_id: 42, role: 'Leader' }];
      build();

      expect(service.showUnsubmit).toBe(false);
    });

    it('shows Unsubmit to an admin even when not a member', () => {
      dataControl.currentResult.status_id = 3;
      dataControl.myInitiativesList = [];
      roles.isAdmin = true;
      build();

      expect(service.showUnsubmit).toBe(true);
    });

    it('locks Unsubmit while the result is inside a QA process, and shows the notice', () => {
      dataControl.currentResult.status_id = 3;
      dataControl.currentResult.inQA = true;
      api.globalVariablesSE.get.in_qa = true;
      build();

      expect(service.showUnsubmit).toBe(true);
      expect(service.unsubmitDisabled).toBe(true);
      expect(service.showInQaNotice).toBe(true);
    });

    // P2-3912: same predicate as the server (in_qa = 1 and an open phase), independent of the
    // `in_qa` global variable, which prtest leaves off: there the button stayed enabled and the
    // server answered 409.
    it('locks Unsubmit when the result is In QA in an open phase, even with the in_qa global off', () => {
      dataControl.currentResult.status_id = 3;
      dataControl.currentResult.inQA = 1;
      dataControl.currentResult.is_phase_open = 1;
      api.globalVariablesSE.get.in_qa = false;
      build();

      expect(service.showUnsubmit).toBe(true);
      expect(service.unsubmitDisabled).toBe(true);
      expect(service.unsubmitTooltip).toBe(QA_REVIEW_LOCK_REASON);
      service.openUnsubmit();
      expect(unsubmitModal.showModal).toBe(false);
    });

    it('keeps Unsubmit enabled, with its usual tooltip, once QA released the result', () => {
      dataControl.currentResult.status_id = 3;
      dataControl.currentResult.inQA = 0;
      dataControl.currentResult.is_phase_open = 1;
      build();

      expect(service.unsubmitDisabled).toBe(false);
      expect(service.unsubmitTooltip).not.toBe(QA_REVIEW_LOCK_REASON);
      expect(service.unsubmitTooltip).not.toBe('');
    });

    // The contradiction the ticket reported: an active button printed right above the notice
    // saying the action is impossible. Enabled button and QA notice must never coexist.
    it('never renders an enabled Unsubmit next to the QA notice', () => {
      dataControl.currentResult.status_id = 3;
      dataControl.currentResult.inQA = true;
      api.globalVariablesSE.get.in_qa = true;
      build();

      expect(service.showUnsubmit && !service.unsubmitDisabled && service.showInQaNotice).toBe(false);
    });

    it('keeps Unsubmit usable when the result carries inQA but no QA round is running', () => {
      dataControl.currentResult.status_id = 3;
      dataControl.currentResult.inQA = true;
      api.globalVariablesSE.get.in_qa = false;
      build();

      expect(service.unsubmitDisabled).toBe(false);
      expect(service.showInQaNotice).toBe(false);
    });

    it('shows the clarification tooltip on an enabled Unsubmit button', () => {
      dataControl.currentResult.status_id = 3;
      build();

      expect(service.unsubmitDisabled).toBe(false);
      expect(service.unsubmitTooltip).toBe(UNSUBMIT_CLARIFICATION_TOOLTIP);
    });

    // P2-3912: the locked button now explains itself with the QA review reason (was: no tooltip).
    it('swaps the clarification tooltip for the QA review reason while Unsubmit is locked by QA', () => {
      dataControl.currentResult.status_id = 3;
      dataControl.currentResult.inQA = true;
      api.globalVariablesSE.get.in_qa = true;
      build();

      expect(service.unsubmitDisabled).toBe(true);
      expect(service.unsubmitTooltip).toBe(QA_REVIEW_LOCK_REASON);
    });

    // PAU-R-4 / DD-7b: global in_qa ON (the branch that used to survive the util), In QA + open phase.
    describe('admin on a result In QA (global in_qa on)', () => {
      const inQa = (status: number) => {
        dataControl.currentResult.status_id = status;
        dataControl.currentResult.inQA = 1;
        dataControl.currentResult.is_phase_open = 1;
        api.globalVariablesSE.get.in_qa = true;
      };

      it('admin: Unsubmit enabled, admin notice shown, non-admin notice absent', () => {
        inQa(3);
        roles.isAdmin = true;
        build();

        expect(service.showUnsubmit).toBe(true);
        expect(service.unsubmitDisabled).toBe(false);
        expect(service.showAdminQaNotice).toBe(true);
        expect(service.showInQaNotice).toBe(false);
      });

      it('member: Unsubmit disabled, non-admin notice shown, admin notice absent', () => {
        inQa(3);
        roles.isAdmin = false;
        build();

        expect(service.unsubmitDisabled).toBe(true);
        expect(service.showInQaNotice).toBe(true);
        expect(service.showAdminQaNotice).toBe(false);
      });

      it('admin + Editing: Submit and AI review are not blocked by QA', () => {
        inQa(1);
        roles.isAdmin = true;
        greenChecks.submit = true;
        build();

        expect(service.submitDisabled).toBe(false);
        expect(service.aiReviewDisabled).toBe(false);
      });

      // Tester (akili-test) additions below — PAU-R-3 client part, PAU-R-4 member view, P-7 fail closed.
      it('admin + Editing with sections incomplete: Submit stays disabled (only QA gives way)', () => {
        inQa(1);
        roles.isAdmin = true;
        greenChecks.submit = false;
        build();

        expect(service.showSubmit).toBe(true);
        expect(service.submitDisabled).toBe(true);
      });

      it('admin flag revoked by the role refresh: Unsubmit locks again and the non-admin notice returns', () => {
        inQa(3);
        roles.isAdmin = true;
        build();
        expect(service.unsubmitDisabled).toBe(false);

        roles.isAdmin = false;

        expect(service.unsubmitDisabled).toBe(true);
        expect(service.unsubmitTooltip).toBe(QA_REVIEW_LOCK_REASON);
        expect(service.showInQaNotice).toBe(true);
        expect(service.showAdminQaNotice).toBe(false);
      });

      it.each([
        [1, true],
        [2, true],
        [3, true],
        [1, false],
        [2, false],
        [3, false]
      ])('member, status %i, global in_qa %s: nothing unlocks and only the non-admin notice shows', (status, globalInQa) => {
        inQa(status);
        api.globalVariablesSE.get.in_qa = globalInQa;
        roles.isAdmin = false;
        greenChecks.submit = true;
        build();

        expect(service.submitDisabled).toBe(true);
        expect(service.unsubmitDisabled).toBe(true);
        expect(service.showInQaNotice).toBe(true);
        expect(service.showAdminQaNotice).toBe(false);
      });

      // Characterization (execution.md PAU-T-5 advisory: PAU-R-4 sets no status condition on the notice).
      it('admin + Quality Assessed (status 2): no Submit nor Unsubmit offered, QA-assessed notice kept, admin notice shown', () => {
        inQa(2);
        roles.isAdmin = true;
        build();

        expect(service.showSubmit).toBe(false);
        expect(service.showUnsubmit).toBe(false);
        expect(service.showQaAssessedNotice).toBe(true);
        expect(service.showInQaNotice).toBe(false);
        expect(service.showAdminQaNotice).toBe(true);
      });

      it('member + Editing: Submit and AI review stay blocked by QA', () => {
        inQa(1);
        roles.isAdmin = false;
        greenChecks.submit = true;
        build();

        expect(service.submitDisabled).toBe(true);
        expect(service.aiReviewDisabled).toBe(true);
      });
    });

    it('explains that a quality assessed result (status 2) cannot be un-submitted', () => {
      dataControl.currentResult.status_id = 2;
      build();

      expect(service.showUnsubmit).toBe(false);
      expect(service.showQaAssessedNotice).toBe(true);
    });
  });

  describe('actions', () => {
    it('runs the AI review only when enabled', () => {
      build();
      service.runAiReview();
      expect(aiReview.onAIReviewClick).toHaveBeenCalledTimes(1);

      greenChecks.submit = false;
      service.runAiReview();
      expect(aiReview.onAIReviewClick).toHaveBeenCalledTimes(1);
    });

    // P2-3558: the guard, not only the hidden button — `runAiReview()` is the one entry point that
    // reaches the writing endpoints, so a read-only result must be refused here too.
    it('refuses to run the AI review on a read-only result', () => {
      roles.readOnly = true;
      build();

      service.runAiReview();
      expect(aiReview.onAIReviewClick).not.toHaveBeenCalled();
    });

    it('opens the submission modal only when Submit is enabled', () => {
      build();
      service.openSubmit();
      expect(submissionModal.showModal).toBe(true);

      submissionModal.showModal = false;
      greenChecks.submit = false;
      service.openSubmit();
      expect(submissionModal.showModal).toBe(false);
    });

    it('opens the unsubmit modal only when Unsubmit is enabled', () => {
      dataControl.currentResult.status_id = 3;
      build();
      service.openUnsubmit();
      expect(unsubmitModal.showModal).toBe(true);

      unsubmitModal.showModal = false;
      dataControl.currentResult.inQA = true;
      api.globalVariablesSE.get.in_qa = true;
      service.openUnsubmit();
      expect(unsubmitModal.showModal).toBe(false);
    });

    it('labels the AI review button from its state', () => {
      build();
      expect(service.aiReviewLabel).toBe('AI review');

      aiReview.aiReviewButtonState = 'loading';
      expect(service.aiReviewLabel).toBe('Loading...');

      aiReview.aiReviewButtonState = 'completed';
      expect(service.aiReviewLabel).toBe('Ready!');
    });
  });
});
