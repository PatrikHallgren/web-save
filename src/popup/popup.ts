import './popup.css';
import { appendSave } from '../lib/markdown-file';
import {
  BLOCKED_DIRECTORY_MESSAGE,
  directoryPickerAvailable,
  ensureWritePermission,
  folderPromptVisibility,
  pickSaveDirectory,
  PickerError,
  queryWritePermission,
} from '../lib/directory';
import { loadDirectoryHandle, saveDirectoryHandle } from '../lib/idb';
import { resolveTargetFilename } from '../lib/routing';
import { readSavedTags } from '../lib/saved-tags';
import { saveMarkdown } from '../lib/save-file';
import { loadSettings, rememberTags } from '../lib/settings';
import { normalizeTag } from '../lib/tags';
import type { ExtractedPage, Settings } from '../lib/types';

type SaveMode = 'selection' | 'page';

const setupPanel = mustGet<HTMLElement>('setup-panel');
const setupCopy = mustGet<HTMLElement>('setup-copy');
const permissionPanel = mustGet<HTMLElement>('permission-panel');
const permissionCopy = mustGet<HTMLElement>('permission-copy');
const permissionFolder = mustGet<HTMLElement>('permission-folder');
const availableField = mustGet<HTMLElement>('available-field');
const availableTags = mustGet<HTMLElement>('available-tags');
const banner = mustGet<HTMLElement>('banner');
const titleInput = mustGet<HTMLInputElement>('title');
const source = mustGet<HTMLElement>('source');
const selectionField = mustGet<HTMLElement>('selection-field');
const modeSelection = mustGet<HTMLButtonElement>('mode-selection');
const modePage = mustGet<HTMLButtonElement>('mode-page');
const chips = mustGet<HTMLElement>('chips');
const tagInput = mustGet<HTMLInputElement>('tag-input');
const suggestions = mustGet<HTMLElement>('suggestions');
const noteInput = mustGet<HTMLTextAreaElement>('note');
const destination = mustGet<HTMLElement>('destination');
const saveButton = mustGet<HTMLButtonElement>('save-button');
const status = mustGet<HTMLElement>('status');
const form = mustGet<HTMLFormElement>('save-form');

let settings: Settings | null = null;
let directory: FileSystemDirectoryHandle | null = null;
let permission: PermissionState = 'prompt';
let extracted: ExtractedPage | null = null;
let saveMode: SaveMode = 'page';
let tags: string[] = [];
let saving = false;

mustGet<HTMLButtonElement>('open-settings').addEventListener('click', () => {
  void chrome.runtime.openOptionsPage();
});
mustGet<HTMLButtonElement>('choose-folder').addEventListener('click', () => {
  void chooseFolder();
});
mustGet<HTMLButtonElement>('choose-folder-again').addEventListener('click', () => {
  void chooseFolder();
});
mustGet<HTMLButtonElement>('allow-access').addEventListener('click', () => {
  void allowAccess();
});
modeSelection.addEventListener('click', () => setMode('selection'));
modePage.addEventListener('click', () => setMode('page'));
tagInput.addEventListener('keydown', onTagKeydown);
tagInput.addEventListener('input', renderSuggestions);
tagInput.addEventListener('blur', () => {
  window.setTimeout(() => {
    suggestions.hidden = true;
  }, 150);
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  void savePage();
});

void init();

async function init(): Promise<void> {
  const pickerAvailable = directoryPickerAvailable();
  setupCopy.textContent = pickerAvailable
    ? BLOCKED_DIRECTORY_MESSAGE
    : 'Folder selection is unavailable in this browser. Open the extension in Chrome or Edge.';
  mustGet<HTMLButtonElement>('choose-folder').disabled = !pickerAvailable;
  mustGet<HTMLButtonElement>('choose-folder-again').disabled = !pickerAvailable;
  try {
    settings = await loadSettings();
    directory = await loadDirectoryHandle();
    if (directory) permission = await queryWritePermission(directory);
    await loadAvailableTags();
  } catch (error) {
    setBanner(error instanceof Error ? error.message : 'Could not load Web Save.');
  }
  render();
  try {
    extracted = await loadExtraction();
    titleInput.value = extracted.title;
    renderSource(extracted.url);
    if (extracted.hasSelection && extracted.selectionMarkdown.trim()) {
      saveMode = 'selection';
      selectionField.hidden = false;
      setMode('selection');
    }
  } catch (error) {
    setBanner(readableError(error));
  }
  render();
}

