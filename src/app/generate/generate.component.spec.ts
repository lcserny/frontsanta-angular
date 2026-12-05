import {ComponentFixture, TestBed} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {HttpClientTestingModule, HttpTestingController} from '@angular/common/http/testing';
import {provideRouter} from '@angular/router';
import {GenerateComponent} from './generate.component';

describe('GenerateComponent', () => {
  let component: GenerateComponent;
  let fixture: ComponentFixture<GenerateComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        GenerateComponent,
        HttpClientTestingModule
      ],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(GenerateComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  function findButton(label: string): HTMLButtonElement {
    const button = fixture.debugElement.queryAll(By.css('button')).find(
      b => b.nativeElement.textContent.trim() === label
    )?.nativeElement as HTMLButtonElement;
    expect(button).withContext(`button "${label}" should exist`).toBeTruthy();
    return button;
  }

  it('should render a single participant row and the action buttons in tab order', () => {
    expect(component.participants.length).toBe(1);

    const actionButtons = fixture.debugElement.queryAll(By.css('.actions button')).map(
      b => b.nativeElement.textContent.trim()
    );
    expect(actionButtons).toEqual(['+ Add participant', 'Generate', 'Reset Game']);
  });

  it('should focus the first name input on page load', () => {
    expect(document.activeElement).toBe(fixture.debugElement.query(By.css('.name-input')).nativeElement);
  });

  it('should add a participant row and focus its name input on "+ Add participant"', () => {
    findButton('+ Add participant').click();
    fixture.detectChanges();

    expect(component.participants.length).toBe(2);

    const nameInputs = fixture.debugElement.queryAll(By.css('.name-input'));
    expect(nameInputs.length).toBe(2);
    expect(document.activeElement).withContext('focus should move to the new name input').toBe(nameInputs[1].nativeElement);
  });

  it('should POST the names and render the generated links on Generate', () => {
    component.participants.at(0).patchValue({name: 'Alice', exclusions: ''});
    component.addParticipant();
    fixture.detectChanges();
    component.participants.at(1).patchValue({name: 'Bob', exclusions: 'Alice, Charlie'});
    fixture.detectChanges();

    findButton('Generate').click();

    const req = httpMock.expectOne('/api/matches');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      names: {
        'Alice': [],
        'Bob': ['Alice', 'Charlie']
      }
    });
    req.flush([{name: 'Alice', token: 'token-1'}]);
    fixture.detectChanges();

    const anchors = fixture.debugElement.queryAll(By.css('.generated-links a'));
    expect(anchors.length).toBe(1);
    expect(anchors[0].nativeElement.getAttribute('href')).toBe('/find-match/Alice/token-1');
  });

  describe('reset game dialog', () => {
    it('should open the "Are you sure?" popup and focus the No button', () => {
      findButton('Reset Game').click();
      fixture.detectChanges();

      const modal = fixture.debugElement.query(By.css('.modal'));
      expect(modal).withContext('the dialog should be visible').toBeTruthy();
      expect(modal.nativeElement.textContent).toContain('Are you sure?');
      expect(document.activeElement).withContext('focus should move to the No button').toBe(
        fixture.debugElement.query(By.css('.modal-actions button:first-child')).nativeElement
      );
    });

    it('should close the popup and restore focus on No', () => {
      const resetButton = findButton('Reset Game');
      resetButton.click();
      fixture.detectChanges();

      const noButton = fixture.debugElement.query(By.css('.modal-actions button:first-child')).nativeElement as HTMLButtonElement;
      noButton.click();
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.modal'))).toBeNull();
      expect(document.activeElement).withContext('focus should return to Reset Game').toBe(resetButton);
    });

    it('should close the popup when clicking outside of it', () => {
      findButton('Reset Game').click();
      fixture.detectChanges();

      const backdrop = fixture.debugElement.query(By.css('.modal-backdrop')).nativeElement;
      backdrop.click();
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.modal'))).toBeNull();
    });

    it('should close the popup on Escape', () => {
      findButton('Reset Game').click();
      fixture.detectChanges();

      const modal = fixture.debugElement.query(By.css('.modal')).nativeElement;
      modal.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.modal'))).toBeNull();
    });

    it('should issue DELETE, clear the form and links, and close on Yes', () => {
      component.addParticipant();
      fixture.detectChanges();
      component.participants.at(0).patchValue({name: 'Alice'});
      component.links = ['/find-match/Alice/token-1'];
      fixture.detectChanges();

      findButton('Reset Game').click();
      fixture.detectChanges();

      findButton('Yes').click();

      const req = httpMock.expectOne('/api/matches');
      expect(req.request.method).toBe('DELETE');
      req.flush(null);
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.modal'))).toBeNull();
      expect(component.participants.length).toBe(1);
      expect(component.participants.at(0).value).toEqual({name: '', exclusions: ''});
      expect(component.links).toEqual([]);
      expect(document.activeElement).toBe(findButton('Reset Game'));
    });

    it('should show an error message when the reset request fails', () => {
      findButton('Reset Game').click();
      fixture.detectChanges();

      findButton('Yes').click();

      const req = httpMock.expectOne('/api/matches');
      expect(req.request.method).toBe('DELETE');
      req.flush('boom', {status: 500, statusText: 'Server Error'});
      fixture.detectChanges();

      expect(component.error).toContain('500');
      expect(fixture.debugElement.query(By.css('.modal'))).withContext('the dialog should stay open on error').toBeTruthy();
      expect(component.resetLoading).toBeFalse();
    });
  });
});