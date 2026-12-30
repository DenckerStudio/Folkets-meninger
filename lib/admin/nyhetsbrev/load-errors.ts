export class NyhetsbrevSourceLoadError extends Error {
  readonly code = 'NYHETSBREV_SOURCE_LOAD_FAILED';

  constructor(message: string) {
    super(message);
    this.name = 'NyhetsbrevSourceLoadError';
  }
}