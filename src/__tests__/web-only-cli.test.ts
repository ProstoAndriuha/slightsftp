import { DatabaseManager } from '../database';

describe('web-only CLI --version flag', () => {
  const originalArgv = process.argv;

  afterEach(() => {
    process.argv = originalArgv;
    jest.restoreAllMocks();
    jest.resetModules();
  });

  test('prints package.json version and exits with code 0 without starting the server', () => {
    const expectedVersion: string = require('../../package.json').version;
    process.argv = ['node', 'dist/web-only.js', '--version'];

    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const exitSpy = jest.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('PROCESS_EXIT');
    }) as never);
    const dbInitSpy = jest.spyOn(DatabaseManager.prototype, 'init');

    jest.isolateModules(() => {
      expect(() => require('../web-only')).toThrow('PROCESS_EXIT');
    });

    expect(logSpy).toHaveBeenCalledWith(expectedVersion);
    expect(exitSpy).toHaveBeenCalledWith(0);
    expect(dbInitSpy).not.toHaveBeenCalled();
  });
});
