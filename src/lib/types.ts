/** What the two Wrapped twin slides say about the OTHER person (your twin). */
export type TwinData = {
  city: string;
  country: string;
  age: number | null;
  starSign: string;
  listens: string;
  joinedMonth: number | null; // 1-12
  joinedYear: number | null;
  genre: string;
  artists: string[];
};

/** What the person says about THEMSELVES on the About You step. */
export type SelfData = {
  name: string;
  starSign: string;
  city: string;
  country: string;
  age: number | null;
  joinedMonth: number | null;
  joinedYear: number | null;
  email: string;
  instagram: string;
  consent: boolean;
};

export type SlideKind = "audio_twin" | "connected" | "other";

export type ReadResult = {
  kind: SlideKind;
  /** Short note for wrong slides, e.g. "Looks like a Top Songs slide". */
  note: string;
  twin: Partial<TwinData>;
};

export const emptyTwin = (): TwinData => ({
  city: "", country: "", age: null, starSign: "", listens: "",
  joinedMonth: null, joinedYear: null, genre: "", artists: [],
});
