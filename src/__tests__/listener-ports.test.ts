import * as net from 'net';
import { listenErrorHint, shouldMigrateLegacyPorts } from '../server-manager';

const sysErr = (code: string) => Object.assign(new Error(`listen ${code}`), { code });

describe('listenErrorHint', () => {
  test('explains privileged ports on Linux and macOS, with a port to use instead', () => {
    expect(listenErrorHint(sysErr('EACCES'), 22, 'linux')).toContain('pick a port such as 2222');
    expect(listenErrorHint(sysErr('EACCES'), 21, 'darwin')).toContain('pick a port such as 2121');
    expect(listenErrorHint(sysErr('EACCES'), 990, 'linux')).toContain('such as 8990');
  });

  test('says nothing about privileged ports on Windows or above 1024', () => {
    expect(listenErrorHint(sysErr('EACCES'), 22, 'win32')).toBe('');
    expect(listenErrorHint(sysErr('EACCES'), 2222, 'linux')).toBe('');
  });

  test('explains a port another program holds', () => {
    expect(listenErrorHint(sysErr('EADDRINUSE'), 2222, 'linux')).toContain('another program is already using port 2222');
  });

  test('adds nothing for other errors', () => {
    expect(listenErrorHint(new Error('boom'), 22, 'linux')).toBe('');
  });

  test('a real port clash produces the hint', async () => {
    const holder = net.createServer();
    await new Promise<void>(r => holder.listen(0, '127.0.0.1', () => r()));
    const port = (holder.address() as net.AddressInfo).port;
    const err = await new Promise<unknown>(r => {
      const s = net.createServer(); s.once('error', r); s.listen(port, '127.0.0.1');
    });
    holder.close();
    expect(listenErrorHint(err, port)).toContain(`port ${port}`);
  });
});

describe('shouldMigrateLegacyPorts', () => {
  test('always when run from source', () => {
    expect(shouldMigrateLegacyPorts(false, 'win32', undefined)).toBe(true);
  });

  test('installed on Linux as a normal user, where ports 22/21 can never start', () => {
    expect(shouldMigrateLegacyPorts(true, 'linux', 1000)).toBe(true);
  });

  test('not as root, nor on Windows or macOS, where those ports work', () => {
    expect(shouldMigrateLegacyPorts(true, 'linux', 0)).toBe(false);
    expect(shouldMigrateLegacyPorts(true, 'win32', undefined)).toBe(false);
    expect(shouldMigrateLegacyPorts(true, 'darwin', 501)).toBe(false);
  });
});
