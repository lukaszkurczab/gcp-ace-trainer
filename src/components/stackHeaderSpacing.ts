import { spacing } from "../theme/tokens";

/**
 * UI-14: the gap between a stack-style navigation header (back row) and the first content block is
 * composed from a header-side bottom padding and the Screen content's top padding. The sum must
 * stay within 12-16 pt; change the pieces here, not inline in the components.
 */
export const STACK_HEADER_PADDING_BOTTOM = 0;
export const SCREEN_NAVIGATION_PADDING_BOTTOM = 0;
export const SCREEN_UNDER_HEADER_PADDING_TOP = spacing.md;
export const STACK_HEADER_GAP_MIN = 12;
export const STACK_HEADER_GAP_MAX = 16;
export const STACK_HEADER_TOTAL_GAP = STACK_HEADER_PADDING_BOTTOM + SCREEN_UNDER_HEADER_PADDING_TOP;
export const SCREEN_NAVIGATION_TOTAL_GAP = SCREEN_NAVIGATION_PADDING_BOTTOM + SCREEN_UNDER_HEADER_PADDING_TOP;
