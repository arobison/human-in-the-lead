// Store devices (design 0003, sections 5, 6 and 9): `hitld store device init | ask | list |
// remove`. Owner only: each refuses an executor, as the other store commands do. Part of the store
// commands (store.mjs lists them).
//
// Who may read the store is the owner's own answer to a device decision, recorded inside the
// private store (devices.mjs). init makes this device's key and puts its request (name and public
// key) on the store repository's hitld-devices branch; that request is never trusted by itself.
// ask, run on a device the owner already approved, turns each request into a decision only the
// owner settles; remove asks the same for a removal. `hitld rights answer`, in the owner's own
// turn, applies the answer. The first device of an empty store asks for itself (the bootstrap).

import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { hostname } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { loadPolicy } from '../../policy/policy.mjs';
import { ownerCheckoutOf } from '../../env/primary.mjs';
import { openStore, privateStorePath } from '../../store/store.mjs';
import { generateIdentity, parseIdentities, recipientOf } from '../../store/age.mjs';
import {
  DEVICES_BRANCH,
  DevicesError,
  IDENTITY_ENV,
  KEYCHAIN_ACCOUNT,
  PROPOSALS_DIR,
  approvedDevices,
  checkName,
  deviceKeychain,
  deviceQuestion,
  deviceBinds,
  fingerprint,
  keychainService,
  nameFromHost,
  openDeviceAsks,
  pendingRequests,
  readApprovals,
  recordApproval,
  requestText,
  requestsOnBranch,
} from '../../store/devices.mjs';
import { resolveDevices } from '../../store/devices-port.mjs';
import { NO_ADDRESS, chooseRemote } from '../../store/address.mjs';
import { legacyWarnings } from '../../store/placement.mjs';
import {
  STORE_BRANCH,
  createDevicesBranch,
  createGitRemote,
  remoteDir,
} from '../../store/remote-git.mjs';
import { ensureRepo } from '../../store/git.mjs';
import { siblingEntry } from '../../store/data-home.mjs';
import { recordDevice } from '../../store/private-terms.mjs';
import { executorSignal } from '../executor.mjs';

/**
 * @typedef {import('../table.mjs').CommandContext} Ctx
 * @typedef {import('../table.mjs').CommandResult} Result
 * @typedef {import('../../store/devices.mjs').Device} Device
 */

/** @type {import('../args.mjs').ArgSpec} */
const STORE = {
  name: 'store',
  type: 'string',
  description:
    "The private store directory, where the owner's device answers are recorded. Default: the project's, from policy.json (project.id) under $XDG_DATA_HOME/human-in-the-lead, else %LOCALAPPDATA%\\human-in-the-lead on Windows and ~/.local/share/human-in-the-lead elsewhere",
};
/** @type {import('../args.mjs').ArgSpec} */
const PARENT = {
  name: 'parent',
  type: 'string',
  description:
    "The tracker project to file the device decision under. Default: the project's one open project, when there is exactly one",
};

/** @param {string} error @param {string} message @param {Record<string, unknown>} [more] @returns {Result} */
const fail = (error, message, more = {}) => ({ ok: false, error, message, ...more });

/**
 * The project: its checkout, policy, private store and the store's address.
 * @param {Record<string, unknown>} input @param {Ctx} ctx
 */
function project(input, ctx) {
  const repoRoot = ownerCheckoutOf(ctx.cwd);
  if (!repoRoot) {
    throw new DevicesError('not-a-repository', `${ctx.cwd} is not in a git repository`);
  }
  const loaded = loadPolicy({ cwd: repoRoot });
  if (!loaded.policy) {
    const why = loaded.errors.map((e) => `${e.path} ${e.message}`).join('; ');
    throw new DevicesError(
      'policy',
      `the device commands need the project's ID from a valid policy.json (${why})`,
    );
  }
  const projectId = loaded.policy.project.id;
  const storeRoot =
    typeof input.store === 'string'
      ? input.store
      : privateStorePath(projectId, { env: ctx.env, repoRoot });
  const address = chooseRemote({ store: storeRoot, projectId, env: ctx.env });
  return { repoRoot, projectId, storeRoot, address };
}

