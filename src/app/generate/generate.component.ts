import {AfterViewChecked, AfterViewInit, Component, ElementRef, QueryList, ViewChild, ViewChildren} from '@angular/core';
import {NamesWrapper, Participant} from '../models/matches.model';
import {NgForOf, NgIf} from '@angular/common';
import {MatchesService} from '../matches.service';
import {FormArray, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule} from '@angular/forms';

@Component({
  selector: 'app-generate',
  imports: [
    NgForOf,
    FormsModule,
    ReactiveFormsModule,
    NgIf
  ],
  templateUrl: './generate.component.html',
  styleUrls: ['./generate.component.scss']
})
export class GenerateComponent implements AfterViewInit, AfterViewChecked {

  @ViewChildren('nameInput') nameInputs!: QueryList<ElementRef<HTMLInputElement>>;

  @ViewChild('resetGameButton') resetGameButton!: ElementRef<HTMLButtonElement>;
  @ViewChild('resetCancelButton') resetCancelButton?: ElementRef<HTMLButtonElement>;

  error: string = "";
  links: string[] = [];
  form: FormGroup;

  resetDialogOpen = false;
  resetLoading = false;

  private pendingFocusIndex: number | null = null;
  private pendingResetCancelFocus = false;

  constructor(private matchesService: MatchesService, private fb: FormBuilder) {
    this.form = this.fb.group({
      participants: this.fb.array([this.createParticipant()])
    });
  }

  get participants(): FormArray {
    return this.form.get('participants') as FormArray;
  }

  ngAfterViewInit(): void {
    // Focus the first name field on page load so keyboard navigation (Tab/Enter) works right away
    this.nameInputs.first?.nativeElement.focus();
  }

  ngAfterViewChecked(): void {
    if (this.pendingFocusIndex !== null && this.nameInputs.length > this.pendingFocusIndex) {
      this.nameInputs.get(this.pendingFocusIndex)?.nativeElement.focus();
      this.pendingFocusIndex = null;
    }
    if (this.pendingResetCancelFocus && this.resetCancelButton) {
      this.pendingResetCancelFocus = false;
      this.resetCancelButton.nativeElement.focus();
    }
  }

  addParticipant() {
    this.pendingFocusIndex = this.participants.length;
    this.participants.push(this.createParticipant());
  }

  createParticipant(): FormGroup {
    return this.fb.group({
      name: "",
      exclusions: ""
    });
  }

  generateLinks() {
    const data: Participant[] = this.participants.value.map((participant: any, idx: number) => ({
      name: participant.name,
      exclusions: participant.exclusions.split(",").map((item: string) => item.trim()).filter((item: string) => item.length > 0)
    }));

    const namesWrapper: NamesWrapper = {
      names: data.reduce((acc, curr) => {
        if (this.isNonEmptyString(curr.name)) {
          acc[curr.name] = curr.exclusions;
        }
        return acc;
      }, {} as Record<string, string[]>),
    };

    this.matchesService.generateLinks(namesWrapper).subscribe({
      next: links => {
        this.links = links;
        this.error = "";
      },
      error: err => {
        this.error = err.message || JSON.stringify(err);
      }
    });
  }

  isNonEmptyString(value: unknown): value is string {
    return typeof value === "string" && value.trim().length > 0;
  }

  openResetDialog() {
    this.resetDialogOpen = true;
    this.pendingResetCancelFocus = true;
  }

  closeResetDialog() {
    this.resetDialogOpen = false;
    this.resetGameButton?.nativeElement.focus();
  }

  confirmReset() {
    if (this.resetLoading) {
      return;
    }

    this.resetLoading = true;
    this.matchesService.resetParticipants().subscribe({
      next: () => {
        this.resetLoading = false;
        this.resetDialogOpen = false;
        this.participants.clear();
        this.participants.push(this.createParticipant());
        this.links = [];
        this.error = "";
        this.resetGameButton?.nativeElement.focus();
      },
      error: err => {
        this.resetLoading = false;
        this.error = err.message || JSON.stringify(err);
      }
    });
  }
}
