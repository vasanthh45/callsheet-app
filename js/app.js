import { completeDetails, createShareLink, emptyDraft, formatTime, readShareLink, removeEntry, sampleDraft, sortedEntries, storeEntry, timeParts, to24Hour, validRecord } from "./logic.js"

let draft = emptyDraft()
const storageKey = "callsheet.daily-draft.v1"
const savedMessage = "Draft saved locally in this browser."
let lastStored = null
let protectedDraft = false
const byId = id => document.getElementById(id)
const feedback = byId("feedback")
const dateFormat = new Intl.DateTimeFormat("en", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
})

// Both editors follow the same workflow, with different labels and time fields.
const groups = {
  scenes: { singular: "scene", time: "time", list: "scene-list", count: "scene-count",
    title: item => "Scene " + item.number, subtitle: item => item.description },
  cast: { singular: "cast member", time: "callTime", list: "cast-list", count: "cast-count",
    title: item => item.name, subtitle: item => item.character }
}

function element(tag, text, className) {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  return node
}

function renderDetails() {
  // Date inputs expose the selected calendar day as midnight UTC.
  const date = byId("date").valueAsDate
  byId("show-date").textContent = date ? dateFormat.format(date) : "Date pending"
  byId("show-location").textContent = draft.location || "Location pending"
  byId("show-call").textContent = formatTime(draft.generalCallTime) || "Time pending"
}

function choices(start, count) {
  return Array.from({ length: count }, (_, i) => String(start + i).padStart(2, "0"))
}

for (const picker of document.querySelectorAll(".time-picker")) {
  for (const [label, options] of [["Hour", choices(1, 12)], ["Minute", choices(0, 60)], ["Period", ["AM", "PM"]]]) {
    const wrapper = element("label", label)
const select = document.createElement("select")
select.id = `${picker.id}-${label.toLowerCase()}`
select.required = true
    select.add(new Option("—", ""))
    for (const option of options) select.add(new Option(option, option))
    wrapper.append(select)
    picker.append(wrapper)
  }
}

function readPicker(id) {
  return Array.from(byId(id).querySelectorAll("select"), select => select.value)
}

function fillPicker(id, parts) {
  byId(id).querySelectorAll("select").forEach((select, index) => { select.value = parts[index] })
}

byId("generalCallTime").addEventListener("change", () => {
  draft.generalCallTime = to24Hour(...readPicker("generalCallTime"))
  renderDetails()
  saveDraft()
})

for (const field of ["date", "location"]) {
  const input = byId(field)
  input.addEventListener("input", () => {
    input.setCustomValidity("")
    draft[field] = input.value.trim()
    renderDetails()
    saveDraft()
  })
  input.addEventListener("change", () => {
    input.value = input.value.trim()
    input.reportValidity()
  })
}

for (const button of byId("sections").querySelectorAll("button")) {
  button.addEventListener("click", () => {
    for (const tab of byId("sections").querySelectorAll("button")) {
      const active = tab === button
      tab.setAttribute("aria-pressed", String(active))
      byId(tab.dataset.panel).hidden = !active
    }
    feedback.textContent = ""
  })
}

function resetForm(group) {
  const form = byId(group).querySelector("form")
  form.reset()
  delete form.dataset.editId
  for (const input of form.querySelectorAll("input")) input.setCustomValidity("")
  form.querySelector(".primary").textContent = "Add " + groups[group].singular
  form.querySelector(".cancel").hidden = true
}

function editEntry(group, entry) {
  const form = byId(group).querySelector("form")
  for (const input of form.querySelectorAll("input")) {
    input.value = entry[input.name]
    input.setCustomValidity("")
  }
  form.dataset.editId = entry.id
  fillPicker(groups[group].time, timeParts(entry[groups[group].time]))
  form.querySelector(".primary").textContent = "Save changes"
  form.querySelector(".cancel").hidden = false
  form.querySelector("input").focus()
  feedback.textContent = "Editing " + groups[group].title(entry) + "."
}

function deleteEntry(group, entry) {
  const panel = byId(group)
  draft[group] = removeEntry(draft[group], entry.id)
  saveDraft()
  if (panel.querySelector("form").dataset.editId === entry.id) resetForm(group)
  renderGroup(group)
  panel.querySelector("input").focus()
  feedback.textContent = "Deleted " + groups[group].title(entry) + "."
}

