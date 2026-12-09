import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DraftEvidenceListComponent } from './draft-evidence-list.component';
import { BilateralApiService } from '../../../../../../shared/services/api/bilateral-api.service';
import { BilateralAiJob } from '../../../../services/bilateral-ai.interfaces';

/** `AWL-T-8` — the sources list shows web links as anchors and never asks for a signed URL for them. */
describe('DraftEvidenceListComponent', () => {
  let fixture: ComponentFixture<DraftEvidenceListComponent>;
  let signedUrl: jest.Mock;

  function job(overrides: Partial<BilateralAiJob> = {}): BilateralAiJob {
    return {
      job_id: 'job-1',
      user_id: 1,
      center_id: 1,
      project_id: 1,
      program_code: 'SP1',
      bucket_name: 'b',
      document_keys: [],
      audio_keys: [],
      text_context: null,
      status: 'COMPLETED',
      attempts: 1,
      external_interaction_id: null,
      response_snapshot: null,
      result_count: 1,
      error_code: null,
      error_message: null,
      created_date: '2026-09-15T10:00:00.000Z',
      started_date: null,
      completed_date: null,
      last_updated_date: '2026-09-15T10:00:00.000Z',
      ...overrides,
    } as BilateralAiJob;
  }

  function mount(j: BilateralAiJob) {
    signedUrl = jest.fn((key: string) => of({ response: { url: `https://signed.example/${key}` } }));
    TestBed.configureTestingModule({
      imports: [DraftEvidenceListComponent],
      providers: [{ provide: BilateralApiService, useValue: { GET_bilateralAiFileSignedUrl: signedUrl } }],
    });
    fixture = TestBed.createComponent(DraftEvidenceListComponent);
    fixture.componentRef.setInput('job', j);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('AWL-R-14: shows a link as a new-tab anchor and requests a signed URL only for the document', () => {
    const el = mount(job({ document_keys: ['docs/uuid-report.pdf'], web_links: [{ url: 'https://example.org/page', kind: 'html' }] }));

    const anchor = el.querySelector('a[data-testid="del-web-link"]') as HTMLAnchorElement;
    expect(anchor).toBeTruthy();
    expect(anchor.getAttribute('href')).toBe('https://example.org/page');
    expect(anchor.getAttribute('target')).toBe('_blank');
    expect(anchor.getAttribute('rel')).toBe('noopener noreferrer');
    expect(anchor.textContent).toContain('https://example.org/page');
    expect(el.textContent).toContain('Web links (1)');
    expect(signedUrl).toHaveBeenCalledTimes(1);
    expect(signedUrl).toHaveBeenCalledWith('docs/uuid-report.pdf');
  });

  it('a links-only job is evidence (no empty state) and makes no signed-URL request', () => {
    const el = mount(job({ web_links: [{ url: 'https://example.org/page', kind: 'html' }] }));

    expect(el.querySelector('.del-empty')).toBeNull();
    expect(signedUrl).not.toHaveBeenCalled();
    expect(el.textContent).not.toContain('Loading...');
  });

  it('AWL-R-14 security: a javascript: URL injected into job.web_links is sanitized, never a live href', () => {
    const el = mount(job({ web_links: [{ url: 'javascript:alert(1)', kind: 'html' }] }));

    const anchor = el.querySelector('a[data-testid="del-web-link"]') as HTMLAnchorElement;
    expect(anchor).toBeTruthy();
    expect(anchor.getAttribute('href')).toBe('unsafe:javascript:alert(1)');
    expect(anchor.getAttribute('rel')).toBe('noopener noreferrer');
    expect(signedUrl).not.toHaveBeenCalled();
  });

  it('AWL-AC-9: web_links null renders exactly as before: documents group, no web links group', () => {
    const el = mount(job({ document_keys: ['docs/uuid-report.pdf'], web_links: null }));

    expect(el.textContent).toContain('Documents (1)');
    expect(el.textContent).not.toContain('Web links');
    expect(el.querySelector('[data-testid="del-web-link"]')).toBeNull();
  });
});
