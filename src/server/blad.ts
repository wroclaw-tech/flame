export class BladReguly extends Error {
  constructor(
    message: string,
    readonly kod?: "kompetencja" | "konflikt",
  ) {
    super(message);
  }
}
