import assert from "node:assert/strict";
import test from "node:test";

import { arrangeSheetDialogButtons } from "./sheetDialogButtons";

// Portion F (11.12): the active-session conflict moved from W11's own sheet to this dialog; the layout stays.
test("active-session conflict keeps resume primary, end-and-start red secondary and cancel quiet last", () => {
  const arranged = arrangeSheetDialogButtons([
    { text: "Resume session", isPreferred: true },
    { text: "End and start new", style: "destructive" },
    { text: "Cancel", style: "cancel" },
  ]);
  assert.deepEqual(arranged.map(({ button, danger, variant }) => [button.text, variant, danger]), [
    ["Resume session", "primary", false],
    ["End and start new", "secondary", true],
    ["Cancel", "ghost", false],
  ]);
});
