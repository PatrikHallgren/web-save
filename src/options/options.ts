import './options.css';
import {
  BLOCKED_DIRECTORY_MESSAGE,
  directoryPickerAvailable,
  pickSaveDirectory,
  PICKER_UNAVAILABLE_MESSAGE,
  PickerError,
  ensureWritePermission,
  queryWritePermission,
} from '../lib/directory';
import { loadDirectoryHandle, saveDirectoryHandle } from '../lib/idb';
import { sanitizeDefaultFilename } from '../lib/filename';
import { loadSettings, saveSettings } from '../lib/settings';
import type { LinkStyle, Settings, TaggingMode } from '../lib/types';

const folderHint = mustGet<HTMLElement>('folder-hint');
const folderName = mustGet<HTMLElement>('folder-name');
const chooseFolder = mustGet<HTMLButtonElement>('choose-folder');
const allowAccess = mustGet<HTMLButtonElement>('allow-access');
const filenameInput = mustGet<HTMLInputElement>('filename');
const filenamePreview = mustGet<HTMLElement>('filename-preview');
const knownTags = mustGet<HTMLElement>('known-tags');
const status = mustGet<HTMLElement>('status');

let settings: Settings | null = null;
let directory: FileSystemDirectoryHandle | null = null;
let permission: PermissionState = 'prompt';

folderHint.textContent = directoryPickerAvailable()
  ? `${BLOCKED_DIRECTORY_MESSAGE} Web Save remembers the folder in this browser.`
  : PICKER_UNAVAILABLE_MESSAGE;
chooseFolder.disabled = !directoryPickerAvailable();

chooseFolder.addEventListener('click', () => {
  void onChooseFolder();
});
allowAccess.addEventListener('click', () => {
  void onAllowAccess();
});
filenameInput.addEventListener('change', () => {
  void persistFilename();
});
for (const input of document.querySelectorAll<HTMLInputElement>('input[name="tagging-mode"]')) {
  input.addEventListener('change', () => {
    if (!input.checked || !settings) return;
    void persist({ taggingMode: input.value as TaggingMode });
  });
}
for (const input of document.querySelectorAll<HTMLInputElement>('input[name="link-style"]')) {
  input.addEventListener('change', () => {
    if (!input.checked || !settings) return;
    void persist({ linkStyle: input.value as LinkStyle });
  });
}

void init();

async function init(): Promise<void> {
  settings = await loadSettings();
  filenameInput.value = settings.filename;
  filenamePreview.textContent = `Saves use ${settings.filename}.`;
  checkRadio('tagging-mode', settings.taggingMode);
  checkRadio('link-style', settings.linkStyle);
  directory = await loadDirectoryHandle();
  if (directory) permission = await queryWritePermission(directory);
  render();
}

async function onChooseFolder(): Promise<void> {
  try {
    const handle = await pickSaveDirectory();
    await saveDirectoryHandle(handle);
    directory = handle;
    permission = await queryWritePermission(handle);
    setStatus(`Folder set to ${handle.name}.`, 'ok');
  } catch (error) {
    if (error instanceof PickerError && error.kind === 'cancelled') return;
    setStatus(error instanceof Error ? error.message : 'Could not choose a folder.', 'error');
  }
  render();
}

async function onAllowAccess(): Promise<void> {
  if (!directory) return;
  permission = await ensureWritePermission(directory, 'allow');
  setStatus(permission === 'granted' ? 'Folder access granted.' : 'Access was not granted.', permission === 'granted' ? 'ok' : 'error');
  render();
}

async function persistFilename(): Promise<void> {
  if (!settings) return;
  const filename = sanitizeDefaultFilename(filenameInput.value);
  filenameInput.value = filename;
  await persist({ filename });
}

async function persist(partial: Partial<Settings>): Promise<void> {
  if (!settings) return;
  settings = await saveSettings({ ...settings, ...partial });
  filenamePreview.textContent = `Saves use ${settings.filename}.`;
  setStatus('Settings saved.', 'ok');
  render();
}

function render(): void {
  if (!settings) return;
  if (!directory) {
    folderName.textContent = 'No folder selected.';
    allowAccess.hidden = true;
  } else {
    const access = permission === 'granted' ? 'access granted' : 'access needs approval';
    folderName.textContent = `${directory.name} — ${access}.`;
    allowAccess.hidden = permission === 'granted';
  }
  knownTags.replaceChildren();
  if (!settings.knownTags.length) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No tags yet.';
    knownTags.append(empty);
    return;
  }
  for (const tag of settings.knownTags) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'ghost';
    chip.textContent = `#${tag} ×`;
    chip.setAttribute('aria-label', `Remove ${tag}`);
    chip.addEventListener('click', () => {
      if (!settings) return;
      void persist({ knownTags: settings.knownTags.filter((item) => item !== tag) });
    });
    knownTags.append(chip);
  }
}

function checkRadio(name: string, value: string): void {
  const input = document.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`);
  if (input) input.checked = true;
}

function setStatus(message: string, tone: 'ok' | 'error'): void {
  status.textContent = message;
  status.dataset.tone = tone;
}

function mustGet<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
}
