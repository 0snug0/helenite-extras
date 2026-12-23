/** What can take the focus by itself, as a selector: a popover focuses the first, a drawer keeps Tab among them. */
export const FOCUSABLE =
  'input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), a[href], [contenteditable]:not([contenteditable=false]), [tabindex]:not([tabindex="-1"])';