function renderGroup(group) {
  const settings = groups[group]
  const entries = sortedEntries(draft[group], settings.time)
  const list = byId(settings.list)
  const controls = byId(group)?.querySelector(".entries")
  list.replaceChildren()
  controls?.replaceChildren()
  byId(settings.count).textContent = entries.length
  if (!entries.length) {
    const message = group === "scenes" ? "No scenes scheduled yet." : "No cast calls added yet."
    list.append(element("p", message, "empty"))
  }
  for (const entry of entries) {
    const title = settings.title(entry)
    const time = formatTime(entry[settings.time])
    const row = element("div", "", "row")
    const clock = element("time", time)
    clock.dateTime = entry[settings.time]
    const details = document.createElement("div")
    details.append(element("strong", title), element("small", settings.subtitle(entry)))
    row.append(clock, details)
    list.append(row)

    if (!controls) continue
    const item = element("li", time + " · " + title + " · " + settings.subtitle(entry))
    const buttons = element("div", "", "entry-buttons")
    const edit = element("button", "Edit")
    const remove = element("button", "Delete")
    edit.setAttribute("aria-label", "Edit " + title)
    remove.setAttribute("aria-label", "Delete " + title)
    edit.addEventListener("click", () => editEntry(group, entry))
    remove.addEventListener("click", () => deleteEntry(group, entry))
    buttons.append(edit, remove)
    item.append(buttons)
    controls.append(item)
  }
}

for (const group of Object.keys(groups)) {
  const form = byId(group).querySelector("form")
  form.addEventListener("input", event => event.target.setCustomValidity(""))
  form.querySelector(".cancel").addEventListener("click", () => {
    resetForm(group)
    form.querySelector("input").focus()
    feedback.textContent = "Edit canceled."
  })
  form.addEventListener("submit", event => {
    event.preventDefault()
    const fields = {}
    for (const input of form.querySelectorAll("input")) {
      const value = input.value.trim()
      if (!value) {
        input.setCustomValidity("Enter a value before continuing.")
        input.reportValidity()
        return
      }
      fields[input.name] = value
    }
    const editId = form.dataset.editId
    const timeField = groups[group].time
    fields[timeField] = to24Hour(...readPicker(timeField))
    storeEntry(draft[group], { ...fields, id: editId || crypto.randomUUID() })
    saveDraft()
    resetForm(group)
    renderGroup(group)
    form.querySelector("input").focus()
    feedback.textContent = groups[group].title(fields) + (editId ? " updated." : " added.")
  })
}

function showDraft(parts = timeParts(draft.generalCallTime)) {
  byId("date").value = draft.date
  byId("location").value = draft.location
  fillPicker("generalCallTime", parts)
  for (const group of Object.keys(groups)) {
    resetForm(group)
    renderGroup(group)
  }
  renderDetails()
}

function restoreDraft() {
  const status = byId("save-status")
  try {
    lastStored = localStorage.getItem(storageKey)
  } catch {
    status.textContent = "Unable to access local storage. Changes may be lost."
  }
  if (lastStored !== null) {
    try {
      const record = JSON.parse(lastStored)
      if (!validRecord(record)) throw new Error("Invalid draft")
      draft = record.draft
      showDraft(record.generalCallParts)
      status.textContent = savedMessage
      return
    } catch {
      protectedDraft = true
      status.textContent = "Saved draft could not be read. It is preserved. Use Reset Sheet or Load example to replace it."
    }
  }
  showDraft()
}

function saveDraft({ reset = false, replace = false } = {}) {
  const status = byId("save-status")
  try {
    // Preserve unreadable records and drafts changed in another tab.
    if (!replace && (protectedDraft || localStorage.getItem(storageKey) !== lastStored)) {
      protectedDraft = true
      status.textContent = "Unable to save locally. Existing stored data is protected. Reload to reopen it, or choose Reset Sheet or Load example."
      return
    }
    const raw = JSON.stringify({ version: 1, draft, generalCallParts: readPicker("generalCallTime") })
    if (reset) localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey, raw)
    lastStored = reset ? null : raw
    protectedDraft = false
    status.textContent = reset ? "Local draft cleared." : savedMessage
  } catch {
    status.textContent = reset ? "Unable to clear local storage. A previous draft may return on reload." : "Unable to save locally. Keep this page open to retain your changes."
  }
}