async function loadExtraction(): Promise<ExtractedPage> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error('No active tab to read.');
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ['extractor.js'],
  });
  const [injected] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const runner = (globalThis as { __webSaveExtract?: () => ExtractedPage }).__webSaveExtract;
      return runner ? runner() : null;
    },
  });
  if (!injected?.result) {
    throw new Error("Web Save can't read this page. Open a normal website and try again.");
  }
  return injected.result;
}

async function chooseFolder(): Promise<void> {
  clearStatus();
  try {
    const handle = await pickSaveDirectory();
    await saveDirectoryHandle(handle);
    directory = handle;
    permission = await queryWritePermission(handle);
    setStatus(`Using ${handle.name}.`, 'ok');
  } catch (error) {
    if (error instanceof PickerError && error.kind === 'cancelled') return;
    setStatus(error instanceof Error ? error.message : 'Could not choose a folder.', 'error');
  }
  render();
}

async function allowAccess(): Promise<void> {
  if (!directory) return;
  permission = await ensureWritePermission(directory, 'allow');
  if (permission === 'granted') await loadAvailableTags();
  else setStatus('Access was not granted. Choose the folder again if the browser prompt did not appear.', 'error');
  render();
}

async function loadAvailableTags(): Promise<void> {
  if (!settings || !directory || permission !== 'granted') return;
  try {
    const fromFiles = await readSavedTags(directory);
    if (fromFiles.length) settings = await rememberTags(fromFiles);
  } catch {
    // The folder is not readable yet.
  }
}

async function savePage(): Promise<void> {
  if (!settings || !directory || !extracted || saving) return;
  if (permission !== 'granted') {
    setStatus('Waiting for folder access…');
    permission = await ensureWritePermission(directory, 'save');
    if (permission !== 'granted') {
      setStatus('Folder access was not granted. Use Allow access if the browser did not show a prompt.', 'error');
      render();
      return;
    }
  }
  const body =
    saveMode === 'selection' && extracted.selectionMarkdown.trim()
      ? extracted.selectionMarkdown
      : extracted.pageMarkdown;
  const route = resolveTargetFilename({
    taggingMode: settings.taggingMode,
    defaultFilename: settings.filename,
    tags,
  });
  saving = true;
  render();
  setStatus(`Saving to ${route.filename}…`);
  try {
    await saveMarkdown(directory, route.filename, (existing) =>
      appendSave(existing, {
        title: titleInput.value,
        url: extracted?.url ?? '',
        savedAt: new Date(),
        tags,
        note: noteInput.value,
        body,
        linkStyle: settings?.linkStyle ?? 'github',
      }),
    );
    settings = await rememberTags(tags);
    await loadAvailableTags();
    setStatus(`Saved to ${route.filename}.`, 'ok');
  } catch (error) {
    setStatus(error instanceof Error ? error.message : 'Could not save the page.', 'error');
  } finally {
    saving = false;
    render();
  }
}

function setMode(mode: SaveMode): void {
  saveMode = mode;
  modeSelection.setAttribute('aria-pressed', mode === 'selection' ? 'true' : 'false');
  modePage.setAttribute('aria-pressed', mode === 'page' ? 'true' : 'false');
}

function onTagKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault();
    addTag(tagInput.value);
    return;
  }
  if (event.key === 'Backspace' && tagInput.value === '' && tags.length) {
    tags = tags.slice(0, -1);
    render();
  }
  if (event.key === 'Escape') suggestions.hidden = true;
}

function addTag(raw: string): void {
  const tag = normalizeTag(raw);
  tagInput.value = '';
  suggestions.hidden = true;
  if (!tag) return;
  if (!tags.some((item) => item.toLocaleLowerCase() === tag.toLocaleLowerCase())) tags = [...tags, tag];
  render();
}

