import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

class Worker extends EventTarget {
  constructor(public state: string) { super(); }
  change(state: string) { this.state = state; this.dispatchEvent(new Event('statechange')); }
}
class Registration extends EventTarget {
  active: Worker | null = null;
  installing: Worker | null = null;
  waiting: Worker | null = null;
}
class Container extends EventTarget {
  controller: Worker | null = null;
  constructor(public result: Promise<Registration>) { super(); }
  register = () => this.result;
  control(worker: Worker | null) { this.controller = worker; this.dispatchEvent(new Event('controllerchange')); }
}
const tick = () => new Promise(resolve => setImmediate(resolve));
function prepare(container?: Container, protocol = 'http:', accountId?: string) {
  const source = readFileSync('src/shared/offline.ts', 'utf8').replaceAll('import.meta.env.PROD', 'true').replaceAll('import.meta.env.BASE_URL', JSON.stringify('/'));
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports: any = {};
  const require = (id: string) => {
    if (id !== './storage/account') throw new Error('Unexpected offline dependency ' + id);
    return { accountId };
  };
  runInNewContext(js, { exports, require, navigator: container ? { serviceWorker: container } : {}, location: { protocol } });
  const status: string[] = [];
  const dispose = exports.prepareOffline((s: string) => status.push(s));
  return { status, dispose, last: () => status.at(-1) };
}

test('hosted sessions skip service worker registration', async () => {
  const container = new Container(Promise.resolve(new Registration()));
  let registered = false;
  container.register = () => { registered = true; return container.result; };
  const state = prepare(container, 'https:', 'hosted-trainer');
  await tick();
  expect(registered).toBe(false);
  expect(state.status).toEqual([]);
  state.dispose();
});

test('offline readiness requires control by the activated registered worker', async () => {
  const registration = new Registration(), worker = new Worker('activated');
  registration.active = worker;
  const container = new Container(Promise.resolve(registration)), state = prepare(container);
  await tick();
  expect(state.last()).toBe('Reload to enable offline access');
  container.control(new Worker('activated'));
  expect(state.last()).not.toBe('SQL available offline');
  container.control(worker);
  expect(state.last()).toBe('SQL available offline');
  state.dispose();
  const count = state.status.length;
  container.control(null); worker.change('redundant'); registration.dispatchEvent(new Event('updatefound'));
  expect(state.status).toHaveLength(count);
});

test('controller and worker activation events may arrive in either order', async () => {
  const registration = new Registration(), worker = new Worker('activating');
  registration.active = worker;
  const container = new Container(Promise.resolve(registration));
  container.controller = worker;
  const state = prepare(container); await tick();
  expect(state.last()).toBe('Preparing offline access…');
  worker.change('activated'); expect(state.last()).toBe('SQL available offline');
  state.dispose();
});

test('failed installs, retry and waiting updates retain the usable old version', async () => {
  const registration = new Registration(), worker = new Worker('installing');
  registration.installing = worker;
  const container = new Container(Promise.resolve(registration)), state = prepare(container); await tick();
  registration.installing = null; worker.change('redundant');
  expect(state.last()).toBe('Offline download failed — reload to retry');
  const retry = new Worker('installing'); registration.installing = retry; registration.dispatchEvent(new Event('updatefound'));
  expect(state.last()).toBe('Preparing offline access…');
  registration.installing = null; registration.active = retry; container.control(retry); retry.change('activated');
  expect(state.last()).toBe('SQL available offline');
  const update = new Worker('installing'); registration.installing = update; registration.dispatchEvent(new Event('updatefound'));
  registration.installing = null; update.change('redundant');
  expect(state.last()).toBe('SQL available offline');
  const waiting = new Worker('installed'); registration.waiting = waiting; registration.dispatchEvent(new Event('updatefound'));
  expect(state.last()).toBe('Update ready — reopen all PokéSQL tabs');
  registration.active = waiting; registration.waiting = null; waiting.change('activating');
  expect(state.last()).not.toBe('SQL available offline');
  container.control(waiting); waiting.change('activated');
  expect(state.last()).toBe('SQL available offline');
  state.dispose();
});

test('registration rejection and disposal before registration completes are safe', async () => {
  const failed = prepare(new Container(Promise.reject(new Error('blocked')))); await tick();
  expect(failed.last()).toBe('Offline download failed — reload to retry'); failed.dispose();
  let finish!: (r: Registration) => void;
  const pending = new Container(new Promise(resolve => { finish = resolve; }));
  const state = prepare(pending); state.dispose();
  const registration = new Registration(); registration.active = new Worker('activated'); finish(registration); await tick();
  pending.control(registration.active);
  expect(state.status).toEqual(['Preparing offline access…']);
});

test('local desktop and unsupported browser statuses retain their contracts', () => {
  const desktop = prepare(undefined, 'pokesql:'); expect(desktop.last()).toBe('Available offline'); desktop.dispose();
  const unsupported = prepare(); expect(unsupported.last()).toBe('Offline caching unavailable'); unsupported.dispose();
});