/**
 * The store repository's device requests, fetched now. No address, or a store repository that
 * cannot be read, refuses.
 * @param {ReturnType<typeof project>} p
 */
async function freshRequests(p) {
  if (!p.address) throw new DevicesError('no-remote', `${NO_ADDRESS}, so a device cannot ask`);
  ensureRepo(p.storeRoot);
  const branch = createDevicesBranch({ url: p.address.url, dir: remoteDir(p.storeRoot) });
  try {
    await branch.fetch();
  } catch (e) {
    throw new DevicesError(
      'devices-fetch-failed',
      `could not read the device requests (the ${DEVICES_BRANCH} branch) on the store repository: ${/** @type {Error} */ (e).message}`,
    );
  }
  return { branch, url: p.address.url, ...requestsOnBranch(p.storeRoot, p.address.url) };
}

/**
 * Whether this device may ask the owner for itself: no device is approved in the store it holds,
 * and the remote holds nothing (the first device of an empty store), or the remote's head opens
 * with this key and holds no approval either (a store from before device decisions). The head is
 * merged in first, so an approval another device pushed is seen. Then nothing is pushed until the
 * owner answers.
 * @param {ReturnType<typeof project>} p @param {Ctx} ctx @param {string | null} identity
 */
async function firstDevice(p, ctx, identity) {
  if (!p.address) return false;
  const store = openStore(p.storeRoot);
  if (approvedDevices(readApprovals(store)).length) return false;
  ensureRepo(p.storeRoot);
  const remote = createGitRemote({
    url: p.address.url,
    dir: remoteDir(p.storeRoot),
    branch: STORE_BRANCH,
  });
  /** @type {string | null} */
  let head;
  try {
    head = await remote.head();
  } catch {
    return false;
  }
  if (head === null) return true;
  if (!identity) return false;
  const pp = await import('../../store/push-pull.mjs');
  const devices = resolveDevices({
    store,
    env: { ...ctx.env, [IDENTITY_ENV]: identity },
    projectId: p.projectId,
  });
  try {
    const pulled = await pp.pullStore({
      root: p.storeRoot,
      projectId: p.projectId,
      remote,
      url: p.address.url,
      devices,
    });
    if (!pulled.ok) return false;
  } catch {
    return false;
  }
  return approvedDevices(readApprovals(store)).length === 0;
}

/**
 * Put a device decision to the owner, through `hitld rights ask`: owner only, no precedent, no
 * default. The decision item names the device only by its key's fingerprint; the request is
 * recorded in the private store the rights commands use, where `hitld rights answer` finds it.
 * @param {Ctx} ctx @param {'enroll' | 'remove'} action @param {Device} device
 * @param {string | undefined} parent
 */
async function askOwner(ctx, action, device, parent) {
  const [{ openDecisions }, { askQuestion }] = await Promise.all([
    import('./rights.mjs'),
    import('../../rights/flow.mjs'),
  ]);
  const o = await openDecisions(ctx);
  if (o.failure) {
    throw new DevicesError(
      'device-ask-refused',
      `the device decision could not be asked: ${JSON.stringify(o.failure)}`,
    );
  }
  const deps = /** @type {NonNullable<typeof o.deps>} */ (o.deps);
  const parentId = parent ?? soleProject(deps.tracker);
  // The action, the name and the fingerprint are bound into the question's check code, so an
  // answer applies only to this device decision (rights/flow.mjs).
  const asked = askQuestion(deps, deviceQuestion(action, device, parentId), {
    ownerOnly: true,
    binds: deviceBinds({ action, name: device.name, recipient: device.recipient }),
  });
  if (!asked.ok || asked.outcome !== 'asked') {
    throw new DevicesError(
      'device-ask-refused',
      `the device decision could not be asked (${asked.error ?? asked.outcome}): ${asked.message ?? 'only the owner may settle it'}${parentId ? '' : '; give the tracker project to file it under with --parent'}`,
    );
  }
  recordApproval(deps.store, {
    event: 'asked',
    decision: asked.decision,
    action,
    name: device.name,
    recipient: device.recipient,
    added: device.added,
    at: (ctx.now ?? (() => new Date()))().toISOString(),
    check: asked.check,
  });
  return {
    decision: asked.decision,
    action,
    name: device.name,
    fingerprint: fingerprint(device.recipient),
    check: asked.check,
    text: asked.text,
    answer_with: `hitld rights answer ${asked.decision} --answer A --code ${asked.check}`,
  };
}

