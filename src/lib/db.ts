import Dexie, { Table } from "dexie";
import type { TargetConfig } from "../types/target";
import type { ArrowEntry, SessionModeFields } from "../types/target-session";
import { completeEnd, isValidTargetSession, scoreProjection, validEndNotes } from "./target-session";
import { calculateScore } from "./score";
import {
  getSessionPassThreshold, isValidPassThreshold, samePassThreshold,
  type PassThreshold, type ThresholdCorrection,
} from "./scoring-settings";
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

export type PracticeHistory = Practice & { thresholdCorrections: ThresholdCorrection[] };

export class ThresholdCorrectionConflict extends Error {}

function compareRevisions(first: ThresholdCorrection, second: ThresholdCorrection) {
  return first.revision - second.revision;
}

export class ArcherScoreDB extends Dexie {
  practices!: Table<Practice, number>;
  completedSessions!: Table<CompletedSession, string>;
  thresholdCorrections!: Table<ThresholdCorrection, [number, number]>;

  constructor(name = "ArcherScoreDB") {
    super(name);
    this.version(1).stores({
      practices: "++id, createdAt, distance, title",
    });
    this.version(2).stores({ completedSessions: "sessionId" });
    this.version(3).stores({ thresholdCorrections: "[practiceId+revision], practiceId" });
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

  async getPractices(): Promise<PracticeHistory[]> {
    return this.transaction("r", this.practices, this.thresholdCorrections, async () => {
      const [practices, corrections] = await Promise.all([
        this.practices.orderBy("createdAt").reverse().toArray(),
        this.thresholdCorrections.orderBy(":id").toArray(),
      ]);
      const correctionsByPractice = new Map<number, ThresholdCorrection[]>();

      for (const correction of corrections) {
        const group = correctionsByPractice.get(correction.practiceId) ?? [];
        group.push(correction);
        correctionsByPractice.set(correction.practiceId, group);
      }

      return practices.map((practice) => ({
        ...validatePractice(practice),
        thresholdCorrections: correctionsByPractice.get(practice.id!) ?? [],
      }));
    });
  }

  async getPractice(id: number): Promise<PracticeHistory | undefined> {
    return this.transaction("r", this.practices, this.thresholdCorrections, async () => {
      const practice = await this.practices.get(id);
      if (!practice) return undefined;

      const thresholdCorrections = await this.thresholdCorrections.where({ practiceId: id }).toArray();
      return { ...validatePractice(practice), thresholdCorrections: thresholdCorrections.sort(compareRevisions) };
    });
  }

  async updatePracticeNote(id: number, edits: NoteSections, endIndex?: number): Promise<Practice> {
    return this.transaction("rw", this.practices, async () => {
      const storedPractice = await this.practices.get(id);
      if (!storedPractice) throw new Error("Practice no longer exists");
      const practice = validatePractice(storedPractice);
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

  async addThresholdCorrection(id: number, threshold: PassThreshold, reason: string, expectedRevision: number) {
    return this.transaction("rw", this.practices, this.thresholdCorrections, async () => {
      const practice = await this.getPractice(id);
      if (!practice || practice.mode === "practice") throw new Error("Scoring session no longer exists");

      const latest = practice.thresholdCorrections.at(-1);
      const revision = latest?.revision ?? 0;
      if (revision !== expectedRevision) throw new ThresholdCorrectionConflict("Pass threshold already changed");

      const { maxScore } = calculateScore(practice);
      const previous = latest?.next ?? getSessionPassThreshold(practice);
      const trimmedReason = reason.trim();
      if (!trimmedReason || !isValidPassThreshold(threshold, maxScore) || samePassThreshold(previous, threshold)) {
        throw new Error("Invalid pass threshold correction");
      }

      await this.thresholdCorrections.add({
        practiceId: id,
        revision: revision + 1,
        previous,
        next: threshold,
        reason: trimmedReason,
        createdAt: new Date(),
      });
    });
  }

  async removePractice(id: number): Promise<number> {
    return this.transaction("rw", this.practices, this.thresholdCorrections, async () => {
      await this.practices.delete(id);
      await this.thresholdCorrections.where({ practiceId: id }).delete();
      return id;
    });
  }
}

export const db = new ArcherScoreDB();
