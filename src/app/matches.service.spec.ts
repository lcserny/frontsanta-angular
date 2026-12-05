import {TestBed} from '@angular/core/testing';
import {HttpClientTestingModule, HttpTestingController} from '@angular/common/http/testing';
import {provideRouter} from '@angular/router';
import {MatchesService} from './matches.service';
import {NamesWrapper} from './models/matches.model';

describe('MatchesService', () => {
  let service: MatchesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [provideRouter([])]
    });

    service = TestBed.inject(MatchesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('generateLinks', () => {
    it('should POST the names and map pairs to find-match URLs', () => {
      const namesWrapper: NamesWrapper = {
        names: {
          'Alice': ['Bob'],
          'Bob': []
        }
      };

      let result: string[] | undefined;
      service.generateLinks(namesWrapper).subscribe(links => result = links);

      const req = httpMock.expectOne('/api/matches');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(namesWrapper);
      req.flush([
        {name: 'Alice', token: 'token-1'},
        {name: 'Bob', token: 'token-2'}
      ]);

      expect(result).toEqual([
        '/find-match/Alice/token-1',
        '/find-match/Bob/token-2'
      ]);
    });
  });

  describe('revealTarget', () => {
    it('should POST to the reveal endpoint and return the target', () => {
      let result: string | undefined;
      service.revealTarget('abc123').subscribe(target => result = target);

      const req = httpMock.expectOne('/api/matches/abc123/reveal');
      expect(req.request.method).toBe('POST');
      req.flush({target: 'Bob'});

      expect(result).toBe('Bob');
    });
  });

  describe('resetParticipants', () => {
    it('should issue a DELETE request on /api/matches', () => {
      let completed = false;
      service.resetParticipants().subscribe(() => completed = true);

      const req = httpMock.expectOne('/api/matches');
      expect(req.request.method).toBe('DELETE');
      expect(completed).toBeFalse();
      req.flush(null);

      expect(completed).toBeTrue();
    });
  });
});