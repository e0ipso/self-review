import { IPC } from './ipc-channels';
import type { ElectronAPI } from './types';

// Only bridge channels are eligible. PAYLOAD_GUARD_SHOW belongs to main alone.
type BridgeChannel = (typeof IPC)[Exclude<keyof typeof IPC, 'PAYLOAD_GUARD_SHOW'>];

type BindingFor<Method> =
  NonNullable<Method> extends (...args: infer Args) => infer Result
    ? Result extends Promise<unknown>
      ? readonly ['invoke', BridgeChannel]
      : Result extends () => void
        ? Args extends [callback: (...args: infer _PushArgs) => void]
          ? readonly ['subscribe', BridgeChannel]
          : never
        : Result extends void
          ? readonly ['send', BridgeChannel]
          : never
    : never;

export const IPC_BINDINGS = {
  readContent: ['invoke', IPC.CONTENT_READ],
  cancelContentRead: ['send', IPC.CONTENT_CANCEL],
  onContentRefused: ['subscribe', IPC.CONTENT_REFUSED],
  requestDiffData: ['send', IPC.DIFF_REQUEST],
  onDiffLoad: ['subscribe', IPC.DIFF_LOAD],
  requestConfig: ['send', IPC.CONFIG_REQUEST],
  onConfigLoad: ['subscribe', IPC.CONFIG_LOAD],
  requestResumeData: ['send', IPC.RESUME_REQUEST],
  onResumeLoad: ['subscribe', IPC.RESUME_LOAD],
  onGuideLoad: ['subscribe', IPC.GUIDE_LOAD],
  submitReview: ['send', IPC.REVIEW_SUBMIT],
  onCloseRequested: ['subscribe', IPC.APP_CLOSE_REQUESTED],
  saveAndQuit: ['send', IPC.APP_SAVE_AND_QUIT],
  handoffReview: ['invoke', IPC.REVIEW_HANDOFF],
  saveReview: ['invoke', IPC.REVIEW_SAVE],
  getSaveResult: ['invoke', IPC.REVIEW_SAVE_STATUS],
  acknowledgeReviewSave: ['send', IPC.REVIEW_SAVE_RECEIVED],
  onSaveFailed: ['subscribe', IPC.REVIEW_SAVE_FAILED],
  getApplicationLocale: ['invoke', IPC.APP_LOCALE],
  readAttachment: ['invoke', IPC.ATTACHMENT_READ],
  discardAndQuit: ['send', IPC.APP_DISCARD_AND_QUIT],
  pickDirectory: ['invoke', IPC.DIALOG_PICK_DIRECTORY],
  startDirectoryReview: ['invoke', IPC.REVIEW_START_DIRECTORY],
  pickGuideFile: ['invoke', IPC.DIALOG_PICK_GUIDE],
  openGuide: ['invoke', IPC.REVIEW_START_GUIDE],
  expandContext: ['invoke', IPC.DIFF_EXPAND_CONTEXT],
  changeOutputPath: ['invoke', IPC.OUTPUT_PATH_CHANGE],
  onOutputPathChanged: ['subscribe', IPC.OUTPUT_PATH_CHANGED],
  findInPage: ['send', IPC.FIND_IN_PAGE],
  stopFindInPage: ['send', IPC.FIND_STOP],
  onFindResult: ['subscribe', IPC.FIND_RESULT],
  requestVersionUpdate: ['send', IPC.VERSION_UPDATE_REQUEST],
  onVersionUpdate: ['subscribe', IPC.VERSION_UPDATE_AVAILABLE],
  openExternal: ['invoke', IPC.OPEN_EXTERNAL],
  loadFileContent: ['invoke', IPC.DIFF_LOAD_FILE],
  loadImage: ['invoke', IPC.DIFF_LOAD_IMAGE],
  openRemoteUrl: ['invoke', IPC.REMOTE_OPEN_URL],
  applySuggestion: ['invoke', IPC.SUGGESTION_APPLY],
  chooseApplyDestination: ['invoke', IPC.SUGGESTION_CHOOSE_DESTINATION],
  onShowAbout: ['subscribe', IPC.APP_SHOW_ABOUT],
  getAppInfo: ['invoke', IPC.APP_GET_INFO],
  setWindowChrome: ['send', IPC.WINDOW_CHROME_STATE],
  onMenuCommand: ['subscribe', IPC.WINDOW_MENU_COMMAND],
  showApplicationMenu: ['send', IPC.WINDOW_SHOW_APP_MENU],
  setUndoState: ['send', IPC.WINDOW_UNDO_STATE],
  onUndoCommand: ['subscribe', IPC.WINDOW_UNDO_COMMAND],
} as const satisfies { [K in keyof ElectronAPI]-?: BindingFor<ElectronAPI[K]> };

// Payloads and results come exclusively from the explicit public bridge signatures.
// The closed table also pins methods with structurally identical signatures to their wire names.
export type PreloadBindings<API> = {
  [K in keyof API]-?: K extends keyof typeof IPC_BINDINGS
    ? BindingFor<API[K]> & (typeof IPC_BINDINGS)[K]
    : never;
};
type Bindings = typeof IPC_BINDINGS;
export type CommandChannel<Mode extends 'send' | 'invoke'> = {
  [K in keyof Bindings]: Bindings[K][0] extends Mode ? Bindings[K][1] : never;
}[keyof Bindings];
type CommandMethod<C> = {
  [K in keyof Bindings]: Bindings[K][1] extends C ? K : never;
}[keyof Bindings];
type Command<C> = NonNullable<ElectronAPI[CommandMethod<C>]>;
export type CommandInput<C> = Parameters<Command<C>> extends [] ? void : Parameters<Command<C>>[0];
export type CommandResult<C> = Awaited<ReturnType<Command<C>>>;