/**
 * The tracker's one open project, or undefined when there is not exactly one.
 * @param {import('../../tracker/interface.mjs').TrackerAdapter} tracker
 */
function soleProject(tracker) {
  const open = tracker
    .query({ kind: 'project' })
    .filter((i) => !['done', 'dropped'].includes(String(i.state)));
  return open.length === 1 ? String(open[0].id) : undefined;
}

/**
 * Refuse executors, then run; a known refusal becomes a result with its code.
 * @param {string} name
 * @param {(input: Record<string, unknown>, ctx: Ctx) => Promise<Result>} fn
 * @returns {(input: Record<string, unknown>, ctx: Ctx) => Promise<Result>}
 */
const ownerOnly = (name, fn) => async (input, ctx) => {
  const why = executorSignal(ctx.env, ctx.cwd);
  if (why) {
    return fail(
      'not-permitted',
      `hitld ${name} is the owner's, run from the main session in the primary checkout (${why}); executors never enroll, list or remove store devices`,
    );
  }
  try {
    return await fn(input, ctx);
  } catch (e) {
    const code = /** @type {{ code?: unknown }} */ (e).code;
    if (
      e instanceof Error &&
      [
        'DevicesError',
        'AgeError',
        'StoreRemoteError',
        'StoreAddressError',
        'PrivateTermsError',
      ].includes(e.name) &&
      typeof code === 'string'
    ) {
      return fail(code, e.message);
    }
    throw e;
  }
};

/** @param {Ctx} ctx */
const today = (ctx) => (ctx.now ?? (() => new Date()))().toISOString().slice(0, 10);

/**
 * The first private key in a text. @param {string} text
 */
const firstKey = (text) => {
  parseIdentities(text);
  return /** @type {string} */ (
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#'))
  );
};

/** Where `init --cloud` keeps the keys it makes: beside the private stores, never inside one. */
export const KEY_FILES_ENTRY = '_device-keys';

/**
 * Where `init --cloud` writes a new private key: the file given with --key-file, or
 * <data directory>/_device-keys/<project id>.<name>.key. A file inside the project's checkout or
 * the private store is refused, since a commit or a push would carry it.
 * @param {ReturnType<typeof project>} p @param {Ctx} ctx @param {string} name
 * @param {unknown} given
 */
function keyFilePath(p, ctx, name, given) {
  const own = typeof given !== 'string';
  const file = own
    ? join(
        siblingEntry(p.storeRoot, KEY_FILES_ENTRY, { env: ctx.env }),
        `${p.projectId}.${name}.key`,
      )
    : resolve(ctx.cwd, given);
  // Compared by real path, so a link to the checkout or the store is seen for what it is. The
  // file's own name is not followed: a link there is refused when it is read (readKeyFile).
  const real = join(realExisting(dirname(file)), basename(file));
  for (const root of [p.repoRoot, p.storeRoot]) {
    if (isInside(realExisting(root), real)) {
      throw new DevicesError(
        'device-key-file-inside',
        `${file} is inside ${root === p.repoRoot ? "the project's checkout" : 'the private store'}, where a commit or a push would carry it; give a --key-file outside both`,
      );
    }
  }
  return { file, own };
}

/** Whether a path is the directory or under it. @param {string} dir @param {string} path */
function isInside(dir, path) {
  const rel = relative(dir, path);
  return !(rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel));
}

/**
 * What the key file's containment check reads: whether a path exists, and its canonical real
 * path. realpathSync.native returns the case the file system stores, so on a case-insensitive
 * file system (macOS) /x/REPO resolves to /x/repo; the JavaScript realpathSync keeps the case it
 * was given, which would let a key in the checkout pass as outside it.
 */
