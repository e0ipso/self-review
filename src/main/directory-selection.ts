import { realpath, stat } from 'fs/promises';
import type { IpcMainInvokeEvent } from 'electron';
import type { ReviewTransition } from './review-transition';

/** Filesystem identity of a picked path; the subclass decides which kind it accepts. */
export interface PickedPathInfo {
  dev: number;
  ino: number;
}

/** A supplied inspector is authoritative, including its failures and receiver. */
export interface PathInspection<Info extends PickedPathInfo> {
  realpath(path: string): Promise<string>;
  stat(path: string): Promise<Info>;
}

export type DirectoryInspection = PathInspection<PickedPathInfo & { isDirectory(): boolean }>;
export const nativeDirectoryInspection: DirectoryInspection = { realpath, stat };

/** Reviewer-facing refusals for one kind of picked path. */
export interface PickedPathMessages {
  busy: string;
  wrongKind: string;
  notChosen: string;
  changed: string;
}

interface Selection {
  path: string;
  canonicalPath: string;
  device: number;
  inode: number;
  assertCurrent: () => void;
}

/** Only native picker results authorize a source, and only while their welcome and frame survive. */
export abstract class PickedPathSelection<Info extends PickedPathInfo> {
  private selection: Selection | null = null;
  private choosing = false;
  protected constructor(
    private readonly transition: ReviewTransition,
    private readonly capturePeer: (event: IpcMainInvokeEvent) => () => void,
    private readonly pick: (event: IpcMainInvokeEvent) => Promise<string | null>,
    private readonly inspection: PathInspection<Info>,
    private readonly messages: PickedPathMessages
  ) {}

  protected abstract accepts(info: Info): boolean;

  async choose(event: IpcMainInvokeEvent): Promise<string | null> {
    const peer = this.capturePeer(event);
    const welcome = this.transition.capture();
    if (this.choosing) throw new Error(this.messages.busy);
    this.choosing = true;
    try {
      this.selection = null;
      const path = await this.pick(event);
      peer();
      welcome();
      if (path === null) return null;
      const canonicalPath = await this.inspection.realpath(path);
      const info = await this.inspection.stat(canonicalPath);
      peer();
      welcome();
      if (!this.accepts(info)) throw new Error(this.messages.wrongKind);
      this.selection = {
        path,
        canonicalPath,
        device: info.dev,
        inode: info.ino,
        assertCurrent: () => {
          peer();
          welcome();
        },
      };
      return path;
    } finally {
      this.choosing = false;
    }
  }

  async authorize(event: IpcMainInvokeEvent, path: string): Promise<string> {
    this.capturePeer(event)();
    const selected = this.selection;
    if (!selected || selected.path !== path) throw new Error(this.messages.notChosen);
    selected.assertCurrent();
    const canonicalPath = await this.inspection.realpath(selected.canonicalPath);
    const info = await this.inspection.stat(canonicalPath);
    selected.assertCurrent();
    if (
      selected !== this.selection ||
      canonicalPath !== selected.canonicalPath ||
      !this.accepts(info) ||
      info.dev !== selected.device ||
      info.ino !== selected.inode
    )
      throw new Error(this.messages.changed);
    return canonicalPath;
  }
}

type DirectoryInfo = Awaited<ReturnType<DirectoryInspection['stat']>>;

export class DirectorySelection extends PickedPathSelection<DirectoryInfo> {
  constructor(
    transition: ReviewTransition,
    capturePeer: (event: IpcMainInvokeEvent) => () => void,
    pick: (event: IpcMainInvokeEvent) => Promise<string | null>,
    inspection: DirectoryInspection = nativeDirectoryInspection
  ) {
    super(transition, capturePeer, pick, inspection, {
      busy: 'A directory picker is already open.',
      wrongKind: 'Choose a directory to review.',
      notChosen: 'Choose the review directory using Browse first.',
      changed: 'The selected directory has changed. Choose it again.',
    });
  }

  protected accepts(info: DirectoryInfo): boolean {
    return info.isDirectory();
  }
}
