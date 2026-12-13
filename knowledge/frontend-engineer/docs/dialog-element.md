# The `<dialog>` element (approve and confirm sheets)

Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog (retrieved 2026-12-13 from mdn/content).

## Key facts (copied or closely paraphrased)
- "It is recommended to use the `.show()` or `.showModal()` method to render dialogs, rather than the `open` attribute. If a `<dialog>` is opened using the `open` attribute, it is non-modal."
- "Modal dialog boxes block interaction with other UI elements, making the rest of the page inert". Everything outside becomes inert automatically, so no focus-trap library is needed.
- "When using `showModal()` to open a `<dialog>`, focus is set on the first nested focusable element." Use `autofocus` on the element the user should act on first.
- "Do not add the `tabindex` property to the `<dialog>` element as it is not interactive and does not receive focus."
- "By default, a dialog invoked by the `showModal()` method can be dismissed by pressing the Esc key." Esc or `requestClose()` fires `cancel` first, then `close`.
- `closedby` attribute: if unset on a modal dialog, it "behaves as if the value was `"closerequest"`".
- `<form method="dialog">` closes the dialog, and `returnValue` becomes the submitting button's `value`.
- Style the dim layer with `::backdrop`.

## Beach Day pattern: Approve confirmation
- Open with `showModal()`. Title: "Commit 3 files to main?". Put `autofocus` on **Cancel**: a destructive-ish action shouldn't be the default focus (see Wren's HIG notes).
- Buttons sit in `<form method="dialog">` with `value="cancel"` and `value="approve"`. Read `dialog.returnValue` on `close`.
- After closing, return focus to the button that opened it. Browsers do this for `showModal()`, but test it.
