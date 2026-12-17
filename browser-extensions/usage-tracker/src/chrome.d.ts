// The extension API is used through a few small calls; typing it all would need @types/chrome.
declare const chrome: any;
interface Window {
  showDirectoryPicker?: (o?: { mode?: 'read' | 'readwrite' }) => Promise<any>;
}
