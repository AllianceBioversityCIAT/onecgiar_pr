import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { PrToastService } from '../../../../shared/components/pr-toast/pr-toast.service';
import { BilateralAiUploadComponent } from './bilateral-ai-upload.component';
import { BilateralCreationService } from '../../services/bilateral-creation.service';
import { BilateralAiService } from '../../services/bilateral-ai.service';
import { BilateralContextService } from '../../services/bilateral-context.service';
import { BilateralApiService } from '../../../../shared/services/api/bilateral-api.service';
import { ResultsApiService } from '../../../../shared/services/api/results-api.service';
import { RawBilateralAiJob } from '../../bilateral-ai-job.model';

describe('BilateralAiUploadComponent', () => {
  let component: BilateralAiUploadComponent;
  let fixture: ComponentFixture<BilateralAiUploadComponent>;
  let activatedRouteStub: { snapshot: { queryParams: Record<string, string> } };
  let bilateralApi: {
    GET_bilateralAiJobs: jest.Mock;
    GET_bilateralAiJob: jest.Mock;
    GET_bilateralAiDrafts: jest.Mock;
    GET_bilateralAiDraft: jest.Mock;
    POST_bilateralAiJob: jest.Mock;
    POST_bilateralAiJobRetry: jest.Mock;
    GET_bilateralAiJobExpectations: jest.Mock;
  };
  let router: { navigate: jest.Mock };

  const job = (overrides: Partial<RawBilateralAiJob> = {}): RawBilateralAiJob => ({
    job_id: 'job-1',
    user_id: '1',
    center_id: '1',
    project_id: '1',
    program_code: 'SP-01',
    bucket_name: 'bucket',
    document_keys: [],
    audio_keys: [],
    text_context: null,
    status: 'PROCESSING',
    stage: 'extracting',
    stage_updated_date: null,
    attempts: '1',
    max_attempts: '3',
    retrying: 0,
    queue_position: null,
    external_interaction_id: null,
    response_snapshot: null,
    result_count: '0',
    error_code: null,
    error_message: null,
    created_date: '2026-09-15T10:00:00.000Z',
    started_date: '2026-09-15T10:00:00.000Z',
    completed_date: null,
    retried_date: null,
    last_updated_date: '2026-09-15T10:00:00.000Z',
    ...overrides,
  });

  /** Lets the `await toPromise()` inside `BilateralAiService.pollJob` settle. */
  const flush = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  };

  beforeAll(() => {
    // jsdom ships no crypto.randomUUID; the component uses it to key file rows.
    if (typeof globalThis.crypto?.randomUUID !== 'function') {
      let counter = 0;
      Object.defineProperty(globalThis, 'crypto', {
        value: {
          ...(globalThis.crypto ?? {}),
          randomUUID: () => `test-uuid-${counter++}`,
        },
        configurable: true,
      });
    }
  });

  beforeEach(async () => {
    activatedRouteStub = { snapshot: { queryParams: {} } };
    router = { navigate: jest.fn().mockResolvedValue(true) };
    bilateralApi = {
      GET_bilateralAiJobs: jest.fn().mockReturnValue(of({ response: { jobs: [], summary: { lanes_total: 2, lanes_busy: 0, others_waiting: 0 } } })),
      GET_bilateralAiJob: jest.fn().mockReturnValue(of({ response: job() })),
      GET_bilateralAiDrafts: jest.fn().mockReturnValue(of([])),
      GET_bilateralAiDraft: jest.fn().mockReturnValue(of({ response: null })),
      POST_bilateralAiJob: jest.fn().mockReturnValue(of({ response: { jobId: 'job-1' } })),
      POST_bilateralAiJobRetry: jest.fn().mockReturnValue(of({ response: { jobId: 'job-1', jobStatus: 'PENDING' } })),
      GET_bilateralAiJobExpectations: jest.fn().mockReturnValue(of({ response: { mix: 'documents', sampleSize: 0, p25Minutes: null, p75Minutes: null } })),
    };

    await TestBed.configureTestingModule({
      imports: [BilateralAiUploadComponent, NoopAnimationsModule],
      providers: [
        PrToastService,
        BilateralCreationService,
        BilateralAiService,
        BilateralContextService,
        { provide: BilateralApiService, useValue: bilateralApi },
        {
          provide: ResultsApiService,
          useValue: { GET_AllInitiatives: jest.fn().mockReturnValue(of({ response: [] })), GET_ClarisaProjects: jest.fn().mockReturnValue(of({ response: [] })) },
        },
        { provide: ActivatedRoute, useValue: activatedRouteStub },
        { provide: Router, useValue: router },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BilateralAiUploadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should start with empty file list', () => {
    expect(component.fileList().length).toBe(0);
  });

  it('should format file sizes correctly', () => {
    expect(component.formatSize(0)).toBe('0 B');
    expect(component.formatSize(1024)).toBe('1.0 KB');
    expect(component.formatSize(1048576)).toBe('1.0 MB');
  });

  it('should not submit without files or text', () => {
    expect(component.canSubmit()).toBe(false);
  });

  it('P2-3896: accepts an .mp4 voice note and uploads it re-labelled as .m4a', () => {
    const mp4 = new File([new Uint8Array(16)], 'Audio 2026-10-05 at 2.10.17 PM.mp4', { type: 'video/mp4' });
    component.onAudioSelected({ target: { files: [mp4], value: '' } } as unknown as Event);

    const added = component.fileList();
    expect(added.length).toBe(1);
    expect(added[0].type).toBe('audio');
    expect(added[0].file.name).toBe('Audio 2026-10-05 at 2.10.17 PM.m4a');
    expect(added[0].file.size).toBe(16);
  });

  it('P2-3896: a dropped file in an unsupported format shows the Invalid format toast instead of vanishing', () => {
    const toast = jest.spyOn(component, 'showToast');
    const exe = new File([new Uint8Array(4)], 'setup.exe');
    component.onDrop({
      preventDefault: jest.fn(),
      stopPropagation: jest.fn(),
      dataTransfer: { files: [exe] },
    } as unknown as DragEvent);

    expect(component.fileList().length).toBe(0);
    expect(toast).toHaveBeenCalledWith('error', 'Invalid format', 'setup.exe is not a supported file format.');
  });

  it('P2-3103 AC2: should show the reporting-on-behalf-of note with the center full name', () => {
    const creationService = TestBed.inject(BilateralCreationService);
    creationService.selectProject({
      id: 1,
      shortName: 'P1',
      fullName: 'Full Project',
      summary: null,
      description: null,
      leadCenter: {
        id: 66,
        name: 'International Livestock Research Institute',
        acronym: 'ILRI',
      },
      sciencePrograms: [],
    } as never);
    fixture.detectChanges();

    expect(component.reportingCenterName()).toBe(
      'International Livestock Research Institute',
    );
    const note: HTMLElement = fixture.nativeElement.querySelector(
      '.aiu-info-note',
    );
    expect(note).toBeTruthy();
    expect(note.textContent).toContain('You are reporting on behalf of');
    expect(note.textContent).toContain(
      'International Livestock Research Institute',
    );
  });

  it('P2-3103 AC2: should not render the note without a selected center', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.aiu-info-note')).toBeNull();
  });

  // ── P2-3437 #5: the screen must not advertise limits the server rejects ──
  // Server authority: bilateral-ai-file-storage.service.ts:19 (25_000_000 bytes),
  // :20 + :28 (6 sources = documents + audio + text), :59 (50_000 chars).

  const makeFile = (name: string, size: number): File => {
    const file = new File(['x'], name);
    Object.defineProperty(file, 'size', { value: size });
    return file;
  };

  const addFile = (name: string, size: number, type: 'document' | 'audio') => {
    (component as never as { addFile(f: File, t: string): void }).addFile(
      makeFile(name, size),
      type,
    );
  };

  it('P2-3437: rejects a document over the server 25 MB cap', () => {
    addFile('big.pdf', 25_000_001, 'document');
    expect(component.fileList().length).toBe(0);
  });

  it('P2-3437: accepts a document right at the server 25 MB cap', () => {
    addFile('ok.pdf', 25_000_000, 'document');
    expect(component.fileList().length).toBe(1);
  });

  it('P2-3437: rejects audio over 25 MB — the old 100 MB audio allowance is gone', () => {
    addFile('long.mp3', 30_000_000, 'audio');
    expect(component.fileList().length).toBe(0);
  });

  it('P2-3437: counts the additional-context text as one source, like the server', () => {
    for (let i = 0; i < 5; i += 1) addFile(`doc${i}.pdf`, 1000, 'document');
    expect(component.sourceCount()).toBe(5);

    component.contextText.set('some context');
    expect(component.sourceCount()).toBe(6);
    expect(component.canAddMore()).toBe(false);

    addFile('sixth.pdf', 1000, 'document');
    expect(component.fileList().length).toBe(5);
    expect(component.canSubmit()).toBe(true);
  });

  it('P2-3437: blocks submitting 6 files plus text — the server would answer 400', () => {
    for (let i = 0; i < 6; i += 1) addFile(`doc${i}.pdf`, 1000, 'document');
    expect(component.canSubmit()).toBe(true);

    component.contextText.set('one source too many');
    fixture.detectChanges();

    expect(component.sourceCount()).toBe(7);
    expect(component.tooManySources()).toBe(true);
    expect(component.canSubmit()).toBe(false);
    expect(
      fixture.nativeElement.querySelector('.aiu-limit-warning'),
    ).toBeTruthy();
  });

  it('P2-3437: blocks context text longer than the server 50,000-character cap', () => {
    component.contextText.set('a'.repeat(50_001));
    expect(component.textTooLong()).toBe(true);
    expect(component.canSubmit()).toBe(false);
  });

  it('P2-3437: the help text quotes the real server limits', () => {
    const tags: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.aiu-limit-tag'),
    );
    const text = tags.map(t => t.textContent ?? '').join(' | ');

    expect(text).toContain('25 MB');
    expect(text).not.toContain('50 MB');
    expect(text).not.toContain('100 MB');
    expect(text).toContain('6 sources');
    expect(text).toContain('XLSX');
    expect(text).toContain('FLAC');
  });

  // ── AIQ-T-7: never-blocking upload — the form always stays mounted ─────

  describe('AIQ-T-7: never-blocking upload (AIQ-R-7)', () => {
    const selectProjectAndSp = () => {
      const creationService = TestBed.inject(BilateralCreationService);
      creationService.selectProject({
        id: 1,
        shortName: 'P2',
        fullName: 'Project Two',
        summary: null,
        description: null,
        leadCenter: { id: 66, name: 'ILRI', acronym: 'ILRI' },
        sciencePrograms: [],
      } as never);
      creationService.selectPrimarySp({ programId: 1, programCode: 'SP-01', allocation: '100' });
    };

    it(
      'after a 202: resets the form to empty, keeps the real file input enabled and submittable, ' +
        'shows the confirmation, fires a View-action toast, and never mounts the processing panel',
      () => {
        selectProjectAndSp();
        const aiService = TestBed.inject(BilateralAiService);
        const addSubmittedJobSpy = jest.spyOn(aiService, 'addSubmittedJob');
        const openDrawerSpy = jest.spyOn(aiService, 'openDrawer');
        const toastService = TestBed.inject(PrToastService);
        const toastSpy = jest.spyOn(toastService, 'add');

        addFile('doc.pdf', 1000, 'document');
        fixture.detectChanges();
        expect(component.canSubmit()).toBe(true);

        component.onSubmit();
        fixture.detectChanges();

        expect(addSubmittedJobSpy).toHaveBeenCalledWith({ jobId: 'job-1' });
        expect(component.fileList().length).toBe(0);
        expect(component.contextText()).toBe('');

        // Disqualifier: assert the REAL file input, not a CSS class.
        const fileInput: HTMLInputElement | null = fixture.nativeElement.querySelector('input[type="file"]');
        expect(fileInput).toBeTruthy();
        expect(fileInput!.disabled).toBe(false);

        const confirmation = fixture.nativeElement.querySelector('[data-testid="aiu-confirmation-card"]');
        expect(confirmation).toBeTruthy();
        expect(confirmation.textContent).toContain('P2 was added to the AI queue');

        // AQC-R-1 / AQC-R-3: the card reads as informational (blue, `info`), never as success.
        // jsdom cannot resolve var(), so this proves the tokens are in the markup, not how they paint.
        const confirmationIcon: HTMLElement | null = confirmation.querySelector('i.material-icons-round');
        expect(confirmationIcon).toBeTruthy();
        expect(confirmationIcon!.textContent!.trim()).toBe('info');
        expect(confirmationIcon!.textContent).not.toContain('task_alt');
        expect(confirmation.outerHTML).not.toContain('status-approved');
        expect(confirmation.outerHTML).toContain('pr-color-blue');

        expect(fixture.nativeElement.querySelector('app-ai-processing-panel')).toBeNull();

        expect(toastSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            key: 'globalUserNotification',
            severity: 'info',
            summary: 'P2 was added to the AI queue',
            action: expect.objectContaining({ label: 'View' }),
          }),
        );

        const runAction = toastSpy.mock.calls[0][0].action?.run;
        runAction?.();
        expect(openDrawerSpy).toHaveBeenCalledWith();

        // Reviewer FAIL issue 2 (attempt 2): `AIQ-R-7` A says "the upload form is available and
        // submittable" — proven by actually submitting a SECOND time, not merely by the file
        // input's `disabled` attribute (which this component never sets on the input anyway).
        // `canSubmit()` was only asserted BEFORE the first submit in attempt 1; assert it again
        // here, after the 202 reset, and drive a real second submission through it.
        addFile('doc2.pdf', 1000, 'document');
        fixture.detectChanges();
        expect(component.canSubmit()).toBe(true);

        const submitButton: HTMLButtonElement | null = fixture.nativeElement.querySelector('.aiu-submit-btn');
        expect(submitButton).toBeTruthy();
        expect(submitButton!.disabled).toBe(false);

        component.onSubmit();
        fixture.detectChanges();

        expect(bilateralApi.POST_bilateralAiJob).toHaveBeenCalledTimes(2);
      },
    );

    it('a failed submit keeps the files and text — no job is added (AIQ-R-7 C)', () => {
      selectProjectAndSp();
      const aiService = TestBed.inject(BilateralAiService);
      const addSubmittedJobSpy = jest.spyOn(aiService, 'addSubmittedJob');
      bilateralApi.POST_bilateralAiJob.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500, error: {} })));

      addFile('doc.pdf', 1000, 'document');
      component.contextText.set('some context');
      fixture.detectChanges();

      component.onSubmit();
      fixture.detectChanges();

      expect(addSubmittedJobSpy).not.toHaveBeenCalled();
      expect(component.fileList().length).toBe(1);
      expect(component.contextText()).toBe('some context');
      expect(component.justSubmittedProjectName()).toBeNull();
    });

    it('"Open AI processes" dismisses the confirmation and opens the drawer', () => {
      selectProjectAndSp();
      const aiService = TestBed.inject(BilateralAiService);
      const openDrawerSpy = jest.spyOn(aiService, 'openDrawer');
      addFile('doc.pdf', 1000, 'document');
      component.onSubmit();
      fixture.detectChanges();

      fixture.nativeElement.querySelector('[data-testid="aiu-confirmation-open-drawer"]').click();
      fixture.detectChanges();

      expect(openDrawerSpy).toHaveBeenCalledWith();
      expect(component.justSubmittedProjectName()).toBeNull();
      expect(fixture.nativeElement.querySelector('[data-testid="aiu-confirmation-card"]')).toBeNull();
    });

    // P2-3853: a host that is itself a drawer (bilateral-manual-create-drawer-host) needs to close
    // before the AI processes dialog opens on top of it. `onOpenAiProcesses` is the one place both
    // the confirmation card's button and the toast's View action route through.
    it('P2-3853: onOpenAiProcesses emits openedAiProcesses once and calls openDrawer once', () => {
      const openedSpy = jest.fn();
      component.openedAiProcesses.subscribe(openedSpy);
      const aiService = TestBed.inject(BilateralAiService);
      const openDrawerSpy = jest.spyOn(aiService, 'openDrawer');

      component.onOpenAiProcesses();

      expect(openedSpy).toHaveBeenCalledTimes(1);
      expect(openDrawerSpy).toHaveBeenCalledTimes(1);
    });

    it('"Choose another project" dismisses the confirmation and emits chooseAnotherProject', () => {
      selectProjectAndSp();
      const emitted = jest.fn();
      component.chooseAnotherProject.subscribe(emitted);
      addFile('doc.pdf', 1000, 'document');
      component.onSubmit();
      fixture.detectChanges();

      fixture.nativeElement.querySelector('[data-testid="aiu-confirmation-choose-another"]').click();
      fixture.detectChanges();

      expect(emitted).toHaveBeenCalled();
      expect(component.justSubmittedProjectName()).toBeNull();
    });

    // Falsifier 1: restoring `@if (uploadState().status === 'idle' || uploadState().status ===
    // 'uploading')` around the form must turn this red — every non-idle/uploading status used to
    // hide the whole card.
    it.each(['pending', 'processing', 'still_running', 'failed', 'completed', 'completed_no_candidates'])(
      'FALSIFIER GUARD: the form stays mounted for a status the old wrapper used to hide it for (%s)',
      status => {
        const aiService = TestBed.inject(BilateralAiService);
        aiService.setUploadStatus(status as never);
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('input[type="file"]')).toBeTruthy();
        expect(fixture.nativeElement.querySelector('app-ai-processing-panel')).toBeNull();
      },
    );

    it('`?job=` on init opens the drawer highlighting that job', () => {
      const aiService = TestBed.inject(BilateralAiService);
      const openDrawerSpy = jest.spyOn(aiService, 'openDrawer');
      activatedRouteStub.snapshot.queryParams = { job: 'job-42' };

      component.ngOnInit();

      expect(openDrawerSpy).toHaveBeenCalledWith('job-42');
    });

    it('does nothing on init without `?job=`', () => {
      const aiService = TestBed.inject(BilateralAiService);
      const openDrawerSpy = jest.spyOn(aiService, 'openDrawer');

      component.ngOnInit();

      expect(openDrawerSpy).not.toHaveBeenCalled();
    });
  });

  describe('Audio voice recording & error handling', () => {
    let originalMediaDevices: unknown;
    let originalMediaRecorder: unknown;

    beforeEach(() => {
      originalMediaDevices = navigator.mediaDevices;
      originalMediaRecorder = (globalThis as unknown as { MediaRecorder?: unknown }).MediaRecorder;
    });

    afterEach(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: originalMediaDevices,
        configurable: true,
        writable: true,
      });
      (globalThis as unknown as { MediaRecorder?: unknown }).MediaRecorder = originalMediaRecorder;
    });

    it('handles unsupported getUserMedia or insecure context with inline error and globalUserNotification toast', async () => {
      const toastService = TestBed.inject(PrToastService);
      const toastSpy = jest.spyOn(toastService, 'add');

      Object.defineProperty(navigator, 'mediaDevices', {
        value: undefined,
        configurable: true,
      });

      await component.startRecording();
      fixture.detectChanges();

      expect(component.recordingError()).toMatch(/secure connection|not supported/i);
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          key: 'globalUserNotification',
          severity: 'error',
          summary: 'Recording unavailable',
        }),
      );

      const alert = fixture.nativeElement.querySelector('.aiu-alert--error');
      expect(alert).toBeTruthy();
      expect(alert.textContent).toContain('Microphone Access Issue');

      component.clearRecordingError();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.aiu-alert--error')).toBeNull();
    });

    it('handles microphone permission denial (NotAllowedError) gracefully', async () => {
      const toastService = TestBed.inject(PrToastService);
      const toastSpy = jest.spyOn(toastService, 'add');

      const mockGetUserMedia = jest.fn().mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'));
      Object.defineProperty(navigator, 'mediaDevices', {
        value: { getUserMedia: mockGetUserMedia },
        configurable: true,
      });

      (globalThis as unknown as { MediaRecorder?: unknown }).MediaRecorder = class MockMediaRecorder {
        static isTypeSupported = jest.fn().mockReturnValue(true);
      };

      await component.startRecording();
      fixture.detectChanges();

      expect(component.recordingError()).toContain('Microphone access was denied');
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          key: 'globalUserNotification',
          severity: 'error',
          summary: 'Recording failed',
          detail: expect.stringContaining('denied'),
        }),
      );
    });

    it('prevents recording when source count limit is reached', async () => {
      const toastService = TestBed.inject(PrToastService);
      const toastSpy = jest.spyOn(toastService, 'add');

      // Add 6 dummy files
      for (let i = 0; i < 6; i++) {
        addFile(`file${i}.pdf`, 100, 'document');
      }

      await component.startRecording();

      expect(component.isRecording()).toBe(false);
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          key: 'globalUserNotification',
          severity: 'warn',
          summary: 'Limit reached',
        }),
      );
    });

    it('successfully records audio, tracks duration, and saves file with globalUserNotification toast', async () => {
      const toastService = TestBed.inject(PrToastService);
      const toastSpy = jest.spyOn(toastService, 'add');

      const mockTrack = { stop: jest.fn() };
      const mockStream = {
        getTracks: jest.fn().mockReturnValue([mockTrack]),
      };
      const mockGetUserMedia = jest.fn().mockResolvedValue(mockStream);
      Object.defineProperty(navigator, 'mediaDevices', {
        value: { getUserMedia: mockGetUserMedia },
        configurable: true,
      });

      (globalThis as unknown as { MediaRecorder?: unknown }).MediaRecorder = class MockMediaRecorder {
        static isTypeSupported = jest.fn().mockReturnValue(true);
        state = 'inactive';
        mimeType = 'audio/webm';
        ondataavailable: ((e: { data: Blob }) => void) | null = null;
        onstop: (() => void) | null = null;

        start = jest.fn().mockImplementation(() => {
          this.state = 'recording';
        });

        stop = jest.fn().mockImplementation(() => {
          this.state = 'inactive';
          if (this.ondataavailable) {
            this.ondataavailable({ data: new Blob(['dummy audio content'], { type: 'audio/webm' }) });
          }
          if (this.onstop) {
            this.onstop();
          }
        });
      };

      await component.startRecording();
      fixture.detectChanges();

      expect(component.isRecording()).toBe(true);
      expect(fixture.nativeElement.querySelector('.aiu-recording-studio')).toBeTruthy();

      // Stop recording
      component.stopRecording();
      fixture.detectChanges();

      expect(component.isRecording()).toBe(false);
      expect(component.recordingSaved()).toBe(true);
      expect(component.fileList().length).toBe(1);
      expect(component.fileList()[0].type).toBe('audio');
      expect(mockTrack.stop).toHaveBeenCalled();
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          key: 'globalUserNotification',
          severity: 'success',
          summary: 'Recording saved',
        }),
      );
    });

    it('cancels active recording without saving a file', async () => {
      const mockTrack = { stop: jest.fn() };
      const mockStream = {
        getTracks: jest.fn().mockReturnValue([mockTrack]),
      };
      Object.defineProperty(navigator, 'mediaDevices', {
        value: { getUserMedia: jest.fn().mockResolvedValue(mockStream) },
        configurable: true,
      });

      (globalThis as unknown as { MediaRecorder?: unknown }).MediaRecorder = class MockMediaRecorder {
        static isTypeSupported = jest.fn().mockReturnValue(true);
        state = 'recording';
        start = jest.fn();
        stop = jest.fn();
        ondataavailable = null;
        onstop = jest.fn();
      };

      await component.startRecording();
      expect(component.isRecording()).toBe(true);

      component.cancelRecording();
      fixture.detectChanges();

      expect(component.isRecording()).toBe(false);
      expect(component.fileList().length).toBe(0);
      expect(mockTrack.stop).toHaveBeenCalled();
    });
  });

  // ── AWL-T-7: web links (AWL-R-1, AWL-R-15, AWL-R-6, AWL-AC-2 client half) ───────
  describe('AWL-T-7: web links', () => {
    const selectProjectAndSp = () => {
      const creationService = TestBed.inject(BilateralCreationService);
      creationService.selectProject({
        id: 1,
        shortName: 'P2',
        fullName: 'Project Two',
        summary: null,
        description: null,
        leadCenter: { id: 66, name: 'ILRI', acronym: 'ILRI' },
        sciencePrograms: [],
      } as never);
      creationService.selectPrimarySp({ programId: 1, programCode: 'SP-01', allocation: '100' });
    };

    const typeAndAdd = (url: string) => {
      component.onWebLinkInput(url);
      component.addWebLink();
      fixture.detectChanges();
    };

    const q = (selector: string): HTMLElement | null => fixture.nativeElement.querySelector(selector);
    const qa = (selector: string): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(selector));

    it('AWL-AC-2: with 5 sources, the first link is added and the second is blocked with the cap message', () => {
      for (let i = 0; i < 4; i += 1) addFile(`doc${i}.pdf`, 1000, 'document');
      component.contextText.set('some context');
      expect(component.sourceCount()).toBe(5);

      typeAndAdd('https://example.org/one');
      expect(component.webLinks()).toEqual(['https://example.org/one']);
      expect(component.sourceCount()).toBe(6);
      expect(component.canAddMore()).toBe(false);

      typeAndAdd('https://example.org/two');
      expect(component.webLinks().length).toBe(1);
      expect(q('[data-testid="aiu-web-link-error"]')?.textContent).toContain('A maximum of 6 sources is allowed');
      expect(component.tooManySources()).toBe(false);
    });

    it('links count towards tooManySources and canSubmit', () => {
      for (let i = 0; i < 6; i += 1) addFile(`doc${i}.pdf`, 1000, 'document');
      component.webLinks.set(['https://example.org/one']);
      expect(component.sourceCount()).toBe(7);
      expect(component.tooManySources()).toBe(true);
      expect(component.canSubmit()).toBe(false);
    });

    it('a link alone is a valid source and Enter adds it', () => {
      const input = q('#aiu-web-link-input') as HTMLInputElement;
      input.value = 'https://example.org/report';
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      fixture.detectChanges();

      expect(component.webLinks()).toEqual(['https://example.org/report']);
      expect(component.canSubmit()).toBe(true);
      expect(qa('[data-testid="aiu-web-link-item"]').length).toBe(1);
      expect(q('[data-testid="aiu-web-links-live"]')?.textContent).toContain('Link added');
    });

    it('AWL-R-15: a malformed address, a non-http scheme, an over-long address and a duplicate show an inline error and add nothing', () => {
      const cases: [string, string][] = [
        ['not a url', 'valid address'],
        ['ftp://example.org/file', 'valid address'],
        ['https://example.org/' + 'a'.repeat(2048), 'too long'],
        ['', 'Enter a web address'],
      ];
      for (const [value, message] of cases) {
        typeAndAdd(value);
        expect(component.webLinks().length).toBe(0);
        expect(q('[data-testid="aiu-web-link-error"]')?.textContent).toContain(message);
      }

      typeAndAdd('https://example.org/page');
      typeAndAdd('https://example.org/page');
      expect(component.webLinks().length).toBe(1);
      expect(q('[data-testid="aiu-web-link-error"]')?.textContent).toContain('already added');
      expect(q('#aiu-web-link-input')?.getAttribute('aria-describedby')).toBe('aiu-web-link-error');
      expect(q('#aiu-web-link-input')?.getAttribute('aria-invalid')).toBe('true');
    });

    it('invalid and duplicate links never reach the API', () => {
      selectProjectAndSp();
      typeAndAdd('not a url');
      typeAndAdd('https://example.org/a');
      typeAndAdd('https://example.org/a');
      expect(bilateralApi.POST_bilateralAiJob).not.toHaveBeenCalled();
    });

    it('remove deletes the link and announces it', () => {
      typeAndAdd('https://example.org/a');
      (q('[data-testid="aiu-web-link-remove"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(component.webLinks()).toEqual([]);
      expect(q('[data-testid="aiu-web-links-live"]')?.textContent).toContain('Link removed');
    });

    it('AWL-R-1: the FormData sent carries one web_links entry per link', () => {
      selectProjectAndSp();
      typeAndAdd('https://example.org/a');
      typeAndAdd('https://example.org/b');

      component.onSubmit();

      const sent: FormData = bilateralApi.POST_bilateralAiJob.mock.calls[0][0];
      expect(sent.getAll('web_links')).toEqual(['https://example.org/a', 'https://example.org/b']);
    });

    it('AWL-R-6: a wrapped 400 WEB_LINKS_REFUSED shows the reason under the right link and keeps every input', () => {
      selectProjectAndSp();
      addFile('doc.pdf', 1000, 'document');
      component.contextText.set('some context');
      typeAndAdd('https://example.org/a');
      typeAndAdd('http://127.0.0.1/admin');
      bilateralApi.POST_bilateralAiJob.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: {
                response: {
                  code: 'WEB_LINKS_REFUSED',
                  message: 'save as PDF',
                  links: [{ url: 'http://127.0.0.1/admin', reason: 'blocked_address' }],
                },
                statusCode: 400,
              },
            }),
        ),
      );

      component.onSubmit();
      fixture.detectChanges();

      const items = qa('[data-testid="aiu-web-link-item"]');
      expect(items.length).toBe(2);
      expect(items[0].querySelector('[data-testid="aiu-web-link-reason"]')).toBeNull();
      expect(items[1].querySelector('[data-testid="aiu-web-link-reason"]')?.textContent).toContain('private or restricted network');
      expect(q('[data-testid="aiu-web-links-refused"]')?.textContent).toContain('save it as a PDF');
      expect(component.webLinks().length).toBe(2);
      expect(component.fileList().length).toBe(1);
      expect(component.contextText()).toBe('some context');
      expect(component.justSubmittedProjectName()).toBeNull();
    });

    it('removing a refused link clears its reason; an unknown reason falls back to a generic message', () => {
      selectProjectAndSp();
      typeAndAdd('https://example.org/a');
      component.webLinkRefusals.set({ 'https://example.org/a': 'something_new' });
      expect(component.webLinkReasonMessage('https://example.org/a')).toBe('This link could not be used.');
      component.removeWebLink('https://example.org/a');
      expect(component.webLinkRefusals()).toEqual({});
    });

    it('429 shows a neutral try-again message and keeps the inputs', () => {
      selectProjectAndSp();
      typeAndAdd('https://example.org/a');
      const toastSpy = jest.spyOn(TestBed.inject(PrToastService), 'add');
      bilateralApi.POST_bilateralAiJob.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 429, error: { response: { code: 'WEB_LINKS_RATE_LIMITED' } } })),
      );

      component.onSubmit();
      fixture.detectChanges();

      expect(q('[data-testid="aiu-web-links-rate-limited"]')?.textContent).toContain('try again in a few minutes');
      expect(toastSpy).toHaveBeenCalledWith(expect.objectContaining({ severity: 'info' }));
      expect(component.webLinks().length).toBe(1);
    });

    it('a 202 and Reset All clear the links', () => {
      selectProjectAndSp();
      typeAndAdd('https://example.org/a');
      component.onSubmit();
      expect(component.webLinks()).toEqual([]);

      typeAndAdd('https://example.org/b');
      component.onReset();
      expect(component.webLinks()).toEqual([]);
    });

    // ── AWL tester suite (frontend unit), values copied from requirements.md / design.md §6.3 at bf8fdf3d5 ──

    it('AWL §8 a11y: the link input has an associated label and, without an error, is described by the hint', () => {
      const input = q('#aiu-web-link-input') as HTMLInputElement;
      const label = q('label[for="aiu-web-link-input"]');
      expect(label?.textContent?.trim()).toBe('Add a web link');
      expect(input.getAttribute('aria-invalid')).toBeNull();
      const describedBy = input.getAttribute('aria-describedby') as string;
      expect(fixture.nativeElement.querySelector(`#${describedBy}`)?.textContent).toContain('Each link counts as one of your 6 sources');
    });

    it('AWL §8 a11y: an error sets aria-invalid and aria-describedby resolves to the element that shows the error text', () => {
      typeAndAdd('not a url');
      const input = q('#aiu-web-link-input') as HTMLInputElement;
      expect(input.getAttribute('aria-invalid')).toBe('true');
      const describedBy = input.getAttribute('aria-describedby') as string;
      const target = fixture.nativeElement.querySelector(`#${describedBy}`) as HTMLElement;
      expect(target).toBeTruthy();
      expect(target.textContent).toContain('Enter a valid address that starts with http:// or https://.');

      // Typing clears the error, and the description falls back to the hint.
      component.onWebLinkInput('https://example.org/x');
      fixture.detectChanges();
      expect(input.getAttribute('aria-invalid')).toBeNull();
      expect(input.getAttribute('aria-describedby')).toBe('aiu-web-link-hint');
    });

    it('AWL §8 a11y: each remove button is named by its URL and the live region announces add then remove', () => {
      typeAndAdd('https://example.org/a');
      typeAndAdd('https://example.org/b');
      const live = q('[data-testid="aiu-web-links-live"]') as HTMLElement;
      expect(live.getAttribute('aria-live')).toBe('polite');
      expect(live.textContent?.trim()).toBe('Link added: https://example.org/b');

      const removes = qa('[data-testid="aiu-web-link-remove"]');
      expect(removes.map(b => b.getAttribute('aria-label'))).toEqual(['Remove link https://example.org/a', 'Remove link https://example.org/b']);

      (removes[0] as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(component.webLinks()).toEqual(['https://example.org/b']);
      expect(live.textContent?.trim()).toBe('Link removed: https://example.org/a');
    });

    it('AWL §8 keyboard: Enter adds the link, prevents the default action and does not submit the job', () => {
      selectProjectAndSp();
      addFile('doc.pdf', 1000, 'document');
      const input = q('#aiu-web-link-input') as HTMLInputElement;
      input.value = 'https://example.org/report';
      input.dispatchEvent(new Event('input'));
      const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
      input.dispatchEvent(enter);
      fixture.detectChanges();

      expect(component.webLinks()).toEqual(['https://example.org/report']);
      expect(enter.defaultPrevented).toBe(true);
      expect(bilateralApi.POST_bilateralAiJob).not.toHaveBeenCalled();
      expect(component.justSubmittedProjectName()).toBeNull();
    });

    it.each([
      ['invalid_address', 'This is not a valid public web address.'],
      ['blocked_address', 'This address points to a private or restricted network and cannot be used.'],
      ['unreachable', 'We could not open this page. It may need a login or be temporarily unavailable.'],
      ['too_large', 'This page is too large to read.'],
      ['unsupported_content', 'This link is not a readable web page or text document.'],
      ['not_enough_text', 'This page has too little readable text. Pages that load their text with scripts are not supported.'],
    ])('AWL-R-6: reason %s renders its own copy under the link, with the save-as-PDF guidance', (reason, expected) => {
      selectProjectAndSp();
      typeAndAdd('https://example.org/page');
      bilateralApi.POST_bilateralAiJob.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: { response: { code: 'WEB_LINKS_REFUSED', message: 'x', links: [{ url: 'https://example.org/page', reason }] }, statusCode: 400 },
            }),
        ),
      );

      component.onSubmit();
      fixture.detectChanges();

      const reasonEl = q('[data-testid="aiu-web-link-reason"]') as HTMLElement;
      expect(reasonEl.textContent?.trim()).toBe(expected);
      expect(reasonEl.textContent?.trim()).not.toBe('This link could not be used.');
      expect(q('[data-testid="aiu-web-links-refused"]')?.textContent).toContain(
        'You can also open the page, save it as a PDF and upload it as a file.',
      );
      // The remove button points at the reason for screen readers.
      expect(q('[data-testid="aiu-web-link-remove"]')?.getAttribute('aria-describedby')).toBe(reasonEl.id);
      expect(component.webLinks()).toEqual(['https://example.org/page']);
    });

    it('AWL-AC-2 (client): 4 files + text + 2 links blocks the 7th source and sends no request; a forced 7-source state does not submit', () => {
      selectProjectAndSp();
      for (let i = 0; i < 4; i += 1) addFile(`doc${i}.pdf`, 1000, 'document');
      component.contextText.set('some context');
      typeAndAdd('https://example.org/one');
      typeAndAdd('https://example.org/two');

      expect(component.webLinks()).toEqual(['https://example.org/one']);
      expect(component.sourceCount()).toBe(6);
      expect(bilateralApi.POST_bilateralAiJob).not.toHaveBeenCalled();

      // Even if the state is pushed past the cap (e.g. a link set programmatically), submit is a no-op.
      component.webLinks.set(['https://example.org/one', 'https://example.org/two']);
      expect(component.sourceCount()).toBe(7);
      component.onSubmit();
      expect(bilateralApi.POST_bilateralAiJob).not.toHaveBeenCalled();
    });

    it('AWL-R-15 / AWL-AC-4 boundary: exactly 2,048 characters is accepted and 2,049 is refused', () => {
      const prefix = 'https://example.org/';
      const at2048 = prefix + 'a'.repeat(2048 - prefix.length);
      const at2049 = prefix + 'b'.repeat(2049 - prefix.length);
      expect(at2048.length).toBe(2048);
      expect(at2049.length).toBe(2049);

      typeAndAdd(at2049);
      expect(component.webLinks()).toEqual([]);
      expect(q('[data-testid="aiu-web-link-error"]')?.textContent).toContain('The address is too long. The limit is 2,048 characters.');

      typeAndAdd(at2048);
      expect(component.webLinks()).toEqual([at2048]);
      expect(q('[data-testid="aiu-web-link-error"]')).toBeNull();
    });

    it.each(['ftp://example.org/file', 'javascript:alert(1)', 'file:///etc/passwd'])(
      'AWL-R-15 / AWL-AC-4: %s is refused inline as an invalid address and never sent',
      value => {
        selectProjectAndSp();
        typeAndAdd(value);
        expect(component.webLinks()).toEqual([]);
        expect(q('[data-testid="aiu-web-link-error"]')?.textContent).toContain('Enter a valid address that starts with http:// or https://.');
        component.onSubmit();
        expect(bilateralApi.POST_bilateralAiJob).not.toHaveBeenCalled();
      },
    );

    it('AWL-R-15: a duplicate that differs only in URL normalisation (host case) is refused', () => {
      typeAndAdd('https://example.org/page');
      typeAndAdd('https://EXAMPLE.org/page');
      expect(component.webLinks()).toEqual(['https://example.org/page']);
      expect(q('[data-testid="aiu-web-link-error"]')?.textContent).toContain('You already added this link.');
    });

    it('DOCUMENTED LIMITATION (advisory, T-7 review): a 429 without WEB_LINKS_RATE_LIMITED still shows the link-check wording', () => {
      // The spec only requires a neutral message on 429. Today every 429 (e.g. a global throttler on a
      // job with no links) shows the link-check copy. This test pins the current behaviour; it is not a bug.
      selectProjectAndSp();
      addFile('doc.pdf', 1000, 'document');
      bilateralApi.POST_bilateralAiJob.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 429, error: { message: 'ThrottlerException' } })));

      component.onSubmit();
      fixture.detectChanges();

      expect(q('[data-testid="aiu-web-links-rate-limited"]')?.textContent).toContain(
        'Too many link checks in a short time. Please try again in a few minutes.',
      );
      expect(component.fileList().length).toBe(1);
    });
  });
});
