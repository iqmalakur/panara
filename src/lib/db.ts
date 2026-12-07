import Dexie, { Table } from "dexie";
import type { TargetConfig } from "../types/target";
import type { ArrowEntry, SessionModeFields } from "../types/target-session";
import { completeEnd, isValidTargetSession, scoreProjection, validEndNotes } from "./target-session";
import {
  applyNoteEdits, endNoteSections, getEndNote, getPracticeNote, isValidEndNoteMap,
  isValidNoteSections, practiceNoteSections,
  type EndNoteFields, type NoteSections, type PracticeNoteFields,
} from "./notes";

export type Practice = SessionModeFields & EndNoteFields & PracticeNoteFields & {
  id?: number;
  createdAt: Date;
  endCount: number;
  targetScores: number[];
  userScores: number[][];
  title?: string;
  distance?: number;
  totalScore?: number;
  sessionId?: string;
  schemaVersion?: 2;
  targetSnapshot?: TargetConfig;
  ends?: ArrowEntry[][];
};

function validatePractice(practice: Practice) {
  if ((practice.note !== undefined && typeof practice.note !== "string")
    || (practice.practiceNoteSections !== undefined
      && !isValidNoteSections(practice.practiceNoteSections, practiceNoteSections))) {
    throw new Error("Invalid practice note");
  }
  if ((practice.mode === undefined || practice.mode === "scoring")
    && practice.schemaVersion === undefined
    && practice.targetSnapshot === undefined && practice.ends === undefined) {
    if (!validEndNotes(practice.endNotes, practice.userScores.length)
      || !isValidEndNoteMap(practice.endNoteSections, practice.userScores.length)) {
      throw new Error("Invalid end notes");
    }
    return practice;
  }

  const session = {
    ...practice, currentEnd: 1, isStarted: true,
  };
  if (!isValidTargetSession(session) || !session.ends.every(completeEnd)
    || !(practice.createdAt instanceof Date) || !Number.isFinite(practice.createdAt.getTime())) {
    throw new Error("Invalid saved target session");
  }
  const projection = scoreProjection(session);
  if (JSON.stringify(projection.userScores) !== JSON.stringify(practice.userScores)
    || JSON.stringify(projection.targetScores) !== JSON.stringify(practice.targetScores)) {
    throw new Error("Inconsistent saved target scores");
  }
  return practice;
}

export interface CompletedSession {
  sessionId: string;
  practiceId: number;
}

export class ArcherScoreDB extends Dexie {
  practices!: Table<Practice, number>;
  completedSessions!: Table<CompletedSession, string>;

  constructor(name = "ArcherScoreDB") {
    super(name);
    this.version(1).stores({
      practices: "++id, createdAt, distance, title",
    });
    this.version(2).stores({ completedSessions: "sessionId" });
  }

  async addPractice(practice: Practice): Promise<Practice> {
    validatePractice(practice);
    const { sessionId } = practice;
    if (!sessionId) {
      const id = await this.practices.add(practice);
      return { ...practice, id };
    }

    return this.transaction("rw", this.practices, this.completedSessions, async () => {
      const completed = await this.completedSessions.get(sessionId);
      if (completed) return (await this.practices.get(completed.practiceId)) ?? practice;

      const practiceId = await this.practices.add(practice);
      await this.completedSessions.add({ sessionId, practiceId });
      return { ...practice, id: practiceId };
    });
  }

  async getCompletedSession(sessionId: string): Promise<CompletedSession | undefined> {
    return this.completedSessions.get(sessionId);
  }

  async getPractices(): Promise<Practice[]> {
    const practices = await this.practices.orderBy("createdAt").reverse().toArray();
    return practices.map(validatePractice);
  }

  async getPractice(id: number): Promise<Practice | undefined> {
    const practice = await this.practices.get(id);
    return practice ? validatePractice(practice) : undefined;
  }

  async updatePracticeNote(id: number, edits: NoteSections, endIndex?: number): Promise<Practice> {
    return this.transaction("rw", this.practices, async () => {
      const practice = await this.getPractice(id);
      if (!practice) throw new Error("Practice no longer exists");
      if (endIndex !== undefined
        && (!Number.isInteger(endIndex) || endIndex < 0 || endIndex >= practice.userScores.length)) {
        throw new Error("Invalid practice end");
      }

      const sections = endIndex === undefined ? practiceNoteSections : endNoteSections;
      if (!isValidNoteSections(edits, sections)) throw new Error("Invalid note edits");

      const changes = endIndex === undefined ? {
        practiceNoteSections: applyNoteEdits(getPracticeNote(practice), edits),
      } : {
        endNoteSections: {
          ...practice.endNoteSections,
          [endIndex]: applyNoteEdits(getEndNote(practice, endIndex), edits),
        },
      };
      const updated = validatePractice({ ...practice, ...changes });
      await this.practices.update(id, changes);
      return updated;
    });
  }

  async removePractice(id: number): Promise<number> {
    await this.practices.delete(id);
    return id;
  }
}

export const db = new ArcherScoreDB();
