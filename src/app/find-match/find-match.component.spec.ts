import {ComponentFixture, TestBed} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {HttpClientTestingModule, HttpTestingController} from '@angular/common/http/testing';
import {ActivatedRoute, provideRouter} from '@angular/router';
import {FindMatchComponent} from './find-match.component';

describe('FindMatchComponent', () => {
  let component: FindMatchComponent;
  let fixture: ComponentFixture<FindMatchComponent>;
  let httpMock: HttpTestingController;

  function setup(params: Record<string, string>) {
    TestBed.configureTestingModule({
      imports: [
        FindMatchComponent,
        HttpClientTestingModule
      ],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => params[key] ?? null
              }
            }
          }
        }
      ]
    });

    fixture = TestBed.createComponent(FindMatchComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }

  afterEach(() => {
    fixture?.destroy();
    httpMock?.verify();
  });

  it('should show the sender name from the route params', () => {
    setup({from: 'Alice', token: 'token-1'});

    const h1 = fixture.debugElement.query(By.css('h1'));
    expect(h1.nativeElement.textContent).toContain('Alice');
  });

  it('should show the reveal button when a token is present', () => {
    setup({from: 'Alice', token: 'token-1'});

    expect(fixture.debugElement.query(By.css('.reveal-button'))).toBeTruthy();
  });

  it('should not show the reveal button without a token', () => {
    setup({from: 'Alice'});

    expect(fixture.debugElement.query(By.css('.reveal-button'))).toBeNull();
  });

  it('should reveal the target on click', () => {
    setup({from: 'Alice', token: 'token-1'});

    (fixture.debugElement.query(By.css('.reveal-button')).nativeElement as HTMLButtonElement).click();
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/matches/token-1/reveal');
    expect(req.request.method).toBe('POST');
    req.flush({target: 'Bob'});
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('h2')).nativeElement.textContent).toContain('Bob');
    expect(fixture.debugElement.query(By.css('.reveal-button'))).withContext('the reveal button should be gone').toBeNull();
  });

  it('should show a consumed message on 410', () => {
    setup({from: 'Alice', token: 'token-1'});

    (fixture.debugElement.query(By.css('.reveal-button')).nativeElement as HTMLButtonElement).click();
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/matches/token-1/reveal');
    req.flush('gone', {status: 410, statusText: 'Gone'});
    fixture.detectChanges();

    expect(component.consumed).toBeTrue();
    expect(fixture.debugElement.query(By.css('.error')).nativeElement.textContent)
      .toBe('Link was already accessed, it cannot be viewed again!');
  });

  it('should show a generic message on other errors', () => {
    setup({from: 'Alice', token: 'token-1'});

    (fixture.debugElement.query(By.css('.reveal-button')).nativeElement as HTMLButtonElement).click();
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/matches/token-1/reveal');
    req.flush('boom', {status: 500, statusText: 'Server Error'});
    fixture.detectChanges();

    expect(component.consumed).toBeFalse();
    expect(fixture.debugElement.query(By.css('.error')).nativeElement.textContent)
      .toBe('Could not reveal your match. Please try again.');
    expect(component.loading).toBeFalse();
  });

  it('should clear the snowflake timer on destroy', () => {
    setup({from: 'Alice', token: 'token-1'});

    const clearIntervalSpy = spyOn(window, 'clearInterval');
    component.ngOnDestroy();

    expect(clearIntervalSpy).toHaveBeenCalled();
  });
});