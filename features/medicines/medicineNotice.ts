// One notice for the Medications tab, set by M02, M03 and M04 just before they leave: "Atorvastatin
// resumed", "Metformin added to your schedule", "Cetirizine recorded" with Undo (5 s). The tab shows
// it and clears it. Messages carry a medicine name, so they are shown but never logged (rule 8).
export interface MedicineNotice {
  message: string;
  /** Undo for a medicine just recorded (M04): deletes that course, so no entry is left. */
  undoCourseId?: string;
}

type Listener = () => void;

export class MedicineNoticeStore {
  private current: MedicineNotice | null = null;
  private listeners = new Set<Listener>();

  getState = (): MedicineNotice | null => this.current;

  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  set(notice: MedicineNotice | null): void {
    this.current = notice;
    this.listeners.forEach((l) => l());
  }
}

export const medicineNotice = new MedicineNoticeStore();
