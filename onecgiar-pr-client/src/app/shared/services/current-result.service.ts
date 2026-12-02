import { Injectable, signal } from '@angular/core';
import { ResultLevelService } from '../../pages/results/pages/result-creator/services/result-level.service';
import { ApiService } from './api/api.service';
import { RolesService } from './global/roles.service';
import { DataControlService } from './data-control.service';
import { Router } from '@angular/router';
import { isAvisaInitiative } from '../utils/avisa-initiative.util';
import { isResultLockedByQaReview } from '../utils/qa-review-lock.util';

@Injectable({
  providedIn: 'root'
})
export class CurrentResultService {
  resultIdIsconverted = false;

  /**
   * The second half of the load state. `resultIdIsconverted` can only say "the id is not ready
   * yet", so a result code that has no row in the requested phase (a saved link pointing at a year
   * the result was never carried over to) looked exactly like "still loading" and the screen
   * skeletoned forever with nothing on it.
   *
   * `'not-found'` = the server answered 404 for this code/phase pair · `'error'` = the conversion
   * failed for any other reason · `null` = nothing has gone wrong (yet).
   */
  readonly resultLoadFailure = signal<'not-found' | 'error' | null>(null);
  constructor(
    private readonly resultLevelSE: ResultLevelService,
    private readonly api: ApiService,
    private readonly rolesSE: RolesService,
    private readonly dataControlSE: DataControlService,
    private readonly router: Router
  ) {}

  /**
   * @param keepCurrent Refresh in place, leaving what is on screen alone until the new payload
   *   lands. Use it for a RELOAD of the result already open (a save); leave it off when moving to
   *   a different result, where the old data must not linger under the new one.
   */
  GET_resultById(keepCurrent = false) {
    this.api.fieldsManagerSE.inIpsr.set(false);
    // Clearing here is what stops a stale portfolio menu from showing while another result loads.
    // On a save it is the opposite of helpful: emptying `currentResultSignal` blanks every screen
    // that reads it — the section skeletons come back over text the user is looking at and that
    // was never in doubt, and the rail's sections briefly drop to zero. So a refresh in place
    // keeps the data and lets the response replace it.
    if (!keepCurrent) {
      this.resultLevelSE.currentResultTypeId = null;
      this.dataControlSE.currentResultSignal.set({});
    }

    this.api.resultsSE.GET_resultById().subscribe({
      next: ({ response }) => {
        const roleCheck = this.rolesSE.validateReadOnly(response);
        this.resultLevelSE.currentResultLevelName = response.result_level_name;
        this.resultLevelSE.currentResultLevelId = response.result_level_id;
        this.resultLevelSE.currentResultLevelIdSignal.set(response.result_level_id);
        this.resultLevelSE.currentResultTypeId = response.result_type_id;
        this.dataControlSE.currentResult = response;
        this.dataControlSE.currentResultSignal.set(response);
        // Night sweep 2026-09-23, W12B-2 — `validateReadOnly` is async (it re-reads the roles over HTTP)
        // and, for a Science Program member, ends by writing `readOnly = false`, which used to land
        // AFTER the status / phase lock below and undo it: a member saw a SUBMITTED result editable.
        // The lock is applied now (so the screen never opens editable) and again once the roles refresh
        // has settled, so the last write is always the stricter one.
        // PAU-R-4 / DD-8: "stricter" now follows the admin flag, and that flag is only reliable AFTER the
        // refresh. The first apply may run with a stale / not-yet-known flag (fail closed: locked); the
        // re-apply below reads `isAdmin` after the refresh settled and, for an admin, actively reopens
        // the form.
        this.applyResultLock(response);
        Promise.resolve(roleCheck).then(() => {
          // Only while this is still the open result — a later load owns the lock by then.
          // Re-validation 24-Sep-2026 (NS-30): compared by id, not by object. Sections such as
          // Contributors & partners and Theory of Change re-fetch the same result and replace
          // `currentResult` with a new object; the identity check then failed, the lock was never
          // re-applied and the member's `readOnly = false` won (prtest 8916 / 8526, opened or reloaded
          // directly on Contributors).
          if (this.isStillOpenResult(response)) this.reapplyResultLockAfterRoles(response);
        });
      },
      error: err => {
        if (err.error.statusCode == 404) this.router.navigate([`/`]);
        this.api.alertsFe.show({ id: 'reportResultError', title: 'Error!', description: 'Result not found.', status: 'error' });
      }
    });
  }

  /** Same result still open, even if a section re-fetched it into a new object. */
  private isStillOpenResult(response: any): boolean {
    const open = this.dataControlSE.currentResult;
    if (!open || !response) return false;
    if (open === response) return true;
    return open.id != null && response.id != null && String(open.id) === String(response.id);
  }

  /**
   * Re-apply once the roles refresh has settled (DD-8). `isAdmin` is read HERE, after the refresh,
   * never before awaiting it: a non-admin keeps the lock; an admin gets `readOnly = false` first and
   * then the rules that still apply to everyone (closed phase, discontinued, AVISA) run on top.
   */
  private reapplyResultLockAfterRoles(response: any): void {
    if (this.api.rolesSE.isAdmin) this.api.rolesSE.readOnly = false;
    this.applyResultLock(response);
  }

  /** Status / phase / AVISA read-only lock for the open W1/W2 result (see W12B-2 in `GET_resultById`). */
  private applyResultLock(response: any): void {
    const is_phase_open = response.is_phase_open;
    switch (is_phase_open) {
      case 0:
        this.api.rolesSE.readOnly = !this.api.rolesSE.isAdmin;
        break;

      case 1: {
        if (response.status_id != 1 && response.status_id != 6 && !this.api.rolesSE.isAdmin)
          this.api.rolesSE.readOnly = true;
        // Allow editing again when phase is open for Innovation development (7) / Innovation use (2)
        // so users can switch discontinued → continued (P2-2923).
        const rt = Number(response.result_type_id);
        if (response.is_discontinued && rt !== 7 && rt !== 2) {
          this.api.rolesSE.readOnly = response.is_discontinued;
        }
        break;
      }
    }

    // QA review lock: while QA holds the result nothing may be saved by a regular user. The server
    // refuses the save in this state (409), so the form must not offer it. A global admin is exempt
    // (PAU-R-4 / DD-7): the PPU unsubmits the result and edits it.
    if (isResultLockedByQaReview(response, this.api.rolesSE.isAdmin)) {
      this.api.rolesSE.readOnly = true;
    }

    if (
      isAvisaInitiative({
        initiative_id: response.initiative_id,
        official_code: response.initiative_official_code
      })
    ) {
      this.api.rolesSE.readOnly = true;
    }
  }
}
