import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ResultsApiService } from './results-api.service';
import { environment } from '../../../../environments/environment';
import { SaveButtonService } from '../../../custom-fields/save-button/save-button.service';
import { ResultToResultInterfaceToc } from '../../../../app/pages/results/pages/result-detail/pages/rd-theory-of-change/model/theoryOfChangeBody';
import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { PartnersBody } from '../../../pages/results/pages/result-detail/pages/rd-partners/models/partnersBody';
import { UserLastLoginRow } from '../../interfaces/user.interface';
import { BilateralOverviewService } from '../../../pages/bilateral/services/bilateral-overview.service';

describe('ResultsApiService', () => {
  let service: ResultsApiService;

  let httpMock: HttpTestingController;
  let mockResponse: any;
  const mockSaveButtonService = {
    isCreatingPipe: jest.fn().mockReturnValue(observable => observable),
    isGettingSectionPipe: jest.fn().mockReturnValue(observable => observable),
    isSavingPipe: jest.fn().mockReturnValue(observable => observable),
    showSaveSpinner: jest.fn(),
    isSavingPipeNextStep: jest.fn().mockReturnValue(observable => observable)
  };
  beforeEach(() => {
    mockResponse = {
      response: [
        {
          id: '1'
        }
      ]
    };
    TestBed.configureTestingModule({
      providers: [{ provide: SaveButtonService, useValue: mockSaveButtonService }, ResultsApiService],
      imports: [HttpClientTestingModule]
    });

    service = TestBed.inject(ResultsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('GET_AllResultLevel', () => {
    it('should call GET_AllResultLevel and return expected data', done => {
      service.GET_AllResultLevel().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}levels/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_TypeByResultLevel', () => {
    it('should call GET_TypeByResultLevel and return expected data', done => {
      service.GET_TypeByResultLevel().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}type-by-level/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_AllResults', () => {
    it('should call GET_AllResults and return expected data', done => {
      service.GET_AllResults().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_AllResultsWithUseRole', () => {
    it('should call GET_AllResultsWithUseRole and map response correctly', done => {
      const userId = 'userId';
      mockResponse = {
        response: {
          items: [
            {
              id: '1',
              result_code: '1001',
              create_last_name: 'Doe',
              create_first_name: 'John'
            }
          ]
        }
      };

      service.GET_AllResultsWithUseRole(userId).subscribe(result => {
        expect(result).toEqual({
          response: {
            items: [
              {
                id: 1,
                result_code: 1001,
                full_name: 'Doe John',
                create_first_name: 'John',
                create_last_name: 'Doe'
              }
            ]
          }
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/all/roles/filter/${userId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCH_DeleteResult', () => {
    it('should call PATCH_DeleteResult and send a DELETE request', done => {
      mockResponse = {
        response: {
          status: 200
        }
      };
      const resultIdToDelete = '123';

      service.PATCH_DeleteResult(resultIdToDelete).subscribe(result => {
        expect(result).toBeTruthy();
        done();
      });

      const req = httpMock.expectOne(`${service.baseApiBaseUrl}manage-data/result/${resultIdToDelete}/delete`);
      expect(req.request.method).toBe('DELETE');
      req.flush(mockResponse);
    });

    // P2-3856 — the one request every delete path shares is where the Overview cache is dropped.
    it('invalidates the Center Overview cache once, after a successful delete', () => {
      const invalidateAll = jest.spyOn(TestBed.inject(BilateralOverviewService), 'invalidateAll').mockImplementation(() => {});

      service.PATCH_DeleteResult('123').subscribe();
      expect(invalidateAll).not.toHaveBeenCalled(); // not before the server answers

      httpMock.expectOne(`${service.baseApiBaseUrl}manage-data/result/123/delete`).flush({ response: { status: 200 } });
      expect(invalidateAll).toHaveBeenCalledTimes(1);
    });

    it('leaves the Center Overview cache untouched when the delete fails (e.g. 409)', () => {
      const invalidateAll = jest.spyOn(TestBed.inject(BilateralOverviewService), 'invalidateAll').mockImplementation(() => {});

      service.PATCH_DeleteResult('123').subscribe({ error: () => {} });
      httpMock
        .expectOne(`${service.baseApiBaseUrl}manage-data/result/123/delete`)
        .flush({ message: 'has links' }, { status: 409, statusText: 'Conflict' });

      expect(invalidateAll).not.toHaveBeenCalled();
    });
  });

  describe('POST_resultCreateHeader', () => {
    it('should call POST_resultCreateHeader, send a POST request and should call isCreatingPipe', done => {
      const mockBody = {
        initiative_id: 0,
        result_type_id: 0,
        result_name: '',
        result_level_id: '',
        handler: ''
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isCreatingPipe');

      service.POST_resultCreateHeader(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}create/header`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_allGenderTag', () => {
    it('should call GET_allGenderTag and map response correctly', done => {
      mockResponse = {
        response: [{ id: 2, title: 'title' }]
      };

      service.GET_allGenderTag().subscribe(result => {
        expect(result).toEqual({
          response: [{ id: 2, full_name: '(1) title', title: 'title' }]
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}gender-tag-levels/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_newInstitutionTypes', () => {
    it('should call GET_newInstitutionTypes and return expected data', done => {
      service.GET_newInstitutionTypes().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/institutions-type/new`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_legacyInstitutionTypes', () => {
    it('should call GET_legacyInstitutionTypes and return expected data', done => {
      service.GET_legacyInstitutionTypes().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/institutions-type/legacy`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_allInstitutionTypes', () => {
    it('should call GET_allInstitutionTypes and return expected data', done => {
      service.GET_allInstitutionTypes().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/institutions-type/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_allChildlessInstitutionTypes', () => {
    it('should call GET_allChildlessInstitutionTypes and return expected data', done => {
      service.GET_allChildlessInstitutionTypes().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/institutions-type/childless`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_allInstitutions', () => {
    it('should call GET_allInstitutions and map response correctly', done => {
      mockResponse = {
        response: [
          {
            institutions_id: 1,
            institutions_acronym: 'ABC',
            institutions_name: 'institutions_name',
            headquarter_name: 'HQ'
          }
        ]
      };
      service.GET_allInstitutions().subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              institutions_id: 1,
              institutions_acronym: 'ABC',
              institutions_name: 'institutions_name',
              headquarter_name: 'HQ',
              full_name: '(Id:1) <strong>ABC</strong>  -  institutions_name - HQ'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/institutions/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });

    it('should call GET_allInstitutions and map response correctly when institutions_acronym is not in the response', done => {
      mockResponse = {
        response: [
          {
            institutions_id: 1,
            institutions_name: 'institutions_name',
            headquarter_name: 'HQ'
          }
        ]
      };
      service.GET_allInstitutions().subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              institutions_id: 1,
              institutions_name: 'institutions_name',
              headquarter_name: 'HQ',
              full_name: '(Id:1) <strong></strong>  institutions_name - HQ'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/institutions/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_generalInformationByResultId', () => {
    it('should call GET_generalInformationByResultId, return expected data and should call isGettingSectionPipe', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GET_generalInformationByResultId().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/general-information/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCH_generalInformation', () => {
    it('should call PATCH_generalInformation, return expected data and should call isGettingSectionPipe and isSavingPipe', done => {
      const mockBody = {
        result_type_name: 'result_type_name',
        result_level_name: 'result_level_name',
        result_id: 1,
        initiative_id: 1,
        result_type_id: 1,
        result_level_id: 1,
        result_name: 'result_name',
        result_description: 'result_description',
        gender_tag_id: 1,
        climate_change_tag_id: 1,
        institutions: [],
        institutions_type: [],
        krs_url: 'krs_url',
        is_krs: false,
        reporting_year: '2023',
        lead_contact_person: 'lead_contact_person',
        nutrition_tag_level_id: 1,
        environmental_biodiversity_tag_level_id: 1,
        poverty_tag_level_id: 1,
        is_discontinued: false,
        discontinued_options: [],
        is_replicated: false,
        result_code: 200,
        gender_impact_area_id: 1,
        climate_impact_area_id: 1,
        nutrition_impact_area_id: 1,
        environmental_biodiversity_impact_area_id: 1,
        poverty_impact_area_id: 1,
        lead_contact_person_data: {
          cn: 'John Doe',
          displayName: 'John Doe',
          display_name: 'John Doe',
          mail: 'john.doe@cgiar.org',
          sAMAccountName: 'jdoe',
          givenName: 'John',
          sn: 'Doe',
          userPrincipalName: 'john.doe@cgiar.org',
          title: 'Senior Researcher',
          department: 'Research Department',
          company: 'CGIAR',
          manager: 'CN=Jane Smith,OU=Users,DC=cgiar,DC=org',
          employeeID: '12345',
          employeeNumber: 'EMP001',
          employeeType: 'Full-time',
          description: 'Senior researcher in agricultural sciences',
          formattedName: 'Doe, John (john.doe@cgiar.org)'
        }
      };
      const spyShowSaveSpinner = jest.spyOn(mockSaveButtonService, 'showSaveSpinner');
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.PATCH_generalInformation(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}create/general-information`);
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();
      expect(spyShowSaveSpinner).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_resultById', () => {
    it('should call GET_resultById and return expected data', done => {
      service.GET_resultById().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  // ── ACS-TEST-1 (docs/specs/bugfix/achieved-counts-submitted, ACS-T-1) ─────────────────────
  // Regression test: `GET_TocResultsByAowId` must pipe its response through the (not-yet-wired)
  // achieved display-basis normaliser (design.md §8.1, ACS-DD-1) so a Submitted-not-yet-QA'd
  // indicator reads `actual_achieved_value_sum` 1, not 0, once the pipe is in place. The fixture
  // is inlined here rather than importing the not-yet-existing `achieved-display-basis` helper
  // (per the Leader's brief) so this file's other, already-passing cases keep compiling.
  describe('GET_TocResultsByAowId', () => {
    it('emits actual_achieved_value_sum 1 for a submitted-only indicator once the display-basis pipe is wired', done => {
      const fixture = {
        response: {
          tocResults: [
            {
              toc_result_id: 1,
              indicators: [
                {
                  indicator_id: 1,
                  actual_achieved_value_sum: 0,
                  achieved_value_sum: 1,
                  progress_percentage: '0%',
                  achieved_progress_percentage: '100%',
                },
              ],
            },
          ],
        },
      };

      service.GET_TocResultsByAowId('SP01').subscribe((response: any) => {
        // Fails today: the method returns the raw HTTP response untouched, so this stays 0.
        expect(response.response.tocResults[0].indicators[0].actual_achieved_value_sum).toBe(1);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/toc-results?program=SP01`);
      expect(req.request.method).toBe('GET');

      req.flush(fixture);
    });
  });

  describe('GET_depthSearch', () => {
    it('should call GET_depthSearch and unwrap the response array', done => {
      const title = 'title';
      service.GET_depthSearch(title).subscribe(response => {
        expect(response).toEqual([{ id: '1', title: 'title', legacy: '0', version_id: 5, is_legacy: false }]);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/depth-search/${title}`);
      expect(req.request.method).toBe('GET');

      req.flush({ response: [{ id: '1', title: 'title', legacy: '0', version_id: '5' }] });
    });

    // P2-3527 — the backend takes the title as a path segment, so a title with a slash or a percent
    // sign has to be encoded or the request never reaches the route.
    it('encodes the title and forwards type and limit', done => {
      service.GET_depthSearch('a/b 100%', 'Innovation', 10).subscribe(() => done());

      const req = httpMock.expectOne(r => r.url === `${service.apiBaseUrl}get/depth-search/${encodeURIComponent('a/b 100%')}`);
      expect(req.request.params.get('type')).toBe('Innovation');
      expect(req.request.params.get('limit')).toBe('10');

      req.flush({ response: [] });
    });

    // P2-3527 — the backend answers 404 when nothing matches. That is an empty list, not a failed
    // search: turning it into an error would light up the "we could not check" warning (P2-3526).
    it('treats the backend 404 as an empty list instead of an error', done => {
      service.GET_depthSearch('nothing matches this').subscribe({
        next: response => {
          expect(response).toEqual([]);
          done();
        },
        error: () => done.fail('404 must not surface as an error')
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/depth-search/nothing%20matches%20this`);
      req.flush({ response: {}, message: 'Results Not Found' }, { status: 404, statusText: 'Not Found' });
    });

    // P2-3527 — MySQL bigints arrive as strings; the phase lookup compares with ===, so without the
    // coercion every suggestion renders as "does not exist in this reporting phase".
    it('coerces version_id to a number and derives is_legacy', done => {
      service.GET_depthSearch('title').subscribe(response => {
        expect(response[0].version_id).toBe(12);
        expect(response[0].is_legacy).toBe(false);
        expect(response[1].version_id).toBeNull();
        expect(response[1].is_legacy).toBe(true);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/depth-search/title`);
      req.flush({
        response: [
          { id: '1', legacy: '0', version_id: '12' },
          { id: 'IN-2239', legacy: '1', version_id: null }
        ]
      });
    });
  });

  describe('GET_checkTitleUniqueness', () => {
    it('should call check-title-uniqueness with title query param', done => {
      const title = 'Unique Title';
      service.GET_checkTitleUniqueness(title).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        r =>
          r.url === `${service.apiBaseUrl}check-title-uniqueness` &&
          r.params.get('title') === title
      );
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('excludeResultId')).toBeNull();
      req.flush(mockResponse);
    });

    it('should include excludeResultId when provided', done => {
      service.GET_checkTitleUniqueness('Title', 42).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        r =>
          r.url === `${service.apiBaseUrl}check-title-uniqueness` &&
          r.params.get('title') === 'Title' &&
          r.params.get('excludeResultId') === '42'
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_ostMeliaStudiesByResultId', () => {
    it('should call GET_ostMeliaStudiesByResultId and return expected data', done => {
      service.GET_ostMeliaStudiesByResultId().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}melia-studies/get/all/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCH_partnersSection', () => {
    it('should call PATCH_partnersSection, return expected data and should call isSavingPipe', done => {
      const mockBody: PartnersBody = {
        no_applicable_partner: false,
        mqap_institutions: [],
        institutions: [],
        contributing_center: [],
        contributing_np_projects: [],
        is_lead_by_partner: false
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.PATCH_partnersSection(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}results-by-institutions/create/partners/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCH_knowledgeProductSection', () => {
    it('should call PATCH_knowledgeProductSection, return expected data should call isSavingPipe', done => {
      const mockBody = {
        isMeliaProduct: false,
        ostSubmitted: false,
        ostMeliaId: 1,
        clarisaMeliaTypeId: 1
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.PATCH_knowledgeProductSection(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}results-knowledge-products/upsert/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_partnersSection', () => {
    it('should call GET_partnersSection and should call isGettingSectionPipe', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GET_partnersSection().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}results-by-institutions/partners/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_AllPrmsGeographicScope', () => {
    it('should call GET_AllPrmsGeographicScope and return expected data', done => {
      service.GET_AllPrmsGeographicScope().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/geographic-scope/get/all/prms`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_ClarisaQaToken', () => {
    it('should call GET_ClarisaQaToken and return expected data', done => {
      const offcial_code = 1;
      service.GET_ClarisaQaToken(offcial_code).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/clarisa/qa/token/${offcial_code}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_QaSpLink (P2-3911)', () => {
    it('requests a code for the program with the programCode query param', () => {
      service.GET_QaSpLink('SP01').subscribe();

      const req = httpMock.expectOne(r => r.url === `${environment.apiBaseUrl}api/qa/sp-link`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('programCode')).toBe('SP01');
      req.flush({ response: { code: 'x', expiresAt: 'y' } });
    });

    it('omits programCode when none is given (admin without a program)', () => {
      service.GET_QaSpLink(null).subscribe();

      const req = httpMock.expectOne(r => r.url === `${environment.apiBaseUrl}api/qa/sp-link`);
      expect(req.request.params.has('programCode')).toBe(false);
      req.flush({ response: { code: 'x', expiresAt: 'y' } });
    });
  });

  describe('GET_AllCLARISARegions', () => {
    it('should call GET_AllCLARISARegions and return expected data', done => {
      service.GET_AllCLARISARegions().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/regions/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('POST_partnerRequest', () => {
    it('should call POST_partnerRequest and return expected data', done => {
      const mockBody = {
        name: 'name',
        acronym: 'ABC',
        institutionTypeCode: 'type',
        hqCountryIso: 'iso',
        websiteLink: 'link',
        externalUserMail: 'mail@mail.com',
        externalUserName: 'name',
        externalUserComments: 'comments',
        platformUrl: 'url'
      };
      service.POST_partnerRequest(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const expectedUrl = `${environment.apiBaseUrl}api/clarisa/partner-request/${service.currentResultId}`;

      const req = httpMock.expectOne(expectedUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockBody);

      req.flush(mockResponse);
    });

    it('should call POST_partnerRequest,return expected data when ipsrDataControlSE.inIpsr exists', done => {
      const mockBody = {
        name: 'name',
        acronym: 'ABC',
        institutionTypeCode: 'type',
        hqCountryIso: 'iso',
        websiteLink: 'link',
        externalUserMail: 'mail@mail.com',
        externalUserName: 'name',
        externalUserComments: 'comments',
        platformUrl: 'url'
      };
      service.ipsrDataControlSE.inIpsr = {};
      service.POST_partnerRequest(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const expectedUrl = `${environment.apiBaseUrl}api/clarisa/partner-request/${service.ipsrDataControlSE.resultInnovationId}`;

      const req = httpMock.expectOne(expectedUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockBody);

      req.flush(mockResponse);
    });
  });

  describe('GET_AllCLARISACountries', () => {
    it('should call GET_AllCLARISACountries and map response correctly', done => {
      mockResponse = {
        response: [
          { iso_alpha_2: 'US', name: 'United States' },
          { iso_alpha_2: 'CA', name: 'Canada' }
        ]
      };
      service.GET_AllCLARISACountries().subscribe(response => {
        expect(response).toEqual({
          response: [
            { iso_alpha_2: 'US', name: 'United States', full_name: 'US - United States' },
            { iso_alpha_2: 'CA', name: 'Canada', full_name: 'CA - Canada' }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/countries/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_AllCLARISACenters', () => {
    it('should call GET_AllCLARISACenters and map response correctly', done => {
      mockResponse = {
        response: [
          {
            code: 'C1',
            acronym: 'ACR1',
            name: 'Center 1'
          }
        ]
      };
      service.GET_AllCLARISACenters().subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              code: 'C1',
              acronym: 'ACR1',
              name: 'Center 1',
              lead_center: 'C1',
              full_name: '<strong>ACR1 - </strong> Center 1'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/centers/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_AllWithoutResults', () => {
    it('should call GET_AllWithoutResults and map response correctly', done => {
      mockResponse = {
        response: [
          {
            official_code: 'IC1',
            short_name: 'Init1',
            name: 'Initiative 1'
          }
        ]
      };
      service.GET_AllWithoutResults().subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              official_code: 'IC1',
              short_name: 'Init1',
              name: 'Initiative 1',
              full_name: 'IC1 - <strong>Init1</strong> - Initiative 1'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/initiatives/get/all/without/result/${service.currentResultId}/undefined`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCH_geographicSection', () => {
    it('should call PATCH_geographicSection and return expected data', done => {
      const mockBody = {
        scope_id: 1,
        has_countries: false,
        has_regions: false,
        regions: [],
        countries: [],
        geo_scope_id: 2
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCH_geographicSection(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}update/geographic/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_geographicSection', () => {
    it('should call GET_geographicSection and return expected data', done => {
      service.GET_geographicSection().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/geographic/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_resultsLinked', () => {
    it('should call GET_resultsLinked and return expected data when isIpsr is true', done => {
      const isIpsr = true;
      service.GET_resultsLinked(isIpsr).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}linked/get/${service.ipsrDataControlSE.resultInnovationId}`);
      expect(req.request.method).toBe('GET');
      expect(isIpsr).toBeTruthy();

      req.flush(mockResponse);
    });

    it('should call GET_resultsLinked and return expected data when isIpsr is false', done => {
      const isIpsr = false;
      service.GET_resultsLinked(isIpsr).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}linked/get/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(isIpsr).toBeFalsy();

      req.flush(mockResponse);
    });
  });

  describe('POST_resultsLinked', () => {
    it('should call POST_resultsLinked and return expected data when isIpsr is true', done => {
      const mockBody = {
        links: [],
        legacy_link: [],
        linkedInnovation: {
          linked_innovation_dev: false,
          linked_innovation_use: false
        }
      };
      const isIpsr = true;
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.POST_resultsLinked(mockBody, isIpsr).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}linked/create/${service.ipsrDataControlSE.resultInnovationId}`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockBody);
      expect(isIpsr).toBeTruthy();
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });

    it('should call POST_resultsLinked and return expected data when isIpsr is false', done => {
      const mockBody = {
        links: [],
        legacy_link: [],
        linkedInnovation: {
          linked_innovation_dev: false,
          linked_innovation_use: false
        }
      };
      const isIpsr = false;
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.POST_resultsLinked(mockBody, isIpsr).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}linked/create/${service.currentResultId}`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockBody);
      expect(isIpsr).toBeFalsy();
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_evidences', () => {
    it('should call GET_evidences and return expected data', done => {
      service.GET_evidences().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}evidences/get/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('POST_evidences', () => {
    it('should call POST_evidences and return expected data', done => {
      const mockBody = {
        result_id: 1,
        evidences: [],
        gender_tag_level: 'Gender',
        climate_change_tag_level: 'Climate Change Tag',
        nutrition_tag_level: 'Nutrition ',
        environmental_biodiversity_tag_level: 'Tag',
        poverty_tag_level: 'Poverty Tag'
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.POST_evidences(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}evidences/create/${service.currentResultId}`);
      expect(req.request.method).toBe('POST');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PUT_loadFileInUploadSession', () => {
    it('should call PUT_loadFileInUploadSession with correct arguments', () => {
      const mockFile = new File([''], 'filename', { type: 'text/html' });
      const mockLink = 'http://example.com';

      service.PUT_loadFileInUploadSession(mockFile, mockLink);

      const req = httpMock.expectOne(mockLink);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toBe(mockFile);

      const expectedHeaders = new HttpHeaders({
        'Content-Type': 'application/octet-stream',
        'Content-Range': `bytes 0-${mockFile.size - 1}/${mockFile.size}`,
        eampleee: 'asasas'
      });
      expect(req.request.headers.keys()).toEqual(expectedHeaders.keys());
    });
  });

  /**
   * P2-3318 — the header IS the contract here: Graph validates `Content-Range` against the session
   * and rejects the fragment on any mismatch, so the exact bytes-start-end/total string is pinned.
   */
  describe('PUT_loadFileFragmentInUploadSession', () => {
    it('should PUT the fragment with its own Content-Range and no leftover header', () => {
      const fragment = new Blob(['abc']);
      const mockLink = 'http://example.com';

      service.PUT_loadFileFragmentInUploadSession(fragment, mockLink, 10485760, 20971519, 65011712);

      const req = httpMock.expectOne(mockLink);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toBe(fragment);
      expect(req.request.headers.get('Content-Range')).toBe('bytes 10485760-20971519/65011712');
      expect(req.request.headers.get('Content-Type')).toBe('application/octet-stream');
      expect(req.request.headers.keys().sort()).toEqual(['Content-Range', 'Content-Type']);
    });
  });

  describe('GET_loadFileInUploadSession', () => {
    it('should call GET_loadFileInUploadSession with correct arguments', () => {
      const mockLink = 'http://example.com';

      service.GET_loadFileInUploadSession(mockLink);

      const req = httpMock.expectOne(mockLink);
      expect(req.request.method).toBe('GET');
    });
  });

  describe('POST_createUploadSession', () => {
    it('should call POST_createUploadSession with correct arguments', () => {
      const mockBody = { fileName: 'testFile', resultId: '123', count: 0 };

      service.POST_createUploadSession(mockBody);

      const req = httpMock.expectOne(`${service.apiBaseUrl}evidences/createUploadSession`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockBody);
    });
  });

  describe('POST_toc', () => {
    it('should call POST_toc and return expected data', done => {
      const mockBody = {
        result_id: 1,
        contributing_initiatives: [],
        contributing_np_projects: [],
        contributing_center: [],
        result_toc_result: new ResultToResultInterfaceToc(),
        contributors_result_toc_result: [],
        impacts: [],
        pending_contributing_initiatives: 'pending',
        contributing_and_primary_initiative: 'contributing',
        bodyNewTheoryOfChanges: [],
        impactsTarge: [],
        sdgTargets: [],
        bodyActionArea: [],
        planned_result: true
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.POST_toc(mockBody as any).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}toc/create/toc/result/${service.currentResultId}`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_mqapValidation', () => {
    it('should call GET_mqapValidation and return expected data', done => {
      const handle = 'handle';
      service.GET_mqapValidation(handle).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}results-knowledge-products/mqap?handle=${handle}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_resultknowledgeProducts', () => {
    it('should call GET_resultknowledgeProducts and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GET_resultknowledgeProducts().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}results-knowledge-products/get/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCH_resyncKnowledgeProducts', () => {
    it('should call PATCH_resyncKnowledgeProducts and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.PATCH_resyncKnowledgeProducts().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}results-knowledge-products/resync/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('POST_createWithHandle', () => {
    it('should call POST_createWithHandle and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isCreatingPipe');
      const mockBody = {};
      service.POST_createWithHandle(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}results-knowledge-products/create`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCH_createWithHandleChangeType', () => {
    it('should call PATCH_createWithHandleChangeType and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isCreatingPipe');
      const mockBody = {};
      const init_id = 1;
      service.PATCH_createWithHandleChangeType(mockBody, init_id).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/manage-data/change/result/${init_id}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_toc', () => {
    it('should call GET_toc and map response correctly when initiative.short_name exists', done => {
      mockResponse = {
        response: {
          contributing_initiatives: {
            accepted_contributing_initiatives: [
              {
                official_code: 'IC1',
                short_name: 'Init1',
                initiative_name: 'Initiative 1'
              }
            ],
            pending_contributing_initiatives: [
              {
                official_code: 'IC1',
                short_name: 'Init1',
                initiative_name: 'Initiative 1'
              }
            ]
          }
        }
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.GET_toc().subscribe(response => {
        expect(response).toEqual({
          response: {
            contributing_initiatives: {
              accepted_contributing_initiatives: [
                {
                  official_code: 'IC1',
                  short_name: 'Init1',
                  initiative_name: 'Initiative 1',
                  full_name: 'IC1 - <strong>Init1</strong> - Initiative 1'
                }
              ],
              pending_contributing_initiatives: [
                {
                  official_code: 'IC1',
                  short_name: 'Init1',
                  initiative_name: 'Initiative 1'
                }
              ]
            }
          }
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}toc/get/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });

    it('should call GET_toc and map response correctly when initiative.short_name does not exist', done => {
      mockResponse = {
        response: {
          contributing_initiatives: {
            accepted_contributing_initiatives: [
              {
                official_code: 'IC1',
                initiative_name: 'Initiative 1'
              }
            ],
            pending_contributing_initiatives: [
              {
                official_code: 'IC1',
                initiative_name: 'Initiative 1'
              }
            ]
          }
        }
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.GET_toc().subscribe(response => {
        expect(response).toEqual({
          response: {
            contributing_initiatives: {
              accepted_contributing_initiatives: [
                {
                  official_code: 'IC1',
                  initiative_name: 'Initiative 1',
                  full_name: 'IC1 - <strong></strong> - Initiative 1'
                }
              ],
              pending_contributing_initiatives: [
                {
                  official_code: 'IC1',
                  initiative_name: 'Initiative 1'
                }
              ]
            }
          }
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}toc/get/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_centers', () => {
    it('should call GET_centers and return expected data', done => {
      service.GET_centers().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/centers/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('Get_indicator', () => {
    it('should call Get_indicator and return expected data when currentResultId is null', done => {
      const id_toc = 'id_toc';
      const init = 'init';
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.Get_indicator(id_toc, init).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });
      const expectedUrl = `${service.apiBaseUrl}toc/get/indicator/${id_toc}/result/${service.ipsrDataControlSE.resultInnovationId}/initiative/${init}`;
      const req = httpMock.expectOne(expectedUrl);
      expect(req.request.method).toBe('GET');
      expect(service.currentResultId).toBeNull();
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
    it('should call Get_indicator and return expected data when currentResultId is not null', done => {
      const id_toc = 'id_toc';
      const init = 'init';
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.currentResultId = 1;

      service.Get_indicator(id_toc, init).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });
      const expectedUrl = `${service.apiBaseUrl}toc/get/indicator/${id_toc}/result/${service.currentResultId}/initiative/${init}`;
      const req = httpMock.expectOne(expectedUrl);
      expect(req.request.method).toBe('GET');
      expect(service.currentResultId).not.toBeNull();
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('get_vesrsionDashboard', () => {
    it('should call get_vesrsionDashboard and return expected data when ipsrDataControlSE.inIpsr exists', done => {
      const init = 'init';
      service.ipsrDataControlSE.inIpsr = 1;
      service.get_vesrsionDashboard(init).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${service.apiBaseUrl}toc/get/version/${service.ipsrDataControlSE.resultInnovationId}/initiative/${init}/resultToc`
      );
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });

    it('should call get_vesrsionDashboard and return expected data when ipsrDataControlSE.inIpsr does not exist', done => {
      const init = 'init';
      service.get_vesrsionDashboard(init).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}toc/get/version/${service.currentResultId}/initiative/${init}/resultToc`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_resultActionArea', () => {
    it('should call GET_resultActionArea and return expected data', done => {
      const resultId = 'resultId';
      const initiative = 'initiative';
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.GET_resultActionArea(resultId, initiative).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}toc/get/result/${resultId}/initiative/${initiative}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCH_innovationUse', () => {
    it('should call PATCH_innovationUse and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.PATCH_innovationUse(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}summary/innovation-use/create/result/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_innovationUse', () => {
    it('should call GET_innovationUse and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.GET_innovationUse().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}summary/innovation-use/get/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCH_capacityDevelopent', () => {
    it('should call PATCH_capacityDevelopent and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.PATCH_capacityDevelopent(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}summary/capacity-developent/create/result/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_capacityDevelopent', () => {
    it('should call GET_capacityDevelopent and map response correctly when institution.institutions_acronym exists', done => {
      mockResponse = {
        response: {
          institutions: [
            {
              institutions_id: 1,
              institutions_acronym: 'ABC',
              institutions_name: 'Institution 1'
            }
          ]
        }
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.GET_capacityDevelopent().subscribe(response => {
        expect(response).toEqual({
          response: {
            institutions: [
              {
                full_name: '(Id:1) <strong>ABC</strong>  -  Institution 1',
                institutions_acronym: 'ABC',
                institutions_id: 1,
                institutions_name: 'Institution 1'
              }
            ]
          }
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}summary/capacity-developent/get/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
    it('should call GET_capacityDevelopent and map response correctly when institution.institutions_acronym does not exist', done => {
      mockResponse = {
        response: {
          institutions: [
            {
              institutions_id: 1,
              institutions_name: 'Institution 1'
            }
          ]
        }
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.GET_capacityDevelopent().subscribe(response => {
        expect(response).toEqual({
          response: {
            institutions: [
              {
                full_name: '(Id:1) <strong></strong>  Institution 1',
                institutions_id: 1,
                institutions_name: 'Institution 1'
              }
            ]
          }
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}summary/capacity-developent/get/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_capdevsTerms', () => {
    it('should call GET_capdevsTerms and return expected data', done => {
      service.GET_capdevsTerms().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}capdevs-terms/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_capdevsDeliveryMethod', () => {
    it('should call GET_capdevsDeliveryMethod and return expected data', done => {
      service.GET_capdevsDeliveryMethod().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}capdevs-delivery-methods/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_AllInitiatives', () => {
    it('should call GET_AllInitiatives and map response correctly', done => {
      mockResponse = {
        response: [
          {
            id: 1,
            official_code: 'ABC',
            short_name: 'Init1',
            name: 'Initiative 1'
          }
        ]
      };
      service.GET_AllInitiatives().subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              id: 1,
              initiative_id: 1,
              full_name: 'ABC - <strong>Init1</strong> - Initiative 1',
              official_code: 'ABC',
              short_name: 'Init1',
              name: 'Initiative 1'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/initiatives`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });

    it('should call GET_AllInitiatives with portfolioId and map response correctly', done => {
      mockResponse = {
        response: [
          {
            id: 2,
            official_code: 'DEF',
            short_name: 'Init2',
            name: 'Initiative 2'
          }
        ]
      };
      service.GET_AllInitiatives('p22').subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              id: 2,
              initiative_id: 2,
              full_name: 'DEF - <strong>Init2</strong> - Initiative 2',
              official_code: 'DEF',
              short_name: 'Init2',
              name: 'Initiative 2'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/initiatives/p22`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_clarisaInnovationType', () => {
    it('should call GET_clarisaInnovationType and map response correctly', done => {
      mockResponse = {
        response: [
          {
            id: 1,
            name: 'Innovation Type 1',
            definition: 'Definition 1'
          }
        ]
      };
      service.GET_clarisaInnovationType().subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              id: 1,
              name: 'Innovation Type 1',
              definition: 'Definition 1',
              extraInformation: '<strong>Innovation Type 1</strong> <br> <div class="select_item_description">Definition 1</div>'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/innovation-type/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_clarisaInnovationCharacteristics', () => {
    it('should call GET_clarisaInnovationCharacteristics and map response correctly', done => {
      mockResponse = {
        response: [
          {
            id: 1,
            name: 'Innovation Characteristic 1',
            definition: 'Definition 1'
          }
        ]
      };
      service.GET_clarisaInnovationCharacteristics().subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              id: 1,
              name: 'Innovation Characteristic 1',
              definition: 'Definition 1',
              extraInformation: '<strong>Innovation Characteristic 1</strong> <br> <div class="select_item_description">Definition 1</div>'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/innovation-characteristics/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_clarisaInnovationReadinessLevels', () => {
    it('should call GET_clarisaInnovationReadinessLevels and return expected data', done => {
      service.GET_clarisaInnovationReadinessLevels().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/innovation-readiness-levels/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCH_innovationDev', () => {
    it('should call PATCH_innovationDev and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCH_innovationDev(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}summary/innovation-dev/create/result/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_innovationDev', () => {
    it('should call GET_innovationDev and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GET_innovationDev().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}summary/innovation-dev/get/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCH_policyChanges', () => {
    it('should call PATCH_policyChanges and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCH_policyChanges(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}summary/policy-changes/create/result/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_policyChangesQuestions', () => {
    it('should call GET_policyChangesQuestions and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GET_policyChangesQuestions().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}questions/policy-change/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_policyChanges', () => {
    it('should call GET_policyChanges and map response correctly when institution.institutions_acronym exists', done => {
      mockResponse = {
        response: {
          institutions: [
            {
              institutions_id: 1,
              institutions_acronym: 'ACR',
              institutions_name: 'Institution 1'
            }
          ]
        }
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.GET_policyChanges().subscribe(response => {
        expect(response).toEqual({
          response: {
            institutions: [
              {
                institutions_id: 1,
                institutions_acronym: 'ACR',
                institutions_name: 'Institution 1',
                full_name: '(Id:1) <strong>ACR</strong>  -  Institution 1'
              }
            ]
          }
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}summary/policy-changes/get/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });

    it('should call GET_policyChanges and map response correctly when institution.institutions_acronym does not exist', done => {
      mockResponse = {
        response: {
          institutions: [
            {
              institutions_id: 1,
              institutions_name: 'Institution 1'
            }
          ]
        }
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.GET_policyChanges().subscribe(response => {
        expect(response).toEqual({
          response: {
            institutions: [
              {
                institutions_id: 1,
                institutions_name: 'Institution 1',
                full_name: '(Id:1) <strong></strong>  Institution 1'
              }
            ]
          }
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}summary/policy-changes/get/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_clarisaPolicyTypes', () => {
    it('should call GET_clarisaPolicyTypes and return expected data', done => {
      service.GET_clarisaPolicyTypes().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/policy-types/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_clarisaPolicyStages', () => {
    it('should call GET_clarisaPolicyStages and map response correctly', done => {
      mockResponse = {
        response: [
          {
            name: 'Stage 1',
            definition: 'Definition 1'
          }
        ]
      };
      service.GET_clarisaPolicyStages().subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              name: 'Stage 1',
              definition: 'Definition 1',
              full_name: '<strong>Stage 1</strong> - Definition 1'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/policy-stages/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_AllClarisaImpactAreaIndicators', () => {
    it('should call GET_AllClarisaImpactAreaIndicators and return expected data', done => {
      service.GET_AllClarisaImpactAreaIndicators().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/impact-area-indicators/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_AllLarisaImpactArea', () => {
    it('should call GET_AllLarisaImpactArea and return expected data', done => {
      service.GET_AllLarisaImpactArea().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/impact-area/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_AllglobalTarget', () => {
    it('should call GET_AllglobalTarget and return expected data', done => {
      service.GET_AllglobalTarget().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/global-target/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_allClarisaMeliaStudyTypes', () => {
    it('should call GET_allClarisaMeliaStudyTypes and return expected data', done => {
      service.GET_allClarisaMeliaStudyTypes().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/melia-study-type/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('POST_createRequest', () => {
    it('should call POST_createRequest and return expected data', done => {
      const mockBody = {};
      service.POST_createRequest(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/create/${service.currentResultId}`);
      expect(req.request.method).toBe('POST');

      req.flush(mockResponse);
    });
  });

  describe('GET_allRequest', () => {
    it('should call GET_allRequest and return expected data', done => {
      service.GET_allRequest().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/received`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_reportingList', () => {
    it('should call GET_reportingList, set correct dynamicBaseUrl and return expected data if is NOT inIPSR', done => {
      service.ipsrDataControlSE.inIpsr = false;

      service.GET_reportingList().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/reporting/list`);
      expect(req.request.method).toBe('POST');

      req.flush(mockResponse);
    });

    it('should call GET_reportingList, set correct dynamicBaseUrl and return expected data if is inIPSR', done => {
      service.ipsrDataControlSE.inIpsr = true;

      service.GET_reportingList().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/get/excel-report`);
      expect(req.request.method).toBe('POST');

      req.flush(mockResponse);
    });
  });

  describe('PATCH_updateRequest', () => {
    it('should call PATCH_updateRequest and return expected data ', done => {
      const mockBody = {};
      service.PATCH_updateRequest(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/update`);
      expect(req.request.method).toBe('PATCH');

      req.flush(mockResponse);
    });
  });

  describe('POST_updateRequest', () => {
    it('should call POST_updateRequest and return expected data ', done => {
      const mockBody = {};
      service.POST_updateRequest(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}map/legacy`);
      expect(req.request.method).toBe('POST');

      req.flush(mockResponse);
    });
  });

  describe('GET_greenChecksByResultId', () => {
    it('should call GET_greenChecksByResultId and return expected data ', done => {
      service.GET_greenChecksByResultId().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}results-validation/get/green-checks/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCH_submit', () => {
    it('should call PATCH_submit and return expected data ', done => {
      const comment = 'Test comment';
      service.PATCH_submit(comment).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}submissions/submit/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ comment });

      req.flush(mockResponse);
    });
  });

  describe('PATCH_unsubmit', () => {
    it('should call PATCH_unsubmit and return expected data ', done => {
      const comment = 'Test comment';
      service.PATCH_unsubmit(comment).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}submissions/unsubmit/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ comment });

      req.flush(mockResponse);
    });
  });

  describe('POST_reportSesultsCompleteness', () => {
    it('should call POST_reportSesultsCompleteness and map response correctly', done => {
      mockResponse = {
        response: [
          {
            result_code: '123',
            result_title: 'Result Title',
            official_code: 'OC123',
            result_type_name: 'Result Type',
            completeness: '80',
            general_information: {
              value: '60'
            },
            theory_of_change: {
              value: '70'
            },
            partners: {
              value: '50'
            },
            geographic_location: {
              value: '90'
            },
            links_to_results: {
              value: '80'
            },
            evidence: {
              value: '75'
            },
            section_seven: {
              value: '85'
            }
          }
        ]
      };
      const initiatives = [];
      const phases = [];
      const rol_user = 'testUser';
      service.POST_reportSesultsCompleteness(initiatives, phases, rol_user).subscribe(response => {
        const map = {
          response: [
            {
              completeness: 80,
              evidence: {
                value: '75'
              },
              evidence_value: 75,
              full_name: 'Result Title 123 OC123 Result Type',
              general_information: {
                value: '60'
              },
              general_information_value: 60,
              geographic_location: {
                value: '90'
              },
              geographic_location_value: 90,
              links_to_results: {
                value: '80'
              },
              links_to_results_value: 80,
              official_code: 'OC123',
              partners: {
                value: '50'
              },
              partners_value: 50,
              result_code: 123,
              result_title: 'Result Title',
              result_type_name: 'Result Type',
              section_seven: {
                value: '85'
              },
              section_seven_value: 85,
              theory_of_change: {
                value: '70'
              },
              theory_of_change_value: 70
            }
          ]
        };
        expect(response).toEqual(map);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}admin-panel/report/results/completeness`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ rol_user, initiatives, phases });

      req.flush(mockResponse);
    });
  });

  describe('POST_reportSesultsCompleteness search full_name (PF2-R-2, M2)', () => {
    it('includes initiative_name in full_name so search matches the program name', done => {
      const section = { value: '1' };
      const row = {
        result_code: '5',
        result_title: 'T',
        official_code: 'SP10',
        initiative_name: 'Gender',
        result_type_name: 'Type',
        completeness: '10',
        general_information: section,
        theory_of_change: section,
        partners: section,
        geographic_location: section,
        links_to_results: section,
        evidence: section,
        section_seven: section
      };
      service.POST_reportSesultsCompleteness([], [], 'u').subscribe(response => {
        expect(response.response[0].full_name).toContain('Gender');
        expect(response.response[0].full_name).toContain('SP10');
        done();
      });
      httpMock.expectOne(`${service.apiBaseUrl}admin-panel/report/results/completeness`).flush({ response: [row] });
    });
  });

  describe('GET_historicalByResultId', () => {
    it('should call GET_historicalByResultId and return expected data ', done => {
      const resultId = 1;
      service.GET_historicalByResultId(resultId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}admin-panel/report/results/${resultId}/submissions`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_userLastLoginReport', () => {
    it('should GET admin-panel/report/users/last-login with no params and no body', done => {
      const rows: UserLastLoginRow[] = [
        { id: 1, first_name: 'John', last_name: 'Doe', email: 'john.doe@example.com', is_cgiar: 1, active: 1, last_login: '2026-09-01 10:00:00', days_since_last_login: 22 },
        { id: 2, first_name: 'Jane', last_name: 'Roe', email: 'jane.roe@example.com', is_cgiar: 0, active: 1, last_login: null, days_since_last_login: null }
      ];

      service.GET_userLastLoginReport().subscribe(response => {
        expect(response.response).toEqual(rows);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}admin-panel/report/users/last-login`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.keys()).toEqual([]);
      expect(req.request.urlWithParams).toBe(req.request.url);
      expect(req.request.body).toBeNull();

      req.flush({ response: rows });
    });
  });

  describe('GET_reportUsers', () => {
    it('should call GET_reportUsers and map response correctly when user.official_code exists', done => {
      mockResponse = {
        response: [
          {
            user_id: 1,
            user_first_name: 'John',
            user_last_name: 'Doe',
            user_email: 'john.doe@example.com',
            initiative_name: 'Initiative Name',
            official_code: 'OC123',
            initiative_role_name: 'Role Name'
          }
        ]
      };
      service.GET_reportUsers().subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              full_name: '1 John Doe john.doe@example.com Initiative Name OC123 Role Name',
              init_name_official_code: '(OC123) Initiative Name',
              initiative_name: 'Initiative Name',
              initiative_role_name: 'Role Name',
              official_code: 'OC123',
              user_email: 'john.doe@example.com',
              user_first_name: 'John',
              user_id: 1,
              user_last_name: 'Doe'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}admin-panel/report/users`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });

    it('should call GET_reportUsers and map response correctly when user.official_code does not exist', done => {
      mockResponse = {
        response: [
          {
            user_id: 1,
            user_first_name: 'John',
            user_last_name: 'Doe',
            user_email: 'john.doe@example.com',
            initiative_name: 'Initiative Name',
            initiative_role_name: 'Role Name'
          }
        ]
      };
      service.GET_reportUsers().subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              full_name: '1 John Doe john.doe@example.com Initiative Name undefined Role Name',
              init_name_official_code: 'Initiative Name',
              initiative_name: 'Initiative Name',
              initiative_role_name: 'Role Name',
              user_email: 'john.doe@example.com',
              user_first_name: 'John',
              user_id: 1,
              user_last_name: 'Doe'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}admin-panel/report/users`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_resultIdToCode', () => {
    it('should call GET_resultIdToCode and return expected data', done => {
      const resultCode = 1;
      service.GET_resultIdToCode(resultCode).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/transform/${resultCode}?phase=null`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('POST_excelFullReport', () => {
    it('should call POST_excelFullReport and return expected data', done => {
      const resultIds = [];
      service.POST_excelFullReport(resultIds).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}admin-panel/report/results/excel-full-report`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ resultIds: [] });

      req.flush(mockResponse);
    });
  });

  describe('GET_factSheetByInitiativeId', () => {
    it('should call GET_factSheetByInitiativeId and return expected data', done => {
      const initiativeId = 1;
      service.GET_factSheetByInitiativeId(initiativeId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/type-one-report/fact-sheet/initiative/${initiativeId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_keyResultStoryInitiativeId', () => {
    it('should call GET_keyResultStoryInitiativeId and return expected data', done => {
      const initiativeId = 1;
      const phase = 'phase';
      service.GET_keyResultStoryInitiativeId(initiativeId, phase).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/type-one-report/key-result-story/initiative/${initiativeId}?phase=${phase}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_excelFullReportByInitiativeId', () => {
    it('should call GET_excelFullReportByInitiativeId and return expected data', done => {
      const initiativeId = 1;
      const phase = 'phase';

      service.GET_excelFullReportByInitiativeId(initiativeId, phase).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}admin-panel/report/results/excel-full-report/${initiativeId}?phase=${phase}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCH_primaryImpactAreaKrs', () => {
    it('should call PATCH_primaryImpactAreaKrs and return expected data', done => {
      const mockBody = {};
      service.PATCH_primaryImpactAreaKrs(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/type-one-report/primary/primary-impact-area/create`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);

      req.flush(mockResponse);
    });
  });

  describe('GETallInnovations', () => {
    it('should call GETallInnovations and return expected data', done => {
      const initiativesList = [];
      service.GETallInnovations(initiativesList).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/all-innovations`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(initiativesList);

      req.flush(mockResponse);
    });
  });

  describe('GETInnovationByResultId', () => {
    it('should call GETInnovationByResultId and return expected data', done => {
      const resultId = 1;
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.GETInnovationByResultId(resultId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/innovation/${resultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GET_downloadPDF', () => {
    it('should call GET_downloadPDF and return expected data', done => {
      const resultCode = 1;
      const resultPhase = 'resultPhase';
      mockResponse = new Blob();
      service.GET_downloadPDF(resultCode, resultPhase).subscribe((response: HttpResponse<Blob>) => {
        expect(response.body).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/platform-report/result/${resultCode}?phase=${resultPhase}&downloadable=true`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('POSTResultInnovationPackage', () => {
    it('should call POSTResultInnovationPackage and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isCreatingPipe');

      service.POSTResultInnovationPackage(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/create-header`);
      expect(req.request.method).toBe('POST');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GETAllInnovationPackages', () => {
    it('should call GETAllInnovationPackages and return expected data', done => {
      service.GETAllInnovationPackages().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/all-innovation-packages`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCHIpsrGeneralInfo', () => {
    it('should call PATCHIpsrGeneralInfo and return expected data', done => {
      const resulId = 1;
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isCreatingPipe');

      service.PATCHIpsrGeneralInfo(mockBody, resulId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/general-information/${resulId}`);
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GETContributorsByIpsrResultId', () => {
    it('should call GETContributorsByIpsrResultId and map response correctly when short_name exists', done => {
      mockResponse = {
        response: {
          contributing_initiatives: {
            accepted_contributing_initiatives: [
              {
                official_code: '123',
                short_name: 'SN',
                initiative_name: 'Initiative Name'
              }
            ],
            pending_contributing_initiatives: [
              {
                official_code: '123',
                short_name: 'SN',
                initiative_name: 'Initiative Name'
              }
            ]
          }
        }
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isCreatingPipe');

      service.GETContributorsByIpsrResultId().subscribe(response => {
        expect(response).toEqual({
          response: {
            contributing_initiatives: {
              accepted_contributing_initiatives: [
                {
                  official_code: '123',
                  short_name: 'SN',
                  initiative_name: 'Initiative Name',
                  full_name: '123 - <strong>SN</strong> - Initiative Name'
                }
              ],
              pending_contributing_initiatives: [
                {
                  official_code: '123',
                  short_name: 'SN',
                  initiative_name: 'Initiative Name'
                }
              ]
            }
          }
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/contributors/get/${service.ipsrDataControlSE.resultInnovationId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });

    it('should call GETContributorsByIpsrResultId and map response correctly when short_name does not exist', done => {
      mockResponse = {
        response: {
          contributing_initiatives: {
            accepted_contributing_initiatives: [
              {
                official_code: '123',
                initiative_name: 'Initiative Name'
              }
            ],
            pending_contributing_initiatives: [
              {
                official_code: '123',
                initiative_name: 'Initiative Name'
              }
            ]
          }
        }
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isCreatingPipe');

      service.GETContributorsByIpsrResultId().subscribe(response => {
        expect(response).toEqual({
          response: {
            contributing_initiatives: {
              accepted_contributing_initiatives: [
                {
                  official_code: '123',
                  initiative_name: 'Initiative Name',
                  full_name: '123 - <strong></strong> - Initiative Name'
                }
              ],
              pending_contributing_initiatives: [
                {
                  official_code: '123',
                  initiative_name: 'Initiative Name'
                }
              ]
            }
          }
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/contributors/get/${service.ipsrDataControlSE.resultInnovationId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCHContributorsByIpsrResultId', () => {
    it('should call PATCHContributorsByIpsrResultId and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.PATCHContributorsByIpsrResultId(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/contributors/save/${service.ipsrDataControlSE.resultInnovationId}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GETInnovationPackageDetail', () => {
    it('should call GETInnovationPackageDetail and return expected data', done => {
      service.GETInnovationPackageDetail().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/innovation-package-detail/${service.ipsrDataControlSE.resultInnovationId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GETInnovationPathwayByStepOneResultId', () => {
    it('should call GETInnovationPathwayByStepOneResultId and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GETInnovationPathwayByStepOneResultId().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/get-step-one/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCHInnovationPathwayByStepOneResultId', () => {
    it('should call PATCHInnovationPathwayByStepOneResultId and return expected data', done => {
      const mockBody = {};
      service.ipsrDataControlSE.resultInnovationId = 1;
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCHInnovationPathwayByStepOneResultId(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-one/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCHInnovationPathwayByStepOneResultIdNextStep', () => {
    it('should call PATCHInnovationPathwayByStepOneResultIdNextStep and return expected data', done => {
      const mockBody = {};
      const descrip = 'descrip';
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipeNextStep');
      service.PATCHInnovationPathwayByStepOneResultIdNextStep(mockBody, descrip).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-one/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GETAllClarisaActionAreasOutcomes', () => {
    it('should call GETAllClarisaActionAreasOutcomes and return expected data', done => {
      service.GETAllClarisaActionAreasOutcomes().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/action-areas-outcomes/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GETAllClarisaSdgsTargets', () => {
    it('should call GETAllClarisaSdgsTargets and return expected data', done => {
      service.GETAllClarisaSdgsTargets().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/sdgs-targets/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GETAllActorsTypes', () => {
    it('should call GETAllActorsTypes and return expected data', done => {
      service.GETAllActorsTypes().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/actors/type/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GETInstitutionsTypeTree', () => {
    it('should call GETInstitutionsTypeTree and return expected data', done => {
      service.GETInstitutionsTypeTree().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/institutions-type/tree`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('DELETEInnovationPackage', () => {
    it('should call DELETEInnovationPackage and delete the innovation package via DELETE request', done => {
      const resultId = 1;
      service.DELETEInnovationPackage(resultId).subscribe(response => {
        expect(response).toBeTruthy();
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/${resultId}`);
      expect(req.request.method).toBe('DELETE');

      req.flush(mockResponse);
    });
  });

  describe('GETinnovationpathwayStepTwo', () => {
    it('should call GETinnovationpathwayStepTwo and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.GETinnovationpathwayStepTwo().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/complementary-innovations`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GETInnovationPathwayStepTwoInnovationSelect', () => {
    it('should call GETInnovationPathwayStepTwoInnovationSelect and return expected data', done => {
      service.GETInnovationPathwayStepTwoInnovationSelect().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/step-two/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GETAllInnovationPackagingExpertsExpertises', () => {
    it('should call GETAllInnovationPackagingExpertsExpertises and return expected data', done => {
      service.GETAllInnovationPackagingExpertsExpertises().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/innovation-packaging-experts/expertises`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('getAllInnoPaActiveBackstopping', () => {
    it('should call getAllInnoPaActiveBackstopping and return expected data', done => {
      service.getAllInnoPaActiveBackstopping().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/active-backstopping`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('getAllInnoPaConsensusInitiativeWorkPackage', () => {
    it('should call getAllInnoPaConsensusInitiativeWorkPackage and return expected data', done => {
      service.getAllInnoPaConsensusInitiativeWorkPackage().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/consensus-initiative-work-package`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('getAllInnoPaRegionalIntegrated', () => {
    it('should call getAllInnoPaRegionalIntegrated and return expected data', done => {
      service.getAllInnoPaRegionalIntegrated().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/regional-integrated`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('getAllInnoPaRegionalLeadership', () => {
    it('should call getAllInnoPaRegionalLeadership and return expected data', done => {
      service.getAllInnoPaRegionalLeadership().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/regional-leadership`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('getAllInnoPaRelevantCountry', () => {
    it('should call getAllInnoPaRelevantCountry and return expected data', done => {
      service.getAllInnoPaRelevantCountry().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/relevant-country`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCHComplementaryInnovation', () => {
    it('should call PATCHComplementaryInnovation and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCHComplementaryInnovation(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-two/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCHComplementaryInnovationPrevious', () => {
    it('should call PATCHComplementaryInnovationPrevious and return expected data', done => {
      const mockBody = {};
      const descrip = 'descrip';
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipeNextStep');
      service.PATCHComplementaryInnovationPrevious(mockBody, descrip).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-two/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GETComplementaryById', () => {
    it('should call GETComplementaryById and return expected data', done => {
      const idInnovationPackages = 1;
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');

      service.GETComplementaryById(idInnovationPackages).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/complementary-innovation/${idInnovationPackages}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GETComplementataryInnovationFunctions', () => {
    it('should call GETComplementataryInnovationFunctions and return expected data', done => {
      service.GETComplementataryInnovationFunctions().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/complementary-innovations-functions`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('POSTNewCompletaryInnovation', () => {
    it('should call POSTNewCompletaryInnovation and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipeNextStep');
      service.POSTNewCompletaryInnovation(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/complementary-innovation/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GETInnovationPathwayByRiId', () => {
    it('should call GETInnovationPathwayByRiId and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GETInnovationPathwayByRiId().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/step-three/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCHInnovationPathwayByRiId', () => {
    it('should call PATCHInnovationPathwayByRiId and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCHInnovationPathwayByRiId(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-three/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCHInnovationPathwayByRiIdNextPrevius', () => {
    it('should call PATCHInnovationPathwayByRiIdNextPrevius and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipeNextStep');
      const descrip = 'descrip';
      service.PATCHInnovationPathwayByRiIdNextPrevius(mockBody, descrip).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-three/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GETAllClarisaInnovationReadinessLevels', () => {
    it('should call GETAllClarisaInnovationReadinessLevels and return expected data', done => {
      service.GETAllClarisaInnovationReadinessLevels().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/innovation-readiness-levels/get/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GETAllClarisaInnovationUseLevels', () => {
    it('should call GETAllClarisaInnovationUseLevels and return expected data', done => {
      service.GETAllClarisaInnovationUseLevels().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/innovation-use-levels`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GETInnovationPathwayStepFourByRiId', () => {
    it('should call GETInnovationPathwayStepFourByRiId and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GETInnovationPathwayStepFourByRiId().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/step-four/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCHInnovationPathwayStepFourByRiId', () => {
    it('should call PATCHInnovationPathwayStepFourByRiId and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCHInnovationPathwayStepFourByRiId(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-four/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCHInnovationPathwayStepFourByRiIdPrevious', () => {
    it('should call PATCHInnovationPathwayStepFourByRiIdPrevious and return expected data', done => {
      const mockBody = {};
      const descrip = 'descrip';
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipeNextStep');
      service.PATCHInnovationPathwayStepFourByRiIdPrevious(mockBody, descrip).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-four/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('GETAllResultsInnovationPackageUnitTime', () => {
    it('should call GETAllResultsInnovationPackageUnitTime and return expected data', done => {
      service.GETAllResultsInnovationPackageUnitTime().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/unit-time`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCHInnovationPathwayStep4Partners', () => {
    it('should call PATCHInnovationPathwayStep4Partners and return expected data', done => {
      const mockBody = {};
      service.PATCHInnovationPathwayStep4Partners(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-four/partners/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);

      req.flush(mockResponse);
    });
  });

  describe('PATCHInnovationPathwayStep4BilateralsnonPooledProjects', () => {
    it('should call PATCHInnovationPathwayStep4BilateralsnonPooledProjects and return expected data', done => {
      const idNonPoolen = 1;
      const mockBody = {};
      service.PATCHInnovationPathwayStep4BilateralsnonPooledProjects(idNonPoolen, mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/non-pooled-projects/${idNonPoolen}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);

      req.flush(mockResponse);
    });
  });

  describe('PATCHInnovationPathwayStep4Bilaterals', () => {
    it('should call PATCHInnovationPathwayStep4Bilaterals and return expected data', done => {
      const mockBody = {};
      service.PATCHInnovationPathwayStep4Bilaterals(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-four/bilaterals/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);

      req.flush(mockResponse);
    });
  });

  describe('getCompletenessStatus', () => {
    it('should call getCompletenessStatus and return expected data', done => {
      service.getCompletenessStatus().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/results-innovation-packages-validation-module/get/green-checks/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('getSubNationalLevelOne', () => {
    it('should call getSubNationalLevelOne and return expected data', done => {
      const isoAlpha = 'isoAlpha';
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.getSubNationalLevelOne(isoAlpha).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/first-order-administrative-division/iso-alpha-2/${isoAlpha}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('getSubNationalLevelTwo', () => {
    it('should call getSubNationalLevelTwo and return expected data', done => {
      const isoAlpha = 'isoAlpha';
      const adminCode = 'adminCode';
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.getSubNationalLevelTwo(isoAlpha, adminCode).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}clarisa/second-order-administrative-division/iso-alpha-2/${isoAlpha}/admin-code-1/${adminCode}`
      );
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PATCHsubmissionsSubmitIpsr', () => {
    it('should call PATCHsubmissionsSubmitIpsr and return expected data', done => {
      const comment = 'comment';
      service.PATCHsubmissionsSubmitIpsr(comment).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/submissions/submit-ipsr/${service.ipsrDataControlSE.resultInnovationId}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ comment });

      req.flush(mockResponse);
    });
  });

  describe('PATCHSubmissionsUnsubmitIpsr', () => {
    it('should call PATCHSubmissionsUnsubmitIpsr and return expected data', done => {
      const comment = 'comment';
      service.PATCHSubmissionsUnsubmitIpsr(comment).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/results/submissions/unsubmit-ipsr/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ comment });

      req.flush(mockResponse);
    });
  });

  describe('getStepTwoComentariesInnovation', () => {
    it('should call getStepTwoComentariesInnovation and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.getStepTwoComentariesInnovation().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-packages-enabler-type`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PostStepTwoComentariesInnovation', () => {
    it('should call PostStepTwoComentariesInnovation and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PostStepTwoComentariesInnovation(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-packages-enabler-type/createInnovationEnablers`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('PostStepTwoComentariesInnovationPrevius', () => {
    it('should call PostStepTwoComentariesInnovationPrevius and return expected data', done => {
      const mockBody = {};
      const descrip = 'descrip';
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipeNextStep');
      service.PostStepTwoComentariesInnovationPrevius(mockBody, descrip).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/results-innovation-packages-enabler-type/createInnovationEnablers`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalledWith(descrip);

      req.flush(mockResponse);
    });
  });

  describe('getStepTwoComentariesInnovationId', () => {
    it('should call getStepTwoComentariesInnovationId and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.getStepTwoComentariesInnovationId().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/ipsr/results-innovation-packages-enabler-type/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('getAssessedDuringExpertWorkshop', () => {
    it('should call getAssessedDuringExpertWorkshop and return expected data', done => {
      service.getAssessedDuringExpertWorkshop().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/assessed-during-expert-workshop`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCHcomplementaryinnovation', () => {
    it('should call PATCHcomplementaryinnovation and return expected data', done => {
      const idResult = 1;
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.PATCHcomplementaryinnovation(mockBody, idResult).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/updated/complementary-innovation/${idResult}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      expect(spy).toHaveBeenCalled();

      req.flush(mockResponse);
    });
  });

  describe('DELETEcomplementaryinnovation', () => {
    it('should call DELETEcomplementaryinnovation and delete the complementary innovation via DELETE request', done => {
      const idResult = 1;
      service.DELETEcomplementaryinnovation(idResult).subscribe(response => {
        expect(response).toBeTruthy();
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}v2/api/ipsr/innovation-pathway/delete/complementary-innovation/${idResult}`);
      expect(req.request.method).toBe('DELETE');

      req.flush(mockResponse);
    });
  });

  describe('GET_versioning', () => {
    it('should call GET_versioning and return expected data when status exists', done => {
      const status = 1;
      const modules = 'modules';
      const mockResponse = {
        response: [
          {
            phase_name: 'phase name',
            status: 1
          }
        ]
      };
      service.GET_versioning(status, modules).subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              phase_name: 'phase name',
              status: 1,
              phase_name_status: 'phase name - (Open)'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning?status=${status}&module=${modules}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
    it('should call GET_versioning and return expected data when status does not exist', done => {
      const status = 1;
      const modules = 'modules';
      const mockResponse = {
        response: [
          {
            phase_name: 'phase name'
          }
        ]
      };
      service.GET_versioning(status, modules).subscribe(response => {
        expect(response).toEqual({
          response: [
            {
              phase_name: 'phase name',
              phase_name_status: 'phase name - (Closed)'
            }
          ]
        });
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning?status=${status}&module=${modules}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCH_versioningProcess', () => {
    it('should call PATCH_versioningProcess and return expected data', done => {
      const id = 1;
      service.PATCH_versioningProcess(id).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning/phase-change/process/result/${id}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toBeNull;

      req.flush(mockResponse);
    });
  });

  describe('PATCH_versioningProcessV2', () => {
    it('should call PATCH_versioningProcessV2 and return expected data', done => {
      const id = 1;
      const entityId = 1;
      service.PATCH_versioningProcessV2(id, entityId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning/phase-change/process/result/${id}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ entityId });

      req.flush(mockResponse);
    });
  });

  describe('PATCH_updatePhase', () => {
    it('should call PATCH_updatePhase and return expected data', done => {
      const id = 1;
      const phase = 'phase';
      service.PATCH_updatePhase(id, phase).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning/${id}`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(phase);

      req.flush(mockResponse);
    });
  });

  describe('DELETE_updatePhase', () => {
    it('should call DELETE_updatePhase via DELETE request', done => {
      const id = 1;
      service.DELETE_updatePhase(id).subscribe(response => {
        expect(response).toBeTruthy();
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning/${id}`);
      expect(req.request.method).toBe('DELETE');

      req.flush(mockResponse);
    });
  });

  describe('POST_createPhase', () => {
    it('should call POST_createPhase and return expected data', done => {
      const phase = 'phase';
      service.POST_createPhase(phase).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(phase);

      req.flush(mockResponse);
    });
  });

  describe('GET_tocPhases', () => {
    it('should call GET_tocPhases and return expected data', done => {
      service.GET_tocPhases().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/toc-phases`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_resultYears', () => {
    it('should call GET_resultYears and return expected data', done => {
      service.GET_resultYears().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/years`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_questionsInnovationDevelopment', () => {
    it('should call GET_questionsInnovationDevelopment and return expected data', done => {
      service.GET_questionsInnovationDevelopment().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/questions/innovation-development/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_versioningResult', () => {
    it('should call GET_versioningResult and return expected data when ipsrDataControlSE.inIpsr exists', done => {
      service.ipsrDataControlSE.inIpsr = 'test';
      service.ipsrDataControlSE.resultInnovationId = 1;
      service.GET_versioningResult().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning/result/${service.ipsrDataControlSE.resultInnovationId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
    it('should call GET_versioningResult and return expected data when ipsrDataControlSE.inIpsr does not exist', done => {
      service.currentResultId = 1;
      service.GET_versioningResult().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('PATCH_versioningAnnually', () => {
    it('should call PATCH_versioningAnnually and return expected data', done => {
      service.PATCH_versioningAnnually().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning/execute/annual/replicate/result`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({});

      req.flush(mockResponse);
    });
  });

  describe('GET_numberOfResultsByResultType', () => {
    it('should call GET_numberOfResultsByResultType and return expected data', done => {
      const statusId = 1;
      const resultTypeId = 1;
      service.GET_numberOfResultsByResultType(statusId, resultTypeId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning/number/results/status/${statusId}/result-type/${resultTypeId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_allResultStatuses', () => {
    it('should call GET_allResultStatuses and return expected data', done => {
      service.GET_allResultStatuses().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/result-status/all`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_subNationalByIsoAlpha2', () => {
    it('should call GET_subNationalByIsoAlpha2 with correct arguments', () => {
      const mockIsoAlpha2 = 'US';

      service.GET_subNationalByIsoAlpha2(mockIsoAlpha2).subscribe();

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/subnational-scope/get/by-country-iso2/${mockIsoAlpha2}`);
      expect(req.request.method).toBe('GET');
    });
  });

  describe('GET_platformGlobalVariables', () => {
    it('should call GET_platformGlobalVariables with correct arguments', () => {
      service.GET_platformGlobalVariables().subscribe();

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/global-parameters/platform/global/variables`);
      expect(req.request.method).toBe('GET');
    });
  });

  describe('GET_platformGlobalVariablesByCategoryId', () => {
    it('should call GET_platformGlobalVariablesByCategoryId with correct arguments', () => {
      const mockCategoryId = '123';

      service.GET_platformGlobalVariablesByCategoryId(mockCategoryId).subscribe();

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/global-parameters/category/${mockCategoryId}`);
      expect(req.request.method).toBe('GET');
    });
  });

  describe('GET_contributionsToIndicatorsEOIS', () => {
    it('should call GET_contributionsToIndicatorsEOIS and return expected data', done => {
      const initiativeCode = 'INIT_CODE';
      service.GET_contributionsToIndicatorsEOIS(initiativeCode).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}contribution-to-indicators/eois/${initiativeCode}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_contributionsToIndicatorsWPS', () => {
    it('should call GET_contributionsToIndicatorsWPS and return expected data', done => {
      const initiativeCode = 'INIT_CODE';
      service.GET_contributionsToIndicatorsWPS(initiativeCode).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}contribution-to-indicators/outcomes/${initiativeCode}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_contributionsToIndicators_indicator', () => {
    it('should call GET_contributionsToIndicators_indicator and return expected data', done => {
      const tocId = '123';
      service.GET_contributionsToIndicators_indicator(tocId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}contribution-to-indicators/get/indicator/${tocId}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('POST_contributionsToIndicators', () => {
    it('should call POST_contributionsToIndicators and return expected data', done => {
      const tocId = '123';
      service.POST_contributionsToIndicators(tocId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}contribution-to-indicators?tocId=${tocId}`);
      expect(req.request.method).toBe('POST');

      req.flush(mockResponse);
    });
  });

  describe('PATCH_contributionsToIndicators', () => {
    it('should call PATCH_contributionsToIndicators and return expected data', done => {
      const tocId = '123';
      service.PATCH_contributionsToIndicators({}, tocId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}contribution-to-indicators?tocId=${tocId}`);
      expect(req.request.method).toBe('PATCH');

      req.flush(mockResponse);
    });
  });

  describe('POST_contributionsToIndicatorsSubmit', () => {
    it('should call POST_contributionsToIndicatorsSubmit and return expected data', done => {
      const tocId = '123';
      service.POST_contributionsToIndicatorsSubmit(tocId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}contribution-to-indicators/change-submission-state?tocId=${tocId}`);
      expect(req.request.method).toBe('POST');

      req.flush(mockResponse);
    });
  });

  describe('GET_loginWithAzureAd', () => {
    it('should call GET_loginWithAzureAd and return expected data', done => {
      const provider = 'CGIAR-AzureAD';
      service.GET_loginWithAzureAd(provider).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}auth/login/provider?provider=${provider}`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('POST_validateCognitoCode', () => {
    it('should call POST_validateCognitoCode and return expected data', done => {
      const code = 'test-code';
      service.POST_validateCognitoCode(code).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}auth/validate/code`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ code });

      req.flush(mockResponse);
    });
  });

  describe('GET_AllInitiativesEntities', () => {
    it('should call GET_AllInitiativesEntities and return expected data', done => {
      service.GET_AllInitiativesEntities().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/initiatives/entities`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_ScienceProgramsProgress', () => {
    it('should call GET_ScienceProgramsProgress and return expected data', done => {
      service.GET_ScienceProgramsProgress().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/get/science-programs/progress`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });

    it('should append versionId to the URL when provided as a finite number', done => {
      service.GET_ScienceProgramsProgress(34).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/get/science-programs/progress?versionId=34`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should omit versionId when given a non-finite value (FAIL input)', done => {
      service.GET_ScienceProgramsProgress(Number('not-a-number')).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/get/science-programs/progress`);
      expect(req.request.method).toBe('GET');
      expect(req.request.urlWithParams).not.toContain('versionId');
      req.flush(mockResponse);
    });
  });

  describe('GET_RecentActivity', () => {
    it('should call GET_RecentActivity and return expected data', done => {
      service.GET_RecentActivity().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/notification/recent-activity`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  describe('GET_ClarisaGlobalUnits', () => {
    it('should call GET_ClarisaGlobalUnits and return expected data', done => {
      service.GET_ClarisaGlobalUnits('SP01').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/clarisa-global-units?programId=SP01`);
      expect(req.request.method).toBe('GET');

      req.flush(mockResponse);
    });
  });

  // @akili-spec changes/results-aow-column-filter (RAC-T-2)
  describe('GET_ResultsScope', () => {
    it('calls results-scope with programId and versionId and returns the buckets envelope', done => {
      service.GET_ResultsScope('SP01', 36).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/results-scope?programId=SP01&versionId=36`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  // ========== NEW BRANCH COVERAGE TESTS ==========

  describe('GET_AllResultsWithUseRole - searchParams branches', () => {
    it('should include all searchParams when all fields are provided', done => {
      const userId = 'userId';
      const searchParams = {
        limit: 10,
        page: 2,
        status_id: 3,
        portfolio_id: 'p1',
        result_type_id: 5,
        submitter_id: 'sub1',
        version_id: 'v1'
      };

      mockResponse = {
        response: {
          items: [
            {
              id: '1',
              result_code: '1001',
              create_last_name: 'Doe',
              create_first_name: 'John'
            }
          ]
        }
      };

      service.GET_AllResultsWithUseRole(userId, searchParams).subscribe(result => {
        expect(result.response.items[0].full_name).toBe('Doe John');
        done();
      });

      const req = httpMock.expectOne(
        r => r.url.includes(`get/all/roles/filter/${userId}`) && r.url.includes('limit=10') && r.url.includes('page=2') && r.url.includes('status_id=3') && r.url.includes('portfolio_id=p1') && r.url.includes('result_type_id=5') && r.url.includes('submitter_id=sub1') && r.url.includes('version_id=v1')
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should not add params when searchParams fields are falsy', done => {
      const userId = 'userId';
      const searchParams = {
        limit: 0,
        page: 0,
        status_id: 0,
        portfolio_id: '',
        result_type_id: 0,
        submitter_id: '',
        version_id: ''
      } as any;

      mockResponse = {
        response: {
          items: []
        }
      };

      service.GET_AllResultsWithUseRole(userId, searchParams).subscribe(() => {
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}get/all/roles/filter/${userId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    // @akili-spec changes/my-work-board (MWB-T-3, MWB-R-8)
    it('should send include_completeness=true only when the flag is truthy', done => {
      const userId = 'userId';

      mockResponse = { response: { items: [] } };

      service.GET_AllResultsWithUseRole(userId, { submitter_id: 'sub1', include_completeness: true } as any).subscribe(() => done());

      const req = httpMock.expectOne(r => r.url.includes(`get/all/roles/filter/${userId}`) && r.url.includes('submitter_id=sub1') && r.url.includes('include_completeness=true'));
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should not send include_completeness when the flag is falsy', done => {
      const userId = 'userId';

      mockResponse = { response: { items: [] } };

      service.GET_AllResultsWithUseRole(userId, { submitter_id: 'sub1', include_completeness: false } as any).subscribe(() => done());

      const req = httpMock.expectOne(r => r.url.includes(`get/all/roles/filter/${userId}`) && r.url.includes('submitter_id=sub1'));
      expect(req.request.url.includes('include_completeness')).toBe(false);
      req.flush(mockResponse);
    });
  });

  describe('GET_meliaStudiesByToc', () => {
    it('should call GET_meliaStudiesByToc and return expected data', done => {
      const programId = 'prog1';
      service.GET_meliaStudiesByToc(programId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}results/melia-studies/get/all/toc/${programId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_geographicSectionp25', () => {
    it('should call PATCH_geographicSectionp25 and return expected data', done => {
      const mockBody = { scope_id: 1 } as any;
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCH_geographicSectionp25(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}geographic-location/update/geographic/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('GET_geographicSectionp25', () => {
    it('should call GET_geographicSectionp25 and return expected data', done => {
      service.GET_geographicSectionp25().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}geographic-location/get/geographic/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('POST_resultsLinked - showSpinner false branch', () => {
    it('should call POST_resultsLinked without isSavingPipe when showSpinner is false', done => {
      const mockBody = {
        links: [],
        legacy_link: [],
        linkedInnovation: {
          linked_innovation_dev: false,
          linked_innovation_use: false
        }
      };

      service.POST_resultsLinked(mockBody, false, false).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}linked/create/${service.currentResultId}`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should call POST_resultsLinked without isSavingPipe when showSpinner is false and isIpsr is true', done => {
      const mockBody = {
        links: [],
        legacy_link: [],
        linkedInnovation: {
          linked_innovation_dev: false,
          linked_innovation_use: false
        }
      };

      service.POST_resultsLinked(mockBody, true, false).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}linked/create/${service.ipsrDataControlSE.resultInnovationId}`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('POST_evidences - evidence file forEach branch', () => {
    it('should append files from evidences array in POST_evidences', done => {
      const mockFile = new File(['content'], 'test.pdf', { type: 'application/pdf' });
      const mockBody = {
        result_id: 1,
        evidences: [{ file: mockFile }],
        gender_tag_level: 'Gender',
        climate_change_tag_level: 'Climate',
        nutrition_tag_level: 'Nutrition',
        environmental_biodiversity_tag_level: 'Tag',
        poverty_tag_level: 'Poverty'
      } as any;

      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.POST_evidences(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}evidences/create/${service.currentResultId}`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body instanceof FormData).toBe(true);
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('POST_resultCreateHeader - v2 branch', () => {
    it('should use apiBaseUrlV2 when v2 is true', done => {
      const mockBody = {
        initiative_id: 0,
        result_type_id: 0,
        result_name: '',
        result_level_id: '',
        handler: ''
      };
      const spy = jest.spyOn(mockSaveButtonService, 'isCreatingPipe');

      service.POST_resultCreateHeader(mockBody, true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['apiBaseUrlV2']}create/header`);
      expect(req.request.method).toBe('POST');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('GET_generalInformationByResultId - isV2 branch', () => {
    it('should use apiBaseUrlV2 when isV2 is true', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GET_generalInformationByResultId(true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['apiBaseUrlV2']}get/general-information/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('PATCH_generalInformation - isV2 branch', () => {
    it('should use apiBaseUrlV2 when isV2 is true', done => {
      const mockBody = {} as any;
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      const spyShowSave = jest.spyOn(mockSaveButtonService, 'showSaveSpinner');

      service.PATCH_generalInformation(mockBody, true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['apiBaseUrlV2']}create/general-information`);
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();
      expect(spyShowSave).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('PATCH_innovationUseP25', () => {
    it('should call PATCH_innovationUseP25 and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCH_innovationUseP25(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}innovation-use/create/result/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('GET_innovationUseResults', () => {
    it('should call GET_innovationUseResults and return expected data', done => {
      service.GET_innovationUseResults().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['apiBaseUrlV2']}get/innov-use-linked-results`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_innovationUseP25', () => {
    it('should call GET_innovationUseP25 and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GET_innovationUseP25().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}innovation-use/get/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('GET_clarisaInnovationUseLevels', () => {
    it('should call GET_clarisaInnovationUseLevels and return expected data', done => {
      service.GET_clarisaInnovationUseLevels().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}v2/clarisa/innovation-use-levels`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_innovationDevP25', () => {
    it('should call PATCH_innovationDevP25 and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCH_innovationDevP25(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}innovation-development/innovation-dev/create/result/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('GET_innovationDevP25', () => {
    it('should call GET_innovationDevP25 and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GET_innovationDevP25().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}innovation-development/innovation-dev/get/result/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('GET_evidenceDemandP25', () => {
    it('should call GET_evidenceDemandP25 and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GET_evidenceDemandP25().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}innovation-development/evidence_demand/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('POST_createUploadSessionP25', () => {
    it('should call POST_createUploadSessionP25 and return expected data', done => {
      const mockBody = { fileName: 'test' };
      service.POST_createUploadSessionP25(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}innovation-development/evidence_demand/createUploadSession`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('POST_createEvidenceDemandP25', () => {
    it('should call POST_createEvidenceDemandP25 with evidences containing files', done => {
      const mockFile = new File(['content'], 'test.pdf', { type: 'application/pdf' });
      const mockBody = {
        evidences: [{ file: mockFile }, { file: null }]
      };

      service.POST_createEvidenceDemandP25(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}innovation-development/evidence_demand/create/${service.currentResultId}`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body instanceof FormData).toBe(true);
      req.flush(mockResponse);
    });

    it('should call POST_createEvidenceDemandP25 when evidences is not an array', done => {
      const mockBody = { evidences: null };

      service.POST_createEvidenceDemandP25(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}innovation-development/evidence_demand/create/${service.currentResultId}`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should call POST_createEvidenceDemandP25 when body has no evidences property', done => {
      const mockBody = {};

      service.POST_createEvidenceDemandP25(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}innovation-development/evidence_demand/create/${service.currentResultId}`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('GET_requestIPSR', () => {
    it('should call GET_requestIPSR and return expected data', done => {
      service.GET_requestIPSR().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/all`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  // @akili-spec notifications/inbox-paginated-load
  // PAGE-T-4 (Reviewer FAIL #1, attempt 2): GET_allRequest/GET_sentRequest/GET_requestUpdates now
  // take a single options object `{ versionId?, scope?, cursor? }` (design.md §4.1) instead of a
  // positional `versionId`. These cases exercise `buildPagingQueryParams` directly through each of
  // the 3 methods.
  describe('GET_allRequest - bell bounded options (PPG-T-4)', () => {
    it('serializes limit and seen=false / seen=true', () => {
      service.GET_allRequest({ scope: 'pending', limit: 10, seen: false }).subscribe();
      httpMock.expectOne(`${service.apiBaseUrl}request/get/received?scope=pending&limit=10&seen=false`).flush({});
      service.GET_allRequest({ scope: 'pending', limit: 10, seen: true }).subscribe();
      httpMock.expectOne(`${service.apiBaseUrl}request/get/received?scope=pending&limit=10&seen=true`).flush({});
    });

    it('omits limit and seen when not given (legacy callers stay unbounded)', () => {
      service.GET_allRequest({ scope: 'pending' }).subscribe();
      httpMock.expectOne(`${service.apiBaseUrl}request/get/received?scope=pending`).flush({});
    });

    it('GET_requestUpdates pending accepts limit', () => {
      service.GET_requestUpdates({ scope: 'pending', limit: 10 }).subscribe();
      httpMock.expectOne(`${service.baseApiBaseUrl}notification/updates?scope=pending&limit=10`).flush({});
    });

    it('GET_notificationAttentionCounts hits notification/attention-counts', () => {
      service.GET_notificationAttentionCounts().subscribe();
      const req = httpMock.expectOne(`${service.baseApiBaseUrl}notification/attention-counts`);
      expect(req.request.method).toBe('GET');
      req.flush({});
    });
  });

  describe('GET_allRequest - paging options', () => {
    it('should include versionId param when provided', done => {
      service.GET_allRequest({ versionId: 'v2' }).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/received?version_id=v2`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should call GET_allRequest with no options and no query string', done => {
      service.GET_allRequest().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/received`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should serialize scope and cursor together with versionId', done => {
      service.GET_allRequest({ versionId: 'v2', scope: 'history', cursor: 'abc' }).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/received?version_id=v2&scope=history&cursor=abc`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should URL-encode a cursor containing +, / and = characters', done => {
      const rawCursor = 'a+b/c=d';
      service.GET_allRequest({ scope: 'history', cursor: rawCursor }).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/received?scope=history&cursor=${encodeURIComponent(rawCursor)}`);
      expect(req.request.urlWithParams).toContain(`cursor=${encodeURIComponent(rawCursor)}`);
      req.flush(mockResponse);
    });

    it('should omit version_id when versionId is null, undefined or an empty string', done => {
      service.GET_allRequest({ versionId: '', scope: 'pending' }).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/received?scope=pending`);
      expect(req.request.url).not.toContain('version_id');
      req.flush(mockResponse);
    });

    it('should omit version_id when versionId is 0 (falsy, not a real phase id)', done => {
      service.GET_allRequest({ versionId: 0, scope: 'pending' }).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/received?scope=pending`);
      expect(req.request.url).not.toContain('version_id');
      req.flush(mockResponse);
    });
  });

  describe('GET_notificationsExport', () => {
    it('GETs request/export with version_id', done => {
      service.GET_notificationsExport(31).subscribe(r => {
        expect(r).toEqual(mockResponse);
        done();
      });
      const req = httpMock.expectOne(`${service.apiBaseUrl}request/export?version_id=31`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_sentRequest', () => {
    it('should call GET_sentRequest without versionId', done => {
      service.GET_sentRequest().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/sent`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should call GET_sentRequest with versionId', done => {
      service.GET_sentRequest({ versionId: 'v3' }).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/sent?version_id=v3`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should serialize scope on GET_sentRequest', done => {
      service.GET_sentRequest({ scope: 'pending' }).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/sent?scope=pending`);
      req.flush(mockResponse);
    });
  });

  // @akili-spec notifications/detail-side-panel (DSP-T-2)
  describe('GET_requestApprovalChain', () => {
    it('should GET the approval chain for a result id', done => {
      service.GET_requestApprovalChain(9400).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}request/get/result/9400/approval-chain`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_requestUpdates', () => {
    it('should call GET_requestUpdates without versionId', done => {
      service.GET_requestUpdates().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}notification/updates`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should call GET_requestUpdates with versionId', done => {
      service.GET_requestUpdates({ versionId: 'v4' }).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}notification/updates?version_id=v4`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should serialize scope and cursor on GET_requestUpdates', done => {
      service.GET_requestUpdates({ versionId: 'v4', scope: 'history', cursor: 'xyz' }).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}notification/updates?version_id=v4&scope=history&cursor=xyz`);
      req.flush(mockResponse);
    });

    // BRS-T-4: the bell loads its read rows with a small page; the inbox never passes `limit`.
    it('should serialize limit on GET_requestUpdates (BRS-T-4)', done => {
      service.GET_requestUpdates({ scope: 'history', limit: 10 }).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}notification/updates?scope=history&limit=10`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_notificationsPopUp', () => {
    it('should call GET_notificationsPopUp and return expected data', done => {
      service.GET_notificationsPopUp().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}notification/updates-pop-up`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_readNotification', () => {
    it('should call PATCH_readNotification and return expected data', done => {
      const notificationId = 42;
      service.PATCH_readNotification(notificationId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}notification/read/${notificationId}`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_markRequestSeen (BRS-T-4)', () => {
    it('PATCHes request/seen/:id on the results API base', done => {
      service.PATCH_markRequestSeen(9821).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['apiBaseUrl']}request/seen/9821`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_markAllRequestsSeen (BRS-T-4)', () => {
    it('PATCHes request/seen-all on the results API base', done => {
      service.PATCH_markAllRequestsSeen().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['apiBaseUrl']}request/seen-all`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_readAllNotifications', () => {
    it('should call PATCH_readAllNotifications and return expected data', done => {
      service.PATCH_readAllNotifications().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}notification/read-all`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_handlePopUpViewed', () => {
    it('should call PATCH_handlePopUpViewed and return expected data', done => {
      const userId = 99;
      service.PATCH_handlePopUpViewed(userId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}auth/user/last-pop-up-viewed/${userId}`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('GET_userAllNotificationSettings', () => {
    it('should call GET_userAllNotificationSettings and return expected data', done => {
      service.GET_userAllNotificationSettings().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}user-notification-settings/all`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_userNotificationSettingsByInitiativeId', () => {
    it('should call PATCH_userNotificationSettingsByInitiativeId and return expected data', done => {
      const mockBody = { initiativeId: 1, enabled: true };
      service.PATCH_userNotificationSettingsByInitiativeId(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}user-notification-settings/update`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(mockBody);
      req.flush(mockResponse);
    });
  });

  describe('POST_AdminKPExcelReport', () => {
    it('should call POST_AdminKPExcelReport and return expected data', done => {
      const mockBody = { filters: [] };
      service.POST_AdminKPExcelReport(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service.apiBaseUrl}results-knowledge-products/get/excel-report`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('PUT_updateAdminKPConfidenceLevel', () => {
    it('should call PUT_updateAdminKPConfidenceLevel and return expected data', done => {
      const mockBody = { variable: 'test', value: 0.5 };
      service.PUT_updateAdminKPConfidenceLevel(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/global-parameters/update/variable`);
      expect(req.request.method).toBe('PUT');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_updateRequest - isP25 branch', () => {
    it('should use apiBaseUrlV2 when isP25 is true', done => {
      const mockBody = {};
      service.PATCH_updateRequest(mockBody, true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['apiBaseUrlV2']}request/update`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('GET_p25GreenChecksByResultId', () => {
    it('should call GET_p25GreenChecksByResultId and return expected data', done => {
      service.GET_p25GreenChecksByResultId().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}results/results-validation/get/green-checks/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_globalNarratives', () => {
    it('should call GET_globalNarratives and return expected data', done => {
      const name = 'test-narrative';
      service.GET_globalNarratives(name).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/global-narratives/name/${name}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GETInnovationByResultId - isP25 branch', () => {
    it('should use p25Url when isP25 is true', done => {
      const resultId = 1;
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GETInnovationByResultId(resultId, true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}ipsr-framework/ipsr-general-information/innovation/${resultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('GETAllClarisaInnovationUseLevelsV2', () => {
    it('should call GETAllClarisaInnovationUseLevelsV2 and return expected data', done => {
      service.GETAllClarisaInnovationUseLevelsV2().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}v2/clarisa/innovation-use-levels`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('PATCHInnovationPathwayStepFourBilaterals (v2)', () => {
    it('should call PATCHInnovationPathwayStepFourBilaterals and return expected data', done => {
      const mockBody = {};
      service.PATCHInnovationPathwayStepFourBilaterals(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${service['baseApiBaseUrlV2']}ipsr-framework/ipsr-pathway/save/step-four/bilaterals/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('GETInnovationPathwayStepFourByRiId - isP25 branch', () => {
    it('should use p25Url when isP25 is true', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GETInnovationPathwayStepFourByRiId(true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${service['baseApiBaseUrlV2']}ipsr-framework/ipsr-pathway/get/step-four/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('PATCHInnovationPathwayStepFourByRiId - isP25 branch', () => {
    it('should use p25Url when isP25 is true', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCHInnovationPathwayStepFourByRiId(mockBody, true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${service['baseApiBaseUrlV2']}ipsr-framework/ipsr-pathway/save/step-four/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('getCompletenessStatus - isP25 branch', () => {
    it('should use baseApiBaseUrlV2 when isP25 is true', done => {
      service.getCompletenessStatus(true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${service['baseApiBaseUrlV2']}ipsr/results-innovation-packages-validation-module/get/green-checks/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_questionsInnovationDevelopmentP25', () => {
    it('should call GET_questionsInnovationDevelopmentP25 and return expected data', done => {
      service.GET_questionsInnovationDevelopmentP25().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}results/questions/innovation-development/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_investmentDiscontinuedOptions', () => {
    it('should call GET_investmentDiscontinuedOptions and return expected data', done => {
      const resultTypeId = 5;
      service.GET_investmentDiscontinuedOptions(resultTypeId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/investment-discontinued-options/${resultTypeId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_cgiarEntityTypes', () => {
    it('should call GET_cgiarEntityTypes and return expected data', done => {
      service.GET_cgiarEntityTypes().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/cgiar-entity-types`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_fullReport', () => {
    it('should call GET_fullReport and return expected data', done => {
      service.GET_fullReport().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}contribution-to-indicators/get/full-report`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_contributionsDetailsResults', () => {
    it('should call GET_contributionsDetailsResults and return expected data', done => {
      const userId = 42;
      service.GET_contributionsDetailsResults(userId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/get/all/roles/${userId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('getNotionData', () => {
    it('should call getNotionData and return expected data', done => {
      service.getNotionData().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.releasesNotesApiUrl}/databases/035e13d090ff4251acb12f8e5e2171f4/query?projects=PRMS%20Reporting%20tool,QA%20Platform,CGIAR%20Results%20Dashboard,CLARISA`
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('getNotionPage', () => {
    it('should call getNotionPage and return expected data', done => {
      const pageId = 'page123';
      service.getNotionPage(pageId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.releasesNotesApiUrl}/pages/${pageId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('getNotionBlockChildren', () => {
    it('should call getNotionBlockChildren and return expected data', done => {
      const blockId = 'block123';
      service.getNotionBlockChildren(blockId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.releasesNotesApiUrl}/blocks/${blockId}/children`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_updateUserStatus', () => {
    it('should call PATCH_updateUserStatus and return expected data', done => {
      const mockBody = { user_id: 1, status: 'Active' } as any;
      service.PATCH_updateUserStatus(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}auth/user/change/status`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('GET_searchUser', () => {
    it('should build query with all params provided and entityIds as numbers', done => {
      service.GET_searchUser('john', 'Yes', 'Active', [1, 2, 3] as any).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(r => r.url.includes('auth/user/search') && r.url.includes('user=john') && r.url.includes('cgIAR=Yes') && r.url.includes('status=Active') && r.url.includes('entityIds=1,2,3'));
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should build query with entityIds as objects with id property', done => {
      service.GET_searchUser('', '', '', [{ id: 10 }, { id: 20 }] as any).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(r => r.url.includes('auth/user/search') && r.url.includes('entityIds=10,20'));
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should not add entityIds when array is empty', done => {
      service.GET_searchUser('john', '', '', []).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(r => r.url.includes('auth/user/search') && r.url.includes('user=john') && !r.url.includes('entityIds'));
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('POST_createUser', () => {
    it('should call POST_createUser and return expected data', done => {
      const mockBody = { email: 'test@test.com' };
      service.POST_createUser(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}auth/user/create`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('GET_portfolioList', () => {
    it('should call GET_portfolioList and return expected data', done => {
      service.GET_portfolioList().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/portfolios`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_roles', () => {
    it('should call GET_roles and return expected data', done => {
      service.GET_roles().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}auth/role`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_changeUserStatus', () => {
    it('should call PATCH_changeUserStatus and return expected data', done => {
      const mockBody = { userId: 1, status: 'Inactive' };
      service.PATCH_changeUserStatus(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}auth/user/change/status`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('GET_findRoleByEntity', () => {
    it('should call GET_findRoleByEntity and return expected data', done => {
      const email = 'test@test.com';
      service.GET_findRoleByEntity(email).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}auth/user/find/role_by_entity?email=${email}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_updateUserRoles', () => {
    it('should call PATCH_updateUserRoles and return expected data', done => {
      const mockBody = {
        email: 'test@test.com',
        role_assignments: [{ role_id: 1, entity_id: 2 }],
        role_platform: 1,
        first_name: 'John',
        last_name: 'Doe'
      };
      service.PATCH_updateUserRoles(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}auth/user/update/roles`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('POST_uploadFile', () => {
    it('should call POST_uploadFile and return expected data', done => {
      const formData = new FormData();
      const headers = new HttpHeaders({ 'Content-Type': 'multipart/form-data' });
      service.POST_uploadFile(formData, headers).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.fileManagerUrl}api/file-management/prms/upload-file`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('POST_fileMining', () => {
    it('should call POST_fileMining and return expected data', done => {
      const formData = new FormData();
      const headers = new HttpHeaders({ 'Content-Type': 'multipart/form-data' });
      service.POST_fileMining(formData, headers).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.textMiningUrl}prms/text-mining`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('GET_impactAreasScoresComponentsAll', () => {
    it('should call GET_impactAreasScoresComponentsAll and return expected data', done => {
      service.GET_impactAreasScoresComponentsAll().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/impact-areas-scores-components/all`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_TocResultsByAowId', () => {
    it('should call GET_TocResultsByAowId without year', done => {
      service.GET_TocResultsByAowId('entity1', 'aow1').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/toc-results?program=entity1&areaOfWork=aow1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should call GET_TocResultsByAowId with year', done => {
      service.GET_TocResultsByAowId('entity1', 'aow1', '2024').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/toc-results?program=entity1&areaOfWork=aow1&year=2024`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should append versionId to the URL when provided as a finite number', done => {
      service.GET_TocResultsByAowId('entity1', 'aow1', '2024', 34).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/results-framework-reporting/toc-results?program=entity1&areaOfWork=aow1&year=2024&versionId=34`
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should omit versionId when given a non-finite value (FAIL input)', done => {
      service.GET_TocResultsByAowId('entity1', 'aow1', undefined, Number('not-a-number')).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/toc-results?program=entity1&areaOfWork=aow1`);
      expect(req.request.method).toBe('GET');
      expect(req.request.urlWithParams).not.toContain('versionId');
      req.flush(mockResponse);
    });
  });

  describe('GET_IndicatorContributionSummary', () => {
    it('should call GET_IndicatorContributionSummary and return expected data', done => {
      service.GET_IndicatorContributionSummary('entity1').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/programs/indicator-contribution-summary?program=entity1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_2030Outcomes', () => {
    it('should call GET_2030Outcomes and return expected data', done => {
      service.GET_2030Outcomes('entity1').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/toc-results/2030-outcomes?programId=entity1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should append versionId to the URL when provided as a finite number', done => {
      service.GET_2030Outcomes('entity1', 34).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/toc-results/2030-outcomes?programId=entity1&versionId=34`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should omit versionId when given a non-finite value (FAIL input)', done => {
      service.GET_2030Outcomes('entity1', Number('not-a-number')).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/toc-results/2030-outcomes?programId=entity1`);
      expect(req.request.method).toBe('GET');
      expect(req.request.urlWithParams).not.toContain('versionId');
      req.flush(mockResponse);
    });
  });

  describe('GET_IntermediateOutcomes', () => {
    it('should call GET_IntermediateOutcomes and return expected data', done => {
      service.GET_IntermediateOutcomes('entity1').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/toc-results/intermediate-outcomes?programId=entity1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should append versionId to the URL when provided as a finite number', done => {
      service.GET_IntermediateOutcomes('entity1', 34).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/results-framework-reporting/toc-results/intermediate-outcomes?programId=entity1&versionId=34`
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should omit versionId when given a non-finite value (FAIL input)', done => {
      service.GET_IntermediateOutcomes('entity1', Number('not-a-number')).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/toc-results/intermediate-outcomes?programId=entity1`);
      expect(req.request.method).toBe('GET');
      expect(req.request.urlWithParams).not.toContain('versionId');
      req.flush(mockResponse);
    });
  });

  describe('GET_W3BilateralProjects', () => {
    it('should call GET_W3BilateralProjects and return expected data', done => {
      service.GET_W3BilateralProjects('toc123').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/bilateral-projects?tocResultId=toc123`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_W3BilateralProjectsByProgram', () => {
    it('should call GET_W3BilateralProjectsByProgram and return expected data', done => {
      service.GET_W3BilateralProjectsByProgram('SP01').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/bilateral-projects/by-program?programId=SP01`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_impactLevelCounts', () => {
    it('should GET the impact counts with initiativeId and versionId query params', done => {
      service.GET_impactLevelCounts('SP01', 7).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/impact-level/counts?initiativeId=SP01&versionId=7`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('POST_createResult', () => {
    it('should call POST_createResult and return expected data', done => {
      const mockBody = { name: 'test' };
      service.POST_createResult(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/create`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  // @akili-spec result-framework-reporting/kpi-row-status-counts (KRC-T-2)
  describe('GET_IndicatorResultStatusLinks', () => {
    const base = `${environment.apiBaseUrl}api/results-framework-reporting/indicator-result-status-links`;

    it('sends program and versionId', () => {
      service.GET_IndicatorResultStatusLinks('SP03', 8).subscribe();
      const req = httpMock.expectOne(`${base}?program=SP03&versionId=8`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('omits versionId when absent', () => {
      service.GET_IndicatorResultStatusLinks('SP03').subscribe();
      httpMock.expectOne(`${base}?program=SP03`).flush(mockResponse);
    });
  });

  describe('GET_ExistingResultsContributors', () => {
    it('should call GET_ExistingResultsContributors and return expected data', done => {
      service.GET_ExistingResultsContributors('rtr1', 'tri1').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/results-framework-reporting/existing-result-contributors?resultTocResultId=rtr1&tocResultIndicatorId=tri1`
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    // @akili-spec changes/indicator-reported-results
    // IRR-R-3 / IRR-AC-1 — the drawer opts into the wider population with `scope=all`. The param is
    // appended ONLY when given, so every existing caller keeps the byte-identical URL asserted above.
    it('appends &scope=all only when a scope is given (IRR-R-3)', done => {
      service.GET_ExistingResultsContributors('rtr1', 'tri1', 'all').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/results-framework-reporting/existing-result-contributors?resultTocResultId=rtr1&tocResultIndicatorId=tri1&scope=all`
      );
      expect(req.request.url.endsWith('&scope=all')).toBe(true);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    // @akili-spec bugfix/reported-results-center-scoping (RRC-T-3, RRC-R-3)
    it('appends &tocIndicatorTargetId only when given, and omits it for null/empty', done => {
      service.GET_ExistingResultsContributors('rtr1', 'tri1', 'all', 607878).subscribe(() => done());
      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/results-framework-reporting/existing-result-contributors?resultTocResultId=rtr1&tocResultIndicatorId=tri1&scope=all&tocIndicatorTargetId=607878`
      );
      req.flush(mockResponse);

      service.GET_ExistingResultsContributors('rtr1', 'tri1', 'all', null).subscribe();
      const req2 = httpMock.expectOne(
        `${environment.apiBaseUrl}api/results-framework-reporting/existing-result-contributors?resultTocResultId=rtr1&tocResultIndicatorId=tri1&scope=all`
      );
      req2.flush(mockResponse);
    });
  });

  describe('GET_DashboardData', () => {
    it('should call GET_DashboardData and return expected data', done => {
      service.GET_DashboardData('entity1').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results-framework-reporting/dashboard?programId=entity1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_adUsersSearch', () => {
    it('should call GET_adUsersSearch and return expected data', done => {
      service.GET_adUsersSearch('john').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/ad-users/search?query=john`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_ContributorsPartners', () => {
    it('should call GET_ContributorsPartners and return expected data', done => {
      const spy = jest.spyOn(mockSaveButtonService, 'isGettingSectionPipe');
      service.GET_ContributorsPartners().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}contributors-partners/${service.currentResultId}`);
      expect(req.request.method).toBe('GET');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('PATCH_ContributorsPartners', () => {
    it('should call PATCH_ContributorsPartners and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCH_ContributorsPartners(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}contributors-partners/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('PATCH_updateUnplannedResult', () => {
    it('should call PATCH_updateUnplannedResult and return expected data', done => {
      const mockBody = {};
      service.PATCH_updateUnplannedResult(mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}contributors-partners/update/unplanned/result/${service.currentResultId}`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_BilateralTocMetadata', () => {
    it('should call PATCH_BilateralTocMetadata and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCH_BilateralTocMetadata(123, mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}results/bilateral/review-update/toc-metadata/123`);
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('PATCH_BilateralDataStandard', () => {
    it('should call PATCH_BilateralDataStandard and return expected data', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');
      service.PATCH_BilateralDataStandard(123, mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}results/bilateral/review-update/data-standard/123`);
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('PATCH_BilateralResultTitle', () => {
    it('should call PATCH_BilateralResultTitle and return expected data', done => {
      const mockBody = { title: 'New Title' };
      service.PATCH_BilateralResultTitle(123, mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrl']}results/bilateral/123/title`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('GET_ClarisaProjects', () => {
    it('should call GET_ClarisaProjects and return expected data', done => {
      service.GET_ClarisaProjects().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/projects/get/all`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_ClarisaPortfolios', () => {
    it('should call GET_ClarisaPortfolios and return expected data', done => {
      service.GET_ClarisaPortfolios().subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}clarisa/portfolios`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_ResultToReview', () => {
    it('should call GET_ResultToReview without centerIds', done => {
      service.GET_ResultToReview('prog1').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/by-program-and-centers?programId=prog1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should call GET_ResultToReview with centerIds of length 1', done => {
      service.GET_ResultToReview('prog1', ['center1']).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/by-program-and-centers?programId=prog1&centerIds=center1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should call GET_ResultToReview with centerIds of length > 1 (should not add param)', done => {
      service.GET_ResultToReview('prog1', ['center1', 'center2']).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/by-program-and-centers?programId=prog1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should call GET_ResultToReview with versionId when provided', done => {
      service.GET_ResultToReview('prog1', undefined, 36).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/by-program-and-centers?programId=prog1&versionId=36`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_PendingReviewCount', () => {
    it('should call GET_PendingReviewCount and return expected data', done => {
      service.GET_PendingReviewCount('prog1').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/pending-review?programId=prog1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('GET_BilateralResultDetail', () => {
    it('should call GET_BilateralResultDetail and return expected data', done => {
      service.GET_BilateralResultDetail(123).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/bilateral/123`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('PATCH_BilateralReviewDecision', () => {
    it('should call PATCH_BilateralReviewDecision and return expected data', done => {
      const mockBody = { decision: 'APPROVE' as const, justification: 'looks good' };
      service.PATCH_BilateralReviewDecision(123, mockBody).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/results/bilateral/123/review-decision`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('get_vesrsionDashboard - isP25 branch', () => {
    it('should use apiBaseUrlV2 when isP25 is true and inIpsr is falsy', done => {
      const init = 'init';
      service.ipsrDataControlSE.inIpsr = false;
      service.currentResultId = 5;
      service.get_vesrsionDashboard(init, true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['apiBaseUrlV2']}toc/get/version/${service.currentResultId}/initiative/${init}/resultToc`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('PATCHIpsrGeneralInfo - isP25 branch', () => {
    it('should use p25Url when isP25 is true', done => {
      const resultId = 10;
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.PATCHIpsrGeneralInfo(mockBody, resultId, true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${service['baseApiBaseUrlV2']}ipsr-framework/ipsr-general-information/general-information/${resultId}`);
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('GETContributorsByIpsrResultId - isP25 branch', () => {
    it('should use p25Url when isP25 is true and map response', done => {
      mockResponse = {
        response: {
          contributing_initiatives: {
            accepted_contributing_initiatives: [
              {
                official_code: '123',
                short_name: 'SN',
                initiative_name: 'Initiative Name'
              }
            ],
            pending_contributing_initiatives: []
          }
        }
      };

      service.GETContributorsByIpsrResultId(true).subscribe(response => {
        expect(response.response.contributing_initiatives.accepted_contributing_initiatives[0].full_name).toBe(
          '123 - <strong>SN</strong> - Initiative Name'
        );
        done();
      });

      const req = httpMock.expectOne(
        `${service['baseApiBaseUrlV2']}ipsr-framework/ipsr-contributors-partners/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('PATCHContributorsByIpsrResultId - isP25 branch', () => {
    it('should use p25Url when isP25 is true', done => {
      const mockBody = {};
      const spy = jest.spyOn(mockSaveButtonService, 'isSavingPipe');

      service.PATCHContributorsByIpsrResultId(mockBody, true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${service['baseApiBaseUrlV2']}ipsr-framework/ipsr-contributors-partners/${service.ipsrDataControlSE.resultInnovationId}`
      );
      expect(req.request.method).toBe('PATCH');
      expect(spy).toHaveBeenCalled();
      req.flush(mockResponse);
    });
  });

  describe('PATCH_versioningAnnually - replicateIPSR branch', () => {
    it('should use innovation-package path when replicateIPSR is true', done => {
      service.PATCH_versioningAnnually(true).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiBaseUrl}api/versioning/execute/annual/replicate/innovation-package`);
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  // W12-R-2 / W12-R-4: the Overview matrix must be scoped to the same phase as the
  // Results tab (`GET_ResultToReview`'s versionId pattern, results-api.service.ts:1505).
  describe('GET_IndicatorContributionSummary — versionId query param (W12-R-2 / W12-R-4)', () => {
    it('should omit versionId from the URL when not provided', done => {
      service.GET_IndicatorContributionSummary('SP04').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/results-framework-reporting/programs/indicator-contribution-summary?program=SP04`
      );
      expect(req.request.method).toBe('GET');
      expect(req.request.urlWithParams).not.toContain('versionId');
      req.flush(mockResponse);
    });

    it('should append versionId to the URL when provided as a finite number', done => {
      service.GET_IndicatorContributionSummary('SP04', 12).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/results-framework-reporting/programs/indicator-contribution-summary?program=SP04&versionId=12`
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should omit versionId when given a non-finite value (FAIL input)', done => {
      service.GET_IndicatorContributionSummary('SP04', Number('not-a-number')).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}api/results-framework-reporting/programs/indicator-contribution-summary?program=SP04`
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  // @akili-spec changes/progress-tracker-pull-bridge/progress-tracker-results-browse (PTB-T-1)
  describe('GET_progressTrackerResults', () => {
    // PTB-T-1 falsifier: the assertion is on the FULL built URL, not a path suffix — a suffix-only
    // check would pass under both baseApiBaseUrl and the apiBaseUrl trap (design.md §4).
    it('builds the full URL under baseApiBaseUrl (api/), not apiBaseUrl (api/results/)', done => {
      service.GET_progressTrackerResults(123, {}).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const expectedUrl = `${environment.apiBaseUrl}api/progress-tracker/indicators/123/results`;
      const req = httpMock.expectOne(r => r.url === expectedUrl);
      expect(req.request.url).toBe(expectedUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('forwards params as-is, including a literal boolean refresh (never 1/0)', done => {
      const params = { max_results: 5, refresh: true, mode: 'auto' };
      service.GET_progressTrackerResults(123, params).subscribe(() => done());

      const req = httpMock.expectOne(r => r.url === `${environment.apiBaseUrl}api/progress-tracker/indicators/123/results`);
      expect(req.request.params.get('max_results')).toBe('5');
      expect(req.request.params.get('refresh')).toBe('true');
      expect(req.request.params.get('mode')).toBe('auto');
      req.flush(mockResponse);
    });

    it('adds the trimmed center acronym as a query param when given', done => {
      service.GET_progressTrackerResults(123, { max_results: 5 }, ' CIAT ').subscribe(() => done());

      const req = httpMock.expectOne(r => r.url === `${environment.apiBaseUrl}api/progress-tracker/indicators/123/results`);
      expect(req.request.params.get('center')).toBe('CIAT');
      expect(req.request.params.get('max_results')).toBe('5');
      req.flush(mockResponse);
    });

    it('sends no center param when the center is empty or null', done => {
      service.GET_progressTrackerResults(123, {}, '  ').subscribe(() => done());

      const req = httpMock.expectOne(r => r.url === `${environment.apiBaseUrl}api/progress-tracker/indicators/123/results`);
      expect(req.request.params.has('center')).toBe(false);
      req.flush(mockResponse);
    });
  });

  // @akili-spec changes/progress-tracker-pull-bridge/progress-tracker-results-browse (PTB-T-1)
  describe('GET_progressTrackerReadyCounts', () => {
    it('builds the full URL under baseApiBaseUrl (api/), not apiBaseUrl (api/results/)', done => {
      service.GET_progressTrackerReadyCounts(456, {}).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const expectedUrl = `${environment.apiBaseUrl}api/progress-tracker/programs/456/ready-counts`;
      const req = httpMock.expectOne(r => r.url === expectedUrl);
      expect(req.request.url).toBe(expectedUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('forwards params as-is', done => {
      const params = { min_evidence: 2 };
      service.GET_progressTrackerReadyCounts(456, params).subscribe(() => done());

      const req = httpMock.expectOne(r => r.url === `${environment.apiBaseUrl}api/progress-tracker/programs/456/ready-counts`);
      expect(req.request.params.get('min_evidence')).toBe('2');
      req.flush(mockResponse);
    });
  });

  describe('GET_progressTrackerIndicatorActivity', () => {
    it('builds the full URL under baseApiBaseUrl and encodes the program id', done => {
      service.GET_progressTrackerIndicatorActivity('SP 01').subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const expectedUrl = `${environment.apiBaseUrl}api/progress-tracker/programs/SP%2001/indicator-activity`;
      const req = httpMock.expectOne(r => r.url === expectedUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });
  describe('GET_PortfolioTocCoverage', () => {
    const base = `${environment.apiBaseUrl}api/results-framework-reporting/toc-results/portfolio-coverage`;

    it('sends versionId as a query parameter and returns the envelope untouched', done => {
      const envelope = { response: { versionId: 36, programs: [], portfolio: { total: 0, covered: 0 } }, message: 'ok', status: 200 };
      service.GET_PortfolioTocCoverage(36).subscribe(res => {
        expect(res).toEqual(envelope);
        done();
      });
      const req = httpMock.expectOne(`${base}?versionId=36`);
      expect(req.request.method).toBe('GET');
      req.flush(envelope);
    });

    it('omits the query string without a versionId', () => {
      service.GET_PortfolioTocCoverage().subscribe();
      const req = httpMock.expectOne(base);
      expect(req.request.method).toBe('GET');
      req.flush({});
    });

    it('omits the query string for a non-finite versionId', () => {
      service.GET_PortfolioTocCoverage(NaN).subscribe();
      httpMock.expectOne(base).flush({});
    });
  });

  describe('GET_PortfolioBilateralProjects', () => {
    const base = `${environment.apiBaseUrl}api/results-framework-reporting/portfolio/bilateral-projects`;

    it('sends versionId as a query parameter and returns the envelope untouched', done => {
      const envelope = { response: { versionId: 36, byProgram: [], byCenter: [] }, message: 'ok', status: 200 };
      service.GET_PortfolioBilateralProjects(36).subscribe(res => {
        expect(res).toEqual(envelope);
        done();
      });
      const req = httpMock.expectOne(`${base}?versionId=36`);
      expect(req.request.method).toBe('GET');
      req.flush(envelope);
    });

    it('omits the query string without a versionId', () => {
      service.GET_PortfolioBilateralProjects().subscribe();
      const req = httpMock.expectOne(base);
      expect(req.request.method).toBe('GET');
      req.flush({});
    });

    it('omits the query string for a non-finite versionId', () => {
      service.GET_PortfolioBilateralProjects(NaN).subscribe();
      httpMock.expectOne(base).flush({});
    });
  });

  describe('GET_PortfolioBilateralProjectList', () => {
    const base = `${environment.apiBaseUrl}api/results-framework-reporting/portfolio/bilateral-projects/list`;

    it('sends versionId as a query parameter and returns the envelope untouched', done => {
      const envelope = { response: { versionId: 36, phaseYear: 2026, projects: [] }, message: 'ok', status: 200 };
      service.GET_PortfolioBilateralProjectList(36).subscribe(res => {
        expect(res).toEqual(envelope);
        done();
      });
      const req = httpMock.expectOne(r => r.url.endsWith('portfolio/bilateral-projects/list?versionId=36'));
      expect(req.request.method).toBe('GET');
      req.flush(envelope);
    });

    it('omits the query string without a versionId or with a non-finite one', () => {
      service.GET_PortfolioBilateralProjectList().subscribe();
      httpMock.expectOne(base).flush({});
      service.GET_PortfolioBilateralProjectList(NaN).subscribe();
      httpMock.expectOne(base).flush({});
    });
  });

  describe('GET_PortfolioResultDimensions', () => {
    const base = `${environment.apiBaseUrl}api/results-framework-reporting/portfolio/result-dimensions`;

    it('sends versionId as a query parameter and returns the envelope untouched', done => {
      const envelope = { response: { versionId: 36, projectLinks: [[1, 2]], centerLinks: [[1, 'CENTER-1']] }, message: 'ok', status: 200 };
      service.GET_PortfolioResultDimensions(36).subscribe(res => {
        expect(res).toEqual(envelope);
        done();
      });
      const req = httpMock.expectOne(`${base}?versionId=36`);
      expect(req.request.method).toBe('GET');
      req.flush(envelope);
    });

    it('omits the query string without a versionId', () => {
      service.GET_PortfolioResultDimensions().subscribe();
      const req = httpMock.expectOne(base);
      expect(req.request.method).toBe('GET');
      req.flush({});
    });

    it('omits the query string for a non-finite versionId', () => {
      service.GET_PortfolioResultDimensions(NaN).subscribe();
      httpMock.expectOne(base).flush({});
    });
  });

  describe('impact level (IRD-T-1)', () => {
    const base = `${environment.apiBaseUrl}api/results-framework-reporting/impact-level`;

    it('GET_impactStudyTypes hits study-types', () => {
      service.GET_impactStudyTypes().subscribe();
      const req = httpMock.expectOne(`${base}/study-types`);
      expect(req.request.method).toBe('GET');
      req.flush({});
    });

    it('GET_impactLevelInfo hits get/result/:id', () => {
      service.GET_impactLevelInfo(77).subscribe();
      const req = httpMock.expectOne(`${base}/get/result/77`);
      expect(req.request.method).toBe('GET');
      req.flush({});
    });

    it('PATCH_impactLevelInfo hits save/result/:id with the body', () => {
      const body = { impact_study_type_id: 2, cgiar_contribution: 'x', previously_reported: true, previous_result_ids: [1, 2] };
      service.PATCH_impactLevelInfo(77, body).subscribe();
      const req = httpMock.expectOne(`${base}/save/result/77`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(body);
      req.flush({});
    });

    it('GET_impactPreviousResultsSearch omits null/empty params and sends typeIds as csv', () => {
      service
        .GET_impactPreviousResultsSearch({ q: 'rice', versionId: null, portfolioId: '', typeIds: [1, 7], excludeResultId: 5, page: 1, limit: 20 })
        .subscribe();
      const req = httpMock.expectOne(r => r.url === `${base}/previous-results/search`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.keys().sort()).toEqual(['excludeResultId', 'limit', 'page', 'q', 'typeIds']);
      expect(req.request.params.get('typeIds')).toBe('1,7');
      expect(req.request.params.get('q')).toBe('rice');
      req.flush({});
    });

    it('GET_impactPreviousResultsSearch sends no params for empty input and skips empty typeIds', () => {
      service.GET_impactPreviousResultsSearch({ typeIds: [] }).subscribe();
      const req = httpMock.expectOne(r => r.url === `${base}/previous-results/search`);
      expect(req.request.params.keys()).toEqual([]);
      req.flush({});
    });

    it('GET_resultTypes hits results types/all', () => {
      service.GET_resultTypes().subscribe();
      const req = httpMock.expectOne(`${service.apiBaseUrl}types/all`);
      expect(req.request.method).toBe('GET');
      req.flush({});
    });
  });
});