export const KEY_PATH_FS = { exists: existsSync, realpath: realpathSync.native };

/**
 * A path with its nearest existing ancestor resolved to its canonical real path (links followed,
 * case as stored); the parts that do not exist yet are kept as given.
 * @param {string} path @param {{ exists: (p: string) => boolean, realpath: (p: string) => string }} [fs]
 */
export function realExisting(path, fs = KEY_PATH_FS) {
  let head = resolve(path);
  /** @type {string[]} */
  const rest = [];
  while (!fs.exists(head) && dirname(head) !== head) {
    rest.unshift(basename(head));
    head = dirname(head);
  }
  return join(fs.exists(head) ? fs.realpath(head) : head, ...rest);
}

/**
 * Refuse a directory, holding a key file the owner named, that other users can write: they could
 * rename or replace the key. A sticky directory the user owns is allowed, since only a file's
 * owner may rename or remove it there. Windows has no mode bits to check. @param {string} dir
 */
function checkKeyParent(dir) {
  if (process.platform === 'win32') return;
  const st = statSync(dir);
  const shared = (st.mode & 0o022) !== 0;
  const stickyOwn = (st.mode & 0o1000) !== 0 && st.uid === process.getuid?.();
  if (shared && !stickyOwn) {
    throw new DevicesError(
      'device-key-file-unsafe',
      `${dir}, which holds the key file, can be written by other users (mode ${(st.mode & 0o7777).toString(8)}), so they could rename or replace the key; give a --key-file in a directory only you can write, or run chmod go-w on it`,
    );
  }
}

/** Group and other permission bits; Windows has none to check. @param {number} mode */
const loose = (mode) => process.platform !== 'win32' && (mode & 0o077) !== 0;

/**
 * Make the default key directory, or tighten an existing one to 0700. @param {string} dir
 */
function secureKeyDir(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const st = lstatSync(dir);
  if (!st.isDirectory()) {
    throw new DevicesError('device-key-file-unsafe', `${dir} is not a directory`);
  }
  if (loose(st.mode)) {
    try {
      chmodSync(dir, 0o700);
    } catch {
      throw new DevicesError(
        'device-key-file-unsafe',
        `${dir} can be read by other users and could not be set to mode 0700; run chmod 700 on it`,
      );
    }
  }
}

/**
 * The private key in an existing key file, or null when there is no file. Only a regular file,
 * not a link, that no other user can read is used. A message names the file, never its contents.
 * @param {string} file
 */
function readKeyFile(file) {
  /** @type {import('node:fs').Stats} */
  let st;
  try {
    st = lstatSync(file);
  } catch (e) {
    if (/** @type {NodeJS.ErrnoException} */ (e).code === 'ENOENT') return null;
    throw new DevicesError('device-key-file-unreadable', `${file} cannot be read`);
  }
  if (st.isSymbolicLink()) {
    throw new DevicesError(
      'device-key-file-unsafe',
      `${file} is a symbolic link; init reads a key only from a regular file`,
    );
  }
  if (st.isDirectory()) {
    throw new DevicesError('device-key-file-unreadable', `${file} is a directory, not a key file`);
  }
  if (!st.isFile()) {
    throw new DevicesError('device-key-file-unsafe', `${file} is not a regular file`);
  }
  if (loose(st.mode)) {
    throw new DevicesError(
      'device-key-file-unsafe',
      `${file} can be read by other users (mode ${(st.mode & 0o777).toString(8)}); run chmod 600 on it, or give another --key-file`,
    );
  }
  /** @type {string} */
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    throw new DevicesError('device-key-file-unreadable', `${file} cannot be read`);
  }
  try {
    return firstKey(text);
  } catch {
    throw new DevicesError(
      'device-key-file-invalid',
      `${file} holds no private key hitld can read; move it aside, or give another --key-file`,
    );
  }
}

/**
 * Write a new private key to a file that must not exist yet, with mode 0600. Another writer that
 * got there first is refused, never overwritten. @param {string} file
 */
