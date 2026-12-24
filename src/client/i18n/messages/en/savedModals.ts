// Saved Keywords: header, bulk-tags modal, tag management rows and their confirmations.
// One id per literal string avoids five copies of one sentence drifting
// apart; a shared action belongs in `common` instead.
export const savedModals = {
  // Page header (saved.tsx) and its Actions menu (SavedKeywordsActions.tsx).
  "saved.header.subtitle":
    "The keywords you chose to work on. Group them with tags and export them when you need them.",
  "saved.header.actionsMenu.trigger": "Actions",
  "saved.header.actionsMenu.updating": "Updating...",
  "saved.header.actionsMenu.updateStats": "Update keyword stats",
  "saved.header.actionsMenu.updateStatsHint": "Volume, difficulty & CPC",

  // Import dialog (ImportKeywordsDialog.tsx) — paste a list or CSV, save it
  // for one country, optionally tag it and fetch its stats.
  "saved.importModal.trigger": "Import keywords",
  "saved.importModal.title": "Import keywords",
  "saved.importModal.subtitle":
    "Paste one keyword per line, or a CSV with keywords in the first column.",
  "saved.importModal.keywordsLabel": "Keywords",
  "saved.importModal.keywordsPlaceholder":
    "best running shoes\nrunning shoes for flat feet",
  "saved.importModal.count":
    "{count, plural, one {# keyword} other {# keywords}} to import",
  "saved.importModal.tooMany":
    "{count, number} keywords. Import up to {max, number} at a time.",
  "saved.importModal.countryLabel": "Country",
  "saved.importModal.tagLabel": "Tag",
  "saved.importModal.tagPlaceholder": "e.g. Client list",
  "saved.importModal.fetchStats":
    "Fetch volume, difficulty, and CPC now. Each keyword is a paid DataForSEO lookup.",
  "saved.importModal.submit": "Import",
  "saved.importModal.importing": "Importing...",
  "saved.importModal.success":
    "{count, plural, one {Imported # keyword} other {Imported # keywords}}",
  "saved.importModal.errorDefault": "Import failed.",

  // Bulk tags dialog (SavedKeywordsBulkTagsDialog.tsx) — apply or remove tags
  // across the selected rows.
  "saved.bulkTagsModal.title": "Update tags",
  "saved.bulkTagsModal.subtitle":
    "Apply or remove tags across {count, plural, one {# selected keyword} other {# selected keywords}}.",
  "saved.bulkTagsModal.addTagsTab": "Add tags",
  "saved.bulkTagsModal.removeTagsTab": "Remove tags",
  "saved.bulkTagsModal.removeFromSelectionTitle": "Remove from selection",
  "saved.bulkTagsModal.searchPlaceholder": "Search or create…",
  "saved.bulkTagsModal.createQuery": "Create “{query}”",
  "saved.bulkTagsModal.emptyNoTags":
    "No tags yet. Type a name above to create one.",
  "saved.bulkTagsModal.emptyNoMatches": "No tags match that search.",
  "saved.bulkTagsModal.removeEmpty":
    "The selected keywords don't have any tags to remove.",
  "saved.bulkTagsModal.removeHint":
    "Pick the tags to take off the selected keywords.",
  "saved.bulkTagsModal.willBeRemovedTitle": "Will be removed",
  "saved.bulkTagsModal.clickToRemoveTitle": "Click to remove",
  "saved.bulkTagsModal.removeSummary":
    "{count, plural, one {# tag} other {# tags}} will be detached from the selected keywords.",
  "saved.bulkTagsModal.apply": "Apply",

  // Tag CRUD (useTagManage.ts) — rename/recolor/delete a tag definition,
  // triggered from ManageTagRow below. Distinct from the bulk dialog above,
  // which attaches/detaches existing tags rather than editing the tag itself.
  "saved.tagManage.updateSuccessToast": "Tag updated",
  "saved.tagManage.updateErrorFallback": "Could not update tag",
  "saved.tagManage.deleteSuccessToast": "Tag deleted",
  "saved.tagManage.deleteErrorFallback":
    "Could not delete tag. Detach it from all keywords and try again.",

  // Tag CRUD row UI (ManageTagRow.tsx). Color swatches carry no visible text —
  // only a screen-reader name — so every TAG_COLOR_KEYS entry
  // (src/shared/tag-colors.ts) needs its own id.
  "saved.tagManage.row.renameLabel": "Rename",
  "saved.tagManage.row.colorLabel": "Color",
  "saved.tagManage.row.color.slate": "Slate",
  "saved.tagManage.row.color.rose": "Rose",
  "saved.tagManage.row.color.amber": "Amber",
  "saved.tagManage.row.color.lime": "Lime",
  "saved.tagManage.row.color.emerald": "Emerald",
  "saved.tagManage.row.color.sky": "Sky",
  "saved.tagManage.row.color.violet": "Violet",
  "saved.tagManage.row.color.fuchsia": "Fuchsia",
  "saved.tagManage.row.delete": "Delete",
  "saved.tagManage.row.save": "Save",

  // Delete confirmation (DeleteSavedKeywordsDialog.tsx).
  "saved.deleteModal.title": "Delete keywords?",
  "saved.deleteModal.body":
    "This will permanently delete {count, plural, one {# saved keyword} other {# saved keywords}}.",
  "saved.deleteModal.confirm":
    "Delete {count, plural, one {# keyword} other {# keywords}}",
} as const;
