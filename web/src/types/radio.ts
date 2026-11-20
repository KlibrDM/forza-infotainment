/**
 * - `stream`: direct audio stream (mp3/aac/HLS-compatible URL) played by an <audio> element.
 * - `embed`:  third-party player page (iframe). Must allow autoplay to start automatically.
 */
export type RadioStationKind = "stream" | "embed";

export type RadioStation = {
  id: string;
  name: string;
  genre: string;
  kind: RadioStationKind;
  url: string;
  /** Two colors used for the generated station artwork. */
  colors: [string, string];
};

export type RadioStatus = "idle" | "loading" | "playing" | "error";
