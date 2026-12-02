import { CurrentResultService } from './current-result.service';
import { of } from 'rxjs';
import { fakeAsync, tick } from '@angular/core/testing';

/**
 * QA review lock (W1/W2): a result QA holds (`inQA = 1`, open phase) opens read-only for everyone
 * but a global admin. PAU-R-4 / DD-7 / DD-8 lifted the lock for the admin so the PPU can unsubmit
 * the result and apply its changes; the client flag is UI only, the server still decides.
 *
 * The role refresh (`validateReadOnly`) is asynchronous and is where `isAdmin` becomes known, so
 * every case below resolves it DEFERRED (a promise settled after the result payload landed). A
 * synchronous role mock never exercises the race and would not be evidence for DD-8.
 */
describe('CurrentResultService — QA review lock', () => {
  let service: CurrentResultService;
  let mockApiService: any;
  /** Settles the pending role refresh; set by `open`. */
  let settleRoles: () => void;
  /** What the role refresh learns about the user once it settles. */
  let rolesAfterRefresh: { isAdmin: boolean };

  beforeEach(() => {
    // `isAdmin: false` at first apply = the stale / not-yet-known flag (DD-8, fail closed).
    mockApiService = {
      resultsSE: { GET_resultById: jest.fn() },
      rolesSE: { readOnly: false, isAdmin: false },
      alertsFe: { show: jest.fn() },
      fieldsManagerSE: { inIpsr: { set: jest.fn() } }
    };
    rolesAfterRefresh = { isAdmin: false };
    const mockResultLevelService: any = {
      currentResultLevelIdSignal: { set: jest.fn() }
    };
    const mockDataControlService: any = { currentResult: null, currentResultSignal: { set: jest.fn() } };
    const rolesSE: any = {
      validateReadOnly: jest.fn(
        () =>
          new Promise<void>(resolve => {
            settleRoles = () => {
              mockApiService.rolesSE.isAdmin = rolesAfterRefresh.isAdmin;
              resolve();
            };
          })
      )
    };
    service = new CurrentResultService(mockResultLevelService, mockApiService, rolesSE, mockDataControlService, {
      navigate: jest.fn()
    } as any);
  });

  /** Opens the result, lets the payload land, then settles the role refresh (the deferred part). */
  const open = (extra: Record<string, unknown>) => {
    mockApiService.resultsSE.GET_resultById.mockReturnValue(
      of({ response: { id: 12619, result_type_id: 1, is_discontinued: false, initiative_id: 54, ...extra } })
    );
    service.GET_resultById();
    tick();
  };
  const settle = () => {
    settleRoles();
    tick();
  };

  describe('result In QA in an open phase, roles refresh resolved deferred', () => {
    it('ends read-only for a non-admin', fakeAsync(() => {
      rolesAfterRefresh = { isAdmin: false };
      open({ is_phase_open: 1, status_id: 3, inQA: 1 });
      expect(mockApiService.rolesSE.readOnly).toBe(true);

      settle();

      expect(mockApiService.rolesSE.readOnly).toBe(true);
    }));

    it('ends editable for an admin even though the first apply ran with the stale non-admin flag', fakeAsync(() => {
      rolesAfterRefresh = { isAdmin: true };
      open({ is_phase_open: 1, status_id: 3, inQA: 1 });
      // Fail closed while the flag is not known yet.
      expect(mockApiService.rolesSE.readOnly).toBe(true);

      settle();

      expect(mockApiService.rolesSE.readOnly).toBe(false);
    }));

    it('opens editable for an admin whose flag was already known (cached roles)', fakeAsync(() => {
      mockApiService.rolesSE.isAdmin = true;
      rolesAfterRefresh = { isAdmin: true };
      mockApiService.rolesSE.readOnly = true; // left over from a previously opened locked result
      open({ is_phase_open: 1, status_id: 3, inQA: 1 });

      settle();

      expect(mockApiService.rolesSE.readOnly).toBe(false);
    }));

    // Tester (akili-test, P-7 / J-10): a stale cached "admin" whose refresh ends non-admin must not
    // keep the form open — the re-apply reads the refreshed flag and locks (fail closed).
    it('ends read-only when a stale cached admin flag turns out non-admin after the refresh', fakeAsync(() => {
      mockApiService.rolesSE.isAdmin = true;
      rolesAfterRefresh = { isAdmin: false };
      open({ is_phase_open: 1, status_id: 3, inQA: 1 });
      // The first apply trusted the cached flag; the refresh has not settled yet.
      expect(mockApiService.rolesSE.readOnly).toBe(false);

      settle();

      expect(mockApiService.rolesSE.isAdmin).toBe(false);
      expect(mockApiService.rolesSE.readOnly).toBe(true);
    }));

    it('keeps an admin read-only when the result is discontinued', fakeAsync(() => {
      rolesAfterRefresh = { isAdmin: true };
      open({ is_phase_open: 1, status_id: 3, inQA: 1, is_discontinued: true });

      settle();

      expect(mockApiService.rolesSE.readOnly).toBe(true);
    }));

    it('keeps an admin read-only on an AVISA result', fakeAsync(() => {
      rolesAfterRefresh = { isAdmin: true };
      open({ is_phase_open: 1, status_id: 3, inQA: 1, initiative_id: 41, initiative_official_code: 'SGP-02' });

      settle();

      expect(mockApiService.rolesSE.readOnly).toBe(true);
    }));

    it('keeps a non-admin read-only on a closed phase (the closed-phase rule is not touched)', fakeAsync(() => {
      rolesAfterRefresh = { isAdmin: false };
      open({ is_phase_open: 0, status_id: 3, inQA: 0 });

      settle();

      expect(mockApiService.rolesSE.readOnly).toBe(true);
    }));
  });

  it('keeps an admin editable on a submitted result that QA does not hold', fakeAsync(() => {
    rolesAfterRefresh = { isAdmin: true };
    open({ is_phase_open: 1, status_id: 3, inQA: 0 });

    settle();

    expect(mockApiService.rolesSE.readOnly).toBe(false);
  }));
});
