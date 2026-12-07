import { isRecord } from "./target-settings";

export const endNoteSections = [
  {
    key: "stance",
    label: "Stance",
    placeholder: "Contoh: Kedua kaki sejajar dengan target.",
  },
  {
    key: "aim",
    label: "Aim",
    placeholder: "Contoh: Panah bergeser ke kanan saat membidik tengah target.",
  },
  {
    key: "release",
    label: "Release",
    placeholder: "Contoh: Rilisnya kurang mulus.",
  },
  {
    key: "khatra",
    label: "Khatra",
    placeholder: "Contoh: Gerakan busur saat menggunakan khatra terasa lebih terkendali.",
  },
  {
    key: "additional",
    label: "Catatan tambahan",
    placeholder: "Contoh: Otot mulai terasa capek.",
  },
] as const;

export const practiceNoteSections = [
  {
    key: "self",
    label: "Catatan sendiri",
    placeholder: "Contoh: Latihan kali ini terasa lebih baik dari sebelumnya.",
  },
  {
    key: "coach",
    label: "Catatan pelatih",
    placeholder: "Contoh: Stance kurang konsisten.",
  },
] as const;

type EndNoteKey = (typeof endNoteSections)[number]["key"];
type PracticeNoteKey = (typeof practiceNoteSections)[number]["key"];

export type EndNoteSections = Partial<Record<EndNoteKey, string>>;
export type PracticeNoteSections = Partial<Record<PracticeNoteKey, string>>;
export type NoteSections = EndNoteSections & PracticeNoteSections;

export type EndNoteFields = {
  endNotes?: string[];
  endNoteSections?: Partial<Record<number, EndNoteSections>>;
};

export type PracticeNoteFields = {
  note?: string;
  practiceNoteSections?: PracticeNoteSections;
};

export function getEndNote(fields: EndNoteFields, endIndex: number): EndNoteSections {
  const legacy = fields.endNotes?.[endIndex];
  return fields.endNoteSections?.[endIndex] ?? (legacy === undefined ? {} : { additional: legacy });
}

export function getPracticeNote(fields: PracticeNoteFields): PracticeNoteSections {
  const legacy = fields.note;
  return fields.practiceNoteSections ?? (legacy === undefined ? {} : { self: legacy });
}

export function hasNoteText(note: NoteSections) {
  return Object.values(note).some((value) => value?.trim());
}

export function isValidNoteSections(
  value: unknown,
  sections: ReadonlyArray<{ key: keyof NoteSections }>,
) {
  return isRecord(value) && Object.entries(value).every(([key, text]) =>
    typeof text === "string" && sections.some((section) => section.key === key)
  );
}

export function isValidEndNoteMap(value: unknown, endCount: number) {
  return value === undefined || (isRecord(value) && Object.entries(value).every(([index, note]) =>
    /^(0|[1-9]\d*)$/.test(index) && Number(index) < endCount
    && isValidNoteSections(note, endNoteSections)
  ));
}

export function applyNoteEdits(note: NoteSections, edits: NoteSections): NoteSections {
  return Object.fromEntries(
    Object.entries({ ...note, ...edits }).filter(([, text]) => text?.trim()),
  );
}