function render(): void {
  const folderName = directory?.name || 'the selected folder';
  const canSave = Boolean(extracted && directory && !saving && (permission === 'granted' || permission === 'prompt'));
  const prompts = folderPromptVisibility(Boolean(directory), permission);
  setupPanel.hidden = !prompts.setup;
  permissionPanel.hidden = !prompts.allow;
  permissionFolder.textContent = folderName;
  permissionCopy.textContent =
    permission === 'denied'
      ? `Web Save needs permission again to write to ${folderName}.`
      : `Save will ask for access to ${folderName} in this click if the browser has not kept it.`;
  saveButton.disabled = !canSave;
  saveButton.textContent = saving ? 'Saving…' : 'Save page';
  renderChips();
  renderAvailableTags();
  renderSuggestions();
  renderDestination();
}

function renderAvailableTags(): void {
  const known = settings?.knownTags ?? [];
  availableField.hidden = known.length === 0;
  availableTags.replaceChildren();
  for (const tag of known) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `#${tag}`;
    const selected = tags.some((item) => item.toLocaleLowerCase() === tag.toLocaleLowerCase());
    button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    button.addEventListener('click', () => toggleTag(tag));
    availableTags.append(button);
  }
}

function toggleTag(tag: string): void {
  const selected = tags.some((item) => item.toLocaleLowerCase() === tag.toLocaleLowerCase());
  tags = selected ? tags.filter((item) => item.toLocaleLowerCase() !== tag.toLocaleLowerCase()) : [...tags, tag];
  render();
}

function renderChips(): void {
  chips.replaceChildren();
  for (const tag of tags) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.append(document.createTextNode(`#${tag}`));
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remove ${tag}`);
    remove.addEventListener('click', () => {
      tags = tags.filter((item) => item !== tag);
      render();
    });
    chip.append(remove);
    chips.append(chip);
  }
}

function renderSuggestions(): void {
  const query = tagInput.value.trim().replace(/^#+/, '').toLocaleLowerCase();
  const known = settings?.knownTags ?? [];
  const matches = known
    .filter((tag) => !tags.some((item) => item.toLocaleLowerCase() === tag.toLocaleLowerCase()))
    .filter((tag) => !query || tag.toLocaleLowerCase().includes(query))
    .slice(0, 6);
  suggestions.replaceChildren();
  if (!matches.length || document.activeElement !== tagInput) {
    suggestions.hidden = true;
    return;
  }
  for (const tag of matches) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `#${tag}`;
    button.addEventListener('mousedown', (event) => {
      event.preventDefault();
      addTag(tag);
    });
    item.append(button);
    suggestions.append(item);
  }
  suggestions.hidden = false;
}

function renderDestination(): void {
  if (!settings) {
    destination.textContent = '';
    return;
  }
  const route = resolveTargetFilename({
    taggingMode: settings.taggingMode,
    defaultFilename: settings.filename,
    tags,
  });
  destination.textContent =
    settings.taggingMode === 'per-tag' && route.routeTag
      ? `File: ${route.filename} (first tag ${route.routeTag})`
      : `File: ${route.filename}`;
}

function renderSource(url: string): void {
  source.replaceChildren();
  const label = document.createElement('span');
  label.textContent = 'Source';
  source.append(label);
  if (/^https?:\/\//i.test(url)) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noreferrer noopener';
    link.textContent = url;
    source.append(link);
    return;
  }
  const text = document.createElement('strong');
  text.textContent = url;
  source.append(text);
}

function setBanner(message: string): void {
  banner.hidden = false;
  banner.dataset.tone = 'error';
  banner.textContent = message;
}

function setStatus(message: string, tone?: 'ok' | 'error'): void {
  status.textContent = message;
  if (tone) status.dataset.tone = tone;
  else delete status.dataset.tone;
}

function clearStatus(): void {
  status.textContent = '';
  delete status.dataset.tone;
}

function readableError(error: unknown): string {
  const message = error instanceof Error ? error.message : 'Could not read this page.';
  if (/cannot access|cannot be scripted|extensions gallery|chrome:\/\/|The extensions gallery cannot be scripted/i.test(message)) {
    return "Web Save can't read this page. Open a normal website and try again.";
  }
  return message;
}

function mustGet<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
}