export function createKeyFile(file) {
  const made = generateIdentity();
  try {
    writeFileSync(file, `${made.identity}\n`, { mode: 0o600, flag: 'wx' });
    chmodSync(file, 0o600);
  } catch (e) {
    const code = /** @type {NodeJS.ErrnoException} */ (e).code;
    if (code === 'EEXIST') {
      throw new DevicesError(
        'device-key-file-exists',
        `${file} appeared while init was making a key (another init, or another process); run init again to use the key in it`,
      );
    }
    throw new DevicesError('device-key-file-unwritable', `${file} could not be written (${code})`);
  }
  return made;
}

/**
 * The private key in the key file, made there first when there is none: written once with mode
 * 0600, never overwritten, and never put in a result or a log. Run again, init reads the same key.
 * @param {{ file: string, own: boolean }} where @param {() => void} beforeMaking
 * @returns {{ identity: string, recipient: string, created: boolean }}
 */
function keyFromFile(where, beforeMaking) {
  const parent = dirname(where.file);
  if (where.own) secureKeyDir(parent);
  else if (existsSync(parent)) checkKeyParent(parent);
  const existing = readKeyFile(where.file);
  if (existing) return { identity: existing, recipient: recipientOf(existing), created: false };
  beforeMaking();
  if (!where.own) {
    mkdirSync(parent, { recursive: true, mode: 0o700 });
    checkKeyParent(parent);
  }
  const made = createKeyFile(where.file);
  return { identity: made.identity, recipient: made.recipient, created: true };
}

/**
 * Refuse a name another key uses, approved or asking, before a new key is made, so a refusal
 * leaves no orphan key behind.
 * @param {Device[]} taken @param {string} name @param {string | null} recipient this key, if known
 */
function checkNameFree(taken, name, recipient) {
  if (taken.some((d) => d.name === name && d.recipient !== recipient)) {
    throw new DevicesError(
      'device-name-taken',
      `"${name}" is used by another key; choose another name with --name, or remove "${name}" first`,
    );
  }
}