function hasDraftContent() {
  return draft.date || draft.location || readPicker("generalCallTime").some(Boolean)
    || draft.scenes.length || draft.cast.length
    || [...document.querySelectorAll("form input, form select")].some(control => control.value)
}

byId("sample").addEventListener("click", () => {
  let needsConfirmation = protectedDraft || hasDraftContent()
  try {
    needsConfirmation ||= localStorage.getItem(storageKey) !== lastStored
  } catch {
    needsConfirmation = true
  }
  if (needsConfirmation && !confirm("Replace the current draft and any saved sheet with fictional sample data?")) return
  draft = sampleDraft()
  showDraft()
  saveDraft({ replace: Boolean(needsConfirmation) })
  feedback.textContent = "Example loaded."
  setTimeout(() => {
    if (feedback.textContent === "Example loaded.") feedback.textContent = ""
  }, 3000)
})

byId("reset").addEventListener("click", () => {
  if (!confirm("Clear this entire sheet and its saved draft in this browser?")) return
  draft = emptyDraft()
  showDraft()
  saveDraft({ reset: true, replace: true })
  feedback.textContent = "Editor cleared."
})

const sharedMode = location.hash.startsWith("#sheet")
const sheetMessage = byId("sheet-message")
const dialog = byId("share-dialog")

function readyToDistribute() {
  if (!completeDetails(draft)) {
    sheetMessage.textContent = "Complete the shoot date, shooting location and general call time in the Shoot day tab."
    return false
  }
  if (!sharedMode && (document.querySelector("form[data-edit-id]") ||
      [...document.querySelectorAll("form input, form select")].some(control => control.value))) {
    sheetMessage.textContent = "Finish or cancel your edit, or add or clear the unfinished entry before sharing or printing."
    return false
  }
  return true
}

// Ignore pending compression results if the schedule changes mid-request.
let shareRequest = 0
async function prepareLink(showDialog) {
  const request = ++shareRequest
  if (!readyToDistribute()) return
  try {
    const link = await createShareLink(draft, location.href)
    if (request !== shareRequest) return
    sheetMessage.textContent = ""
    if (!showDialog) return
    byId("share-url").value = link
    byId("copy-status").textContent = ""
    byId("local-hint").hidden = !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
    dialog.showModal()
  } catch (error) {
    if (request === shareRequest) sheetMessage.textContent = error.message
  }
}

const editor = document.querySelector(".editor")
for (const eventName of ["input", "change", "click", "submit"]) {
  editor.addEventListener(eventName, () => {
    shareRequest++
    if (sheetMessage.textContent) prepareLink(false)
  })
}

byId("print").addEventListener("click", () => {
  shareRequest++
  if (readyToDistribute()) {
    sheetMessage.textContent = ""
    window.print()
  }
})

byId("share").addEventListener("click", () => prepareLink(true))

byId("close-share").addEventListener("click", () => dialog.close())
byId("copy").addEventListener("click", async () => {
  const field = byId("share-url")
  try {
    await navigator.clipboard.writeText(field.value)
    byId("copy-status").textContent = "Link copied."
  } catch {
    field.focus()
    field.select()
    byId("copy-status").textContent = "Clipboard unavailable. Copy the selected link manually."
  }
})

async function openViewer() {
  const link = document.querySelector(".bar a")
  link.href = location.pathname
  link.textContent = "Open editor"
  document.title = "Daily call sheet · CallSheet"
  document.body.classList.add("viewer")
  try {
    draft = await readShareLink(location.href)
    byId("date").value = draft.date
    renderDetails()
    document.querySelector(".editor").remove()
    for (const group of Object.keys(groups)) renderGroup(group)
    byId("preview").append(document.querySelector(".sheet-tools"))
    document.querySelector("main > h1").remove()
    const title = element("h1", "Daily call sheet")
    title.id = "sheet-title"
    byId("sheet-title").replaceWith(title)
  } catch (error) {
    document.querySelector(".workspace").remove()
    document.querySelector("main > h1").textContent = "Unable to open call sheet"
    byId("viewer-error").textContent = error.message + " Ask the sender for a fresh link or PDF."
    byId("viewer-error").hidden = false
  }
}

// A fragment change normally stays in the same document. Start a fresh mode
// for shared links while leaving the editor’s #preview anchor alone.
window.addEventListener("hashchange", () => {
  if (sharedMode || location.hash.startsWith("#sheet")) location.reload()
})
if (sharedMode) await openViewer()
else restoreDraft()
document.body.hidden = false
