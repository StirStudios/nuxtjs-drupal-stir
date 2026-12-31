# Editorial layer

This layer owns editor-only presentation for Drupal local tasks, account-menu
navigation, entity and paragraph edit actions, and inline formatted-text
editing. It also owns the authenticated formatted-text read/write proxy routes;
consumers that omit this layer do not ship those mutation endpoints. Drupal
remains authoritative for authentication, access checks, and the links or
tasks exposed to Nuxt.

Editors get the local tasks (View, Edit, Delete, Revisions and the rest), the
account menu and **Drupal** in a dock that floats at the bottom of the
screen. It takes no space in the page, so the site's header stays where
visitors see it; the pencil button, or Cmd/Ctrl + `.`, folds it away. A
`stir-admin-dock-open` cookie remembers the choice, so each page arrives
with the dock already open or folded.

A block's edit actions float in a small tab above its top-right corner while
the mouse is over it or focus is inside it. Only the innermost block shows
one. Text that can be edited in place shows a faint dashed line on hover;
blocks get no outline, as the tab's place and labels say which block it edits.
The tab is drawn above the page and kept on the block by the browser (CSS
anchor positioning: `Edit/Controls.vue` names the block's first and last
elements as anchors, `admin-ui/navigation.css` places the tab), so it never covers the block's text, a section that clips
overflow cannot hide it, and it follows the block as it scrolls, resizes
or moves with no measuring in script. `useEditHover` only decides which block
is active. A browser without anchor positioning shows no tabs. The block's own markup and classes are left
as visitors get them. The block is the element the tab sits in; where the
component around the tab has no element of its own (it renders a fragment),
the block is the elements that component renders, so no wrapper is needed.

Accounts whose Drupal snapshot carries the `adminMenu` capability (core's
`access administration pages`, Stir Tools contract 1.34.0) get **Drupal**
as a panel of Drupal's administration sections instead of a dashboard link.
The panel loads the sections from the layer's `GET /api/admin-menu` route, which
forwards the editor's session to Stir Tools' `/api/auth/admin-menu`; each link opens the Drupal page with a return destination. Like the tabs, the panel uses the admin UI
scope, so a site's theme and `app.config` do not restyle it.
With Stir Tools contract 1.46.0 the panel starts with **Create**: the add forms
the editor may open, content types first, then blocks, media and taxonomy as
groups. Drupal decides which sections and pages appear. Other editors, and sites on an
older Stir Tools, keep the dashboard link.

When those sections include Stir Help's **Get help**, the page also shows a
**?** button in the bottom corner, as Drupal's administration pages do. It opens
the form in a new tab with the current page chosen, and stays usable while a
dialog covers the admin bar. The form drops an address's query and hash, so a
dialog without a path of its own is reported as the page under it.

`EditableRichText` accepts an `editTarget` containing `entityType`, `entityId`,
`fieldName`, and an optional `editorMode`. The matching Drupal formatter emits
this metadata beside single-value text fields, so node strings, node bodies,
and paragraph text use the same editor without bundle-specific endpoints or
downstream coercion. Plain fields use a multiline text control while formatted
fields retain the HTML editor. The legacy paragraph `id` prop remains a
compatibility fallback.

Paragraph edit controls also expose a compact Nuxt UI presentation editor when
Drupal includes a `presentationEdit` capability for that exact paragraph. Its
private proxy reads and writes the safe boolean and options fields Drupal places
in a paragraph form's **Layout** and **Animations** groups; Drupal remains
authoritative for field keys, labels, descriptions, options, access checks,
validation, and revision creation. Parent Layout quick settings remain a
separate popover, so a nested paragraph's own settings are never silently
replaced by its container's settings. Each popover retains the corresponding
full Drupal edit link for every setting outside that deliberately small
contract.

Eligible Layout Paragraphs containers also show Drupal's enabled layout
plugins as visual radio cards. When a target removes populated regions, the
editor displays Drupal's suggested destinations and requires an explicit valid
mapping before Save. Layout and presentation changes share one save request;
the owning revision token prevents stale overwrites. Region names, icons,
choices, mapping requirements, permissions, and validation remain Drupal-owned.
Eligible Layout Paragraphs also expose a visual arranger. Dragging, keyboard
move controls, and staged removals update only local state; one explicit save
submits the complete ordered region arrangement with Drupal's owner-revision
token. Removed items remain visible with an Undo action until save. Drupal
remains the source of truth and rejects stale, incomplete, duplicate, or
unauthorized arrangements before atomically saving the owning aggregate.

The editor keeps Drupal's stored text format unchanged, preserves supported
Drupal-specific blocks such as `<drupal-media>` and `<stir-cta>`, and exposes a
Nuxt UI drag handle for safe top-level block reordering. Drupal remains the
source of truth for field access, required validation, revision creation, and
the saved HTML value.

The full compatibility preset includes this capability so established projects
retain their editorial tools. The minimal preset omits it; shell-free theme
fallbacks preserve public rendering for shared components without loading edit
controls, local-task tabs, inline-edit behavior, or admin CSS.