/** @type {import('../table.mjs').Command[]} */
export const deviceCommands = [
  {
    name: 'store device init',
    summary:
      "Make this device's key pair for the private store: the private key in the OS keychain (or, with --cloud, in a file of mode 0600 whose path is printed, for the cloud environment's HITLD_STORE_IDENTITY; the key itself is never printed), and the device's request (name and public key) put on the store repository's hitld-devices branch, where it waits for the owner's approval. The first device of an empty store asks the owner itself. The device's name goes on the private term list (owner only)",
    built_by: 'consumer-live',
    mcp: false,
    args: [
      {
        name: 'name',
        type: 'string',
        description:
          "The device's name: lower-case letters, digits, '.', '_' and '-'. Default: this machine's host name; required with --cloud",
      },
      {
        name: 'cloud',
        type: 'boolean',
        description: `The device is a cloud environment, or a machine with no keychain: nothing goes in the keychain. With ${IDENTITY_ENV} already set, ask for that key and print nothing secret; otherwise write a new private key to a file of mode 0600 (--key-file, or one beside the private stores) and print only its path, for the owner to set as ${IDENTITY_ENV} in that environment's settings (one device per environment). Run again, init uses the key already in that file`,
      },
      {
        name: 'key-file',
        type: 'string',
        description: `With --cloud: the file to write the new private key to, outside the project's checkout and the private store. Default: <data directory>/${KEY_FILES_ENTRY}/<project id>.<name>.key`,
      },
      PARENT,
    ],
    run: ownerOnly('store device init', async (input, ctx) => {
      const p = project({}, ctx);
      const cloud = input.cloud === true;
      const given = typeof input.name === 'string' ? input.name : null;
      const name = given ?? (cloud ? null : nameFromHost(hostname()));
      if (!name) {
        throw new DevicesError(
          'device-name-required',
          cloud
            ? 'name the cloud environment with --name, a name of your own (not an example from the guide), such as --name example-cloud'
            : "this machine's host name makes no device name; give one with --name",
        );
      }
      checkName(name);
      // --key-file is refused where it would do nothing, before anything is written.
      const keyFileGiven = input['key-file'];
      if (keyFileGiven !== undefined) {
        if (typeof keyFileGiven !== 'string' || !keyFileGiven.trim()) {
          throw new DevicesError('device-key-file-empty', '--key-file needs a path');
        }
        if (!cloud) {
          throw new DevicesError(
            'device-key-file-unused',
            '--key-file applies only with --cloud: on a machine with a keychain the key goes there',
          );
        }
        if (ctx.env[IDENTITY_ENV]?.trim()) {
          throw new DevicesError(
            'device-key-file-unused',
            `${IDENTITY_ENV} is set in this shell, so init uses that key and writes no file; unset it to make a key in --key-file`,
          );
        }
      }
      // The device's name is private from here on (design 10.3, rule 7), whatever happens next.
      const terms = recordDevice(openStore(p.storeRoot), name, ctx.now).map((t) => ({
        id: t.id,
        kind: t.kind,
        added: t.added,
      }));
      const list = await freshRequests(p);
      const records = readApprovals(openStore(p.storeRoot));
      const approved = approvedDevices(records);
      const taken = [...approved, ...list.requests];

      /** @type {string | null} the file this run's key is in (--cloud with no key set) */
      let keyFile = null;
      /** @type {string | null} this device's private key, to open the remote's head with */
      let own = null;
      /** @type {string} */
      let recipient;
      let created = false;
      /** @type {string[]} */
      const warnings = [];
      if (cloud) {
        const existing = ctx.env[IDENTITY_ENV];
        if (existing?.trim()) {
          // This environment has its key already: ask for it, show nothing secret.
          own = firstKey(existing);
          recipient = recipientOf(own);
        } else {
          const where = keyFilePath(p, ctx, name, input['key-file']);
          keyFile = where.file;
          const k = keyFromFile(where, () => checkNameFree(taken, name, null));
          own = k.identity;
          recipient = k.recipient;
          created = k.created;
        }
      } else {
        const kc = deviceKeychain(p.projectId, { env: ctx.env });
        const stored = kc.read(KEYCHAIN_ACCOUNT);
        if (stored?.trim()) {
          own = firstKey(stored);
          recipient = recipientOf(own);
        } else {
          const how = `For a cloud environment, run hitld store device init --cloud --name <n> and set ${IDENTITY_ENV} in its settings`;
          if (!kc.tool) {
            throw new DevicesError(
              'device-no-keychain',
              `this machine has no keychain hitld can store the device key in (macOS security, or secret-tool on Linux). ${how}`,
            );
          }
          checkNameFree(taken, name, null);
          const made = generateIdentity();
          const w = kc.write(
            KEYCHAIN_ACCOUNT,
            made.identity,
            `hitld store device key (${p.projectId})`,
          );
          if (!w.ok) {
            throw new DevicesError(
              'device-no-keychain',
              `the device key could not be stored in the keychain with ${kc.tool} (${w.reason}). On Linux, secret-tool needs a running Secret Service (GNOME Keyring or KeePassXC, for example). ${how}`,
            );
          }
          recipient = made.recipient;
          own = made.identity;
          created = true;
        }
        if (ctx.env[IDENTITY_ENV]?.trim()) {
          warnings.push(
            `${IDENTITY_ENV} is set in this shell and is used before the keychain; unset it to use this key`,
          );
        }
      }
      warnings.push(...legacyWarnings(p.repoRoot));
      const fp = fingerprint(recipient);
      const key = cloud
        ? { where: 'environment', variable: IDENTITY_ENV, ...(keyFile ? { file: keyFile } : {}) }
        : { where: 'keychain', service: keychainService(p.projectId), account: KEYCHAIN_ACCOUNT };
      // Only the key file's path is shown: the key itself is never in a result or a log.
      const secret = keyFile
        ? {
            identity_file: keyFile,
            message: `The device's private key is in ${keyFile} (mode 0600); hitld does not print it. Set the file's contents as ${IDENTITY_ENV} in the cloud environment's settings (the owner's personal environment, one device per environment), then delete the file. On a machine with no keychain, keep the file and set ${IDENTITY_ENV} from it in the shell that runs hitld.`,
          }
        : {};

      const mine = approved.find((d) => d.recipient === recipient);
      if (mine) {
        return {
          ok: true,
          device: mine.name,
          recipient,
          fingerprint: fp,
          remote: list.url,
          status: 'approved',
          changed: false,
          private_terms: terms,
          key_created: created,
          key,
          ...secret,
          ...(warnings.length ? { warnings } : {}),
          next: 'nothing to do: the owner has approved this key',
        };
      }
      checkNameFree(taken, name, recipient);
      /** @type {Device} */
      const device = { name, recipient, added: today(ctx) };
      const asking = list.requests.find((d) => d.recipient === recipient);
      const entry = asking ?? device;
      const request = asking
        ? { pushed: false }
        : await list.branch.propose({
            name,
            text: requestText(device),
            message: `Request for the store device ${name}`,
          });
      const open = openDeviceAsks(records).find(
        (r) => r.recipient === recipient && r.action === 'enroll',
      );
      // The first device of an empty store asks the owner itself; nothing is pushed before the
      // answer. Any other device waits for an approved device to ask (hitld store device ask).
      const decision =
        !open && (await firstDevice(p, ctx, own))
          ? await askOwner(ctx, 'enroll', entry, /** @type {string | undefined} */ (input.parent))
          : null;
      const waiting = open
        ? {
            decision: open.decision,
            answer_with: `hitld rights answer ${open.decision} --answer A`,
          }
        : null;
      const next = decision
        ? `the owner answers decision ${decision.decision} in their own turn (${decision.answer_with}), checking the fingerprint ${fp}; then a checkpoint or hitld store push makes the first push`
        : waiting
          ? `the owner answers decision ${waiting.decision} (${waiting.answer_with}), checking the fingerprint ${fp}`
          : `on a device the owner already approved, hitld store device ask puts this request to the owner; once the owner has answered there and that device has pushed, hitld store pull here opens the store. The fingerprint to check is ${fp}`;
      return {
        ok: true,
        device: entry.name,
        recipient,
        fingerprint: fp,
        remote: list.url,
        status: 'requested',
        changed: !asking,
        request: {
          branch: DEVICES_BRANCH,
          file: `${PROPOSALS_DIR}/${entry.name}.json`,
          pushed: request.pushed,
        },
        decision: decision ?? waiting,
        private_terms: terms,
        key_created: created,
        key,
        ...secret,
        ...(warnings.length ? { warnings } : {}),
        next: keyFile ? `set ${IDENTITY_ENV} from ${keyFile} as above; then ${next}` : next,
      };
    }),
  },
  {
    name: 'store device ask',
    summary:
      "Put each device request waiting on the store repository's hitld-devices branch to the owner, as a decision only the owner's own answer settles (no default, no precedent); run on a device the owner already approved (owner only)",
    built_by: 'consumer-live',
    mcp: false,
    args: [PARENT],
    run: ownerOnly('store device ask', async (input, ctx) => {
      const p = project({}, ctx);
      const list = await freshRequests(p);
      const store = openStore(p.storeRoot);
      const here = resolveDevices({ store, env: ctx.env, projectId: p.projectId });
      if (!here.enrolled && !(await firstDevice(p, ctx, here.identity))) {
        throw new DevicesError(
          'device-not-enrolled',
          `only a device the owner already approved puts device requests to the owner, because the answer is recorded in the store it pushes: ${here.problem}`,
        );
      }
      const records = readApprovals(store);
      const asked = new Set(openDeviceAsks(records).map((r) => r.recipient));
      const waiting = pendingRequests(list.requests, records).filter(
        (d) => !asked.has(d.recipient),
      );
      const out = [];
      for (const d of waiting) {
        out.push(
          await askOwner(ctx, 'enroll', d, /** @type {string | undefined} */ (input.parent)),
        );
      }
      return {
        ok: true,
        asked: out,
        waiting_for_owner: openDeviceAsks(readApprovals(store)).map((r) => ({
          decision: r.decision,
          action: r.action,
          name: r.name,
          fingerprint: fingerprint(r.recipient),
        })),
        ...(list.problems.length ? { request_problems: list.problems } : {}),
        next: out.length
          ? 'send each question to the owner as usual (hitld rights show <decision>); only their own answer, recorded with hitld rights answer, approves a device'
          : 'no device request is waiting',
      };
    }),
  },
  {
    name: 'store device list',
    summary:
      "The devices the owner approved (from the private store), the requests waiting on the store repository's hitld-devices branch, and the device decisions waiting for the owner's answer, each marked; which one this device is; removals whose rotation is still to come (owner only)",
    built_by: 'consumer-live',
    args: [STORE],
    run: ownerOnly('store device list', async (input, ctx) => {
      const p = project(input, ctx);
      const pp = await import('../../store/push-pull.mjs');
      const fetched = await pp.fetchRequests(p.storeRoot, p.address?.url ?? null);
      const own = resolveDevices({
        store: openStore(p.storeRoot),
        env: ctx.env,
        projectId: p.projectId,
      });
      // The remote's head decides whether this device is enrolled: its own copy of the approvals
      // may be from before the owner removed it.
      const access = p.address
        ? await pp.headAccess({
            remote: pp.openRemote(p.storeRoot, p.address).remote,
            devices: own,
          })
        : { opens: null, problem: null };
      const here = pp.seenFromRemote(own, access);
      const warnings = [
        ...(p.address ? [] : [`${NO_ADDRESS}, so no device request can be read`]),
        ...legacyWarnings(p.repoRoot),
      ];
      return {
        ok: true,
        remote: p.address?.url ?? null,
        ...pp.deviceSummary(p.storeRoot, here, fetched.requests, fetched.error),
        this_device: {
          name: here.device,
          enrolled: here.enrolled,
          opens_remote: access.opens,
          key_source: here.key_source,
          ...(here.recipient ? { fingerprint: fingerprint(here.recipient) } : {}),
          ...(here.problem ? { problem: here.problem } : {}),
        },
        rotation: {
          pending: here.rotation.pending.map((r) => ({
            name: r.name,
            recipient: r.recipient,
            removed_at: r.at,
          })),
        },
        ...(warnings.length ? { warnings } : {}),
      };
    }),
  },
  {
    name: 'store device remove',
    summary:
      "Ask the owner to remove a device: a decision only the owner's own answer settles. Once they approve it, the next push is not encrypted to the device and prunes the older files its key opens (owner only)",
    built_by: 'consumer-live',
    mcp: false,
    args: [
      {
        name: 'name',
        type: 'string',
        positional: true,
        required: true,
        description: "The device's name, as hitld store device list shows it",
      },
      PARENT,
    ],
    run: ownerOnly('store device remove', async (input, ctx) => {
      const p = project({}, ctx);
      const name = checkName(String(input.name));
      const store = openStore(p.storeRoot);
      const records = readApprovals(store);
      const device = approvedDevices(records).find((d) => d.name === name);
      if (!device) {
        throw new DevicesError(
          'device-unknown',
          `no approved device is named "${name}"; hitld store device list shows them`,
        );
      }
      const open = openDeviceAsks(records).find(
        (r) => r.recipient === device.recipient && r.action === 'remove',
      );
      const decision = open
        ? {
            decision: open.decision,
            action: open.action,
            name,
            fingerprint: fingerprint(device.recipient),
            ...(open.check ? { check: open.check } : {}),
            answer_with: `hitld rights answer ${open.decision} --answer A${open.check ? ` --code ${open.check}` : ''}`,
          }
        : await askOwner(ctx, 'remove', device, /** @type {string | undefined} */ (input.parent));
      const left = approvedDevices(records).length - 1;
      return {
        ok: true,
        device: name,
        fingerprint: fingerprint(device.recipient),
        decision,
        rotation: 'once approved',
        message: `Once the owner approves the removal, every push is encrypted only to the remaining devices, and the first push prunes the remote's older files, which ${name}'s key still opens. What ${name} already pulled, it keeps.`,
        ...(left
          ? {}
          : { warnings: ['no device would be left: nothing could push until one is approved'] }),
        next: `the owner answers decision ${decision.decision} in their own turn (${decision.answer_with}); then push from a device that stays (a checkpoint does it)`,
      };
    }),
  },
];
