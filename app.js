"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const workspace = $("#workspace");
const view = $("#view");
const stage = $("#stage");
const composer = $("#composer");
const draft = $("#draft");
const dialog = $("#dialog");
const icons = $("#icons").content.querySelector("svg");
$("svg.sprite").append(...icons.cloneNode(true).children);
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
document.querySelectorAll("[data-icon]").forEach(el => el.innerHTML = icon(el.dataset.icon));
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[char]));
const attr = esc;
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const storageKey = "career-voyage-v1";
let saved;
try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* start with defaults */ }
const state = saved?.demo && saved?.personal ? saved : {
  mode:"demo",demo:exampleData(),personal:blankData(),endpoint:"",draft:""
};
const media = matchMedia("(max-width: 800px)");
let expanded = !media.matches;
let page = "home", overlay = "", category = "All", activeChat = null, threadOpen = false;
let period = "Day", attachment = null, accessCode = "", toastTimer, dialogSave, dialogTrigger;
let selectedDate = state.mode === "demo" ? parseDate(sampleDates) : new Date();
const busy = new Set();
const chatErrors = new Map();
const data = () => state[state.mode];
const isDemo = () => state.mode === "demo";
const displayChats = () => [...data().chats, ...(isDemo() ? exampleThreads.filter(sample => !data().chats.some(chat => chat.id === sample.id)) : [])];
const currentChat = () => displayChats().find(chat => chat.id === activeChat);
const optional = (value, placeholder) => value ? esc(value) : '<span class="placeholders">' + esc(placeholder) + '</span>';
draft.value = state.draft || "";

function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); }
  catch { notify("Browser storage is unavailable. Changes will last for this session."); }
}
function notify(message) {
  $("#toast").textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").textContent = "", 4400);
}
function dateAt(year, month, day = 1) { return new Date(year, month, day, 12); }
function parseDate(key) {
  const [year, month, day] = key.split("-").map(Number);
  return dateAt(year, month - 1, day);
}
function dateKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
}
function addDays(date, count) { return dateAt(date.getFullYear(), date.getMonth(), date.getDate() + count); }
const formatDate = (date, options) => date.toLocaleDateString("en-US", options);
const monthLabel = date => formatDate(date, {month:"long",year:"numeric"});
const minute = time => Number(time.slice(0,2)) * 60 + Number(time.slice(3,5));
const timeAt = minutes => String(Math.floor(minutes/60)).padStart(2,"0") + ":" + String(minutes%60).padStart(2,"0");
const todayKey = () => dateKey(new Date());
const eventsOn = key => data().events.filter(event => event.date === key).sort((a,b) => a.start.localeCompare(b.start));
const modeLabel = () => isDemo() ? "Start blank" : "View examples";
const button = (label, action, style = "quiet", extra = "") => '<button type="button" class="' + style + '" data-action="' + action + '" ' + extra + '>' + label + '</button>';

function render(keepScroll = false) {
  const before = stage.scrollTop;
  workspace.classList.toggle("expanded", expanded);
  $(".boat-button").setAttribute("aria-expanded", String(expanded));
  document.querySelectorAll("[data-page]").forEach(item => {
    if (item.dataset.page === page) item.setAttribute("aria-current","page");
    else item.removeAttribute("aria-current");
  });
  renderHistory();
  $("#sidebar-mode").textContent = modeLabel();
  composer.classList.toggle("home", page === "home" && !threadOpen);
  const hints = {
    home:"Hey, Captain! Ready to reflect and chart your next career move?",
    prompts:"Need inspiration? Start with a prompt.",
    guide:"Not sure how to begin? I’ll help you break it down.",
    direction:"Review your career goals and explore possible paths.",
    journey:"Record your thoughts and track your growth over time.",
    portrait:"Record your thoughts and track your growth over time.",
    thread:"What would you like to reflect on next?"
  };
  draft.placeholder = hints[overlay || (threadOpen ? "thread" : page)];
  for (const name of ["prompts","guide"]) {
    composer.querySelector('[data-action="' + name + '"]').setAttribute("aria-pressed", String(overlay === name));
  }
  if (overlay === "prompts") view.innerHTML = renderPrompts();
  else if (overlay === "guide") view.innerHTML = renderGuide();
  else if (threadOpen && currentChat()) view.innerHTML = renderThread(currentChat());
  else {
    const pages = {about:renderAbout,direction:renderDirection,journey:renderJourney,portrait:renderPortrait};
    view.innerHTML = pages[page]?.() || "";
  }
  if (page === "journey" && !overlay && !threadOpen && ["Day","Week"].includes(period)) {
    const timeline = $(".calendar-scroll", view);
    if (timeline) {
      const hour = $(".time-slot", timeline).getBoundingClientRect().height;
      timeline.scrollTop = hour * 8;
    }
  }
  stage.scrollTop = keepScroll ? before : threadOpen && !overlay ? stage.scrollHeight : 0;
  updateComposer();
}
function renderHistory() {
  const chats = displayChats();
  $("#history").innerHTML = chats.length ? chats.map(chat =>
    '<button type="button" data-chat="' + attr(chat.id) + '" title="' + attr(chat.title) + '"' +
    (activeChat === chat.id && threadOpen ? ' aria-current="page"' : "") + '>' + esc(chat.title) + '</button>'
  ).join("") : '<p>Your chats will appear here.</p>';
}
function updateComposer() {
  $(".send").classList.toggle("ready", !!draft.value.trim() || !!attachment);
  const preview = $("#attachment");
  preview.hidden = !attachment;
  preview.innerHTML = attachment ? esc(attachment.name) + button(icon("close"),"remove-file","quiet",'aria-label="Remove attachment"') : "";
}
function renderAbout() {
  return '<article class="about"><h1>CareerVoyage</h1><p>A career reflection space to explore possible paths, make sense of what you learn, and take your next step.</p><div class="page-tools">' +
    button(modeLabel(),"examples","action") + button("New Chat","new","action primary") + '</div></article>';
}
function renderPrompts() {
  const history = data().used.map(text => [[],text]);
  const choices = category === "My History" ? history :
    prompts.filter(([tags]) => category === "All" || tags.includes(category));
  return '<div class="prompts"><nav class="prompt-cats" aria-label="Prompt categories">' +
    categories.map(item => button(esc(item),"category","pill" + (item === category ? " active" : ""),
      'data-value="' + item + '" aria-pressed="' + (item === category) + '"')).join("") +
    '</nav><section class="prompt-scroll" aria-label="Prompt examples" tabindex="0">' +
    (choices.length ? choices.map(([,text]) => button(esc(text),"prompt","surface prompt-card",'data-value="' + attr(text) + '"')).join("") :
    '<p class="surface prompt-empty">Prompts you use will appear here.</p>') + '</section></div>';
}
function options(labels, current) {
  return labels.map(([value,label]) => '<option value="' + attr(value) + '"' + (value===current ? " selected" : "") + '>' + esc(label) + '</option>').join("");
}
function renderGuide() {
  const answers = data().guide;
  function select(key, title, empty, choices) {
    return '<label><span>' + title + '</span><select data-guide="' + key + '">' +
      options([["",empty], ...choices.map(item => [item,item])],answers[key]) + '</select></label>';
  }
  return '<section class="guide" aria-label="Reflection guide"><div class="guide-top">' +
    select("major","Major","Not decided yet",["Design / Arts","Business","Engineering","Computer Science","Social Sciences","Humanities","Science / Health","Other"]) +
    select("job","Job","Not sure",["Design","Research","Product Management","Marketing","Engineering","Education","Entrepreneurship","Other"]) +
    '</div><section><h2>What matters most?</h2><div class="surface guide-block">' +
    values.map((value,i) => '<label class="range-row">' + esc(value) + '<input type="range" min="0" max="100" data-score="' + i + '" value="' + answers.scores[i] + '"></label>').join("") +
    '</div></section>' + guideQuestions.map(([key, question, choices]) =>
      '<section><h2>' + esc(question) + '</h2><div class="surface guide-block guide-options">' +
      choices.map(choice => '<label><input type="radio" name="' + key + '" data-guide="' + key + '" value="' + attr(choice) + '"' +
        (answers[key] === choice ? " checked" : "") + '>' + esc(choice) + '</label>').join("") + '</div></section>'
    ).join("") + '<div class="guide-footer">' + button("Use my answers","guide-use","action primary") +
    button(isDemo() ? "Try blank guide" : "View example answers","examples","action") + '</div></section>';
}
function renderDirection() {
  const { status, goal, groups } = data().direction;
  const focused = status === "focused";
  const group = groups[status];
  const labels = focused ? ["Career Focus","Progress So Far","Next Steps"] : ["Emerging Interests","Progress So Far","What to Explore Next"];
  function box(label, key, className = "") {
    return '<section class="' + className + '"><div class="section-head"><h2>' + label + '</h2></div>' +
      button(optional(group[key],"Add " + label.toLowerCase() + "…"),"direction-note","note-box surface",
        'data-key="' + key + '" aria-label="Edit ' + label + '" title="Edit ' + label + '"') + '</section>';
  }
  return '<article class="direction"><section><div class="section-head"><h1>You are…</h1><div class="page-tools">' +
    button(modeLabel(),"examples") + button(icon("edit") + " Edit direction","edit-direction") + '</div></div>' +
    '<div class="status surface"><h2>' + (focused ? esc(goal || "Direction Chosen") : "Still Exploring") + '</h2><p>' +
    (focused ? "Build experience in the work you want to do and give yourself a way to track progress." :
      "You’re moving forward. Every experience brings you closer to discovering where you want to go.") +
    '</p></div></section><div class="direction-grid">' + box(labels[0],"interests") + box(labels[1],"progress") +
    '</div>' + box(labels[2],"next","next") + '</article>';
}
function renderPortrait() {
  const profile = data().portrait;
  function box(key, label, hint) {
    return '<section>' + (key === "bio" ? "" : '<div class="section-head"><h2>' + label + '</h2></div>') +
      button(optional(profile[key],hint),"portrait-note","note-box surface " + key,
        'data-key="' + key + '" aria-label="Edit ' + label + '" title="Edit ' + label + '"') + '</section>';
  }
  return '<article class="portrait"><div class="section-head"><h1>Hey Captain' + (profile.name ? " " + esc(profile.name) : "") +
    '</h1>' + button(icon("settings") + " Settings","settings") + '</div>' +
    box("bio","Education","Add your school, class year, and field of study…") +
    box("experience","Experience","Add internships, projects, clubs, or volunteer work…") +
    box("skills","Skills","Add the skills you use or want to learn…") + '</article>';
}
function renderThread(chat) {
  return '<article class="thread"><div class="thread-head"><h1>' + esc(chat.title) + '</h1>' +
    (page !== "home" ? button("Back to " + page[0].toUpperCase() + page.slice(1),"back-context","action") : "") + '</div>' +
    chat.messages.map((msg,i) => '<div class="message surface ' + msg.role + '"><span>' + esc(msg.text) + '</span>' +
      (msg.role === "assistant" ? button("Save to Journey","save-message","quiet message-action",'data-index="' + i + '"') : "") + '</div>').join("") +
    (busy.has(chat.id) ? '<div class="message surface assistant" role="status">Reflecting…</div>' : "") +
    (chatErrors.has(chat.id) ? '<div class="message surface assistant" role="alert">' + esc(chatErrors.get(chat.id)) +
      button("Try again","retry","action message-action") + '</div>' : "") + '</article>';
}

const weekdays = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const weekStart = date => addDays(date,-((date.getDay()+6)%7));
const weekOf = date => Array.from({length:7},(_,i) => addDays(weekStart(date),i));
const calendarTitle = date => formatDate(date,{month:"long",day:"numeric",year:"numeric"}) + " (" + formatDate(date,{weekday:"long"}) + ")";
function renderJourney() {
  const key = dateKey(selectedDate);
  const title = period === "Day" ? calendarTitle(selectedDate) : period === "Year" ? selectedDate.getFullYear() : monthLabel(selectedDate);
  const periods = ["Day","Week","Month","Year"];
  const tabs = periods.map(item => button(item,"period","pill" + (item===period ? " active" : ""),
    'data-value="' + item + '" aria-pressed="' + (item===period) + '"')).join("");
  const bar = '<div class="calendar-bar"><h1>' + title + '</h1><div class="page-tools">' +
    button(modeLabel(),"examples") + button("Today","today","action") +
    button(icon("left"),"previous","round",'aria-label="Previous '+period.toLowerCase()+'"') +
    button(icon("right"),"next","round",'aria-label="Next '+period.toLowerCase()+'"') +
    button(icon("plus") + " Event","new-event","action") + '</div></div>';
  let body;
  if (period === "Day") body = '<div class="day-layout">' + timeline([selectedDate]) + renderJournal(key) + '</div>';
  if (period === "Week") body = timeline(weekOf(selectedDate));
  if (period === "Month") body = renderMonth(selectedDate);
  if (period === "Year") body = renderYear(selectedDate.getFullYear());
  return '<article class="journey"><div class="calendar-tabs" role="group" aria-label="Calendar view">' + tabs + '</div>' + bar + body + '</article>';
}
function eventPositions(events) {
  const groups = [];
  let group;
  for (const event of events) {
    const start = minute(event.start);
    const end = minute(event.end);
    if (!group || start >= group.end) {
      group = {end,lanes:[],items:[]};
      groups.push(group);
    }
    let lane = group.lanes.findIndex(available => available <= start);
    if (lane < 0) lane = group.lanes.length;
    group.lanes[lane] = end;
    group.end = Math.max(group.end,end);
    group.items.push({event,lane});
  }
  return groups.flatMap(({lanes,items}) => items.map(({event,lane}) => ({
    event,width:100/lanes.length,left:lane*100/lanes.length
  })));
}
function timeline(dates) {
  const week = dates.length === 7;
  const hours = Array.from({length:24},(_,i) => i);
  const header = week ? '<div class="week-header">' + dates.map((date,i) =>
    button(weekdays[i] + " " + date.getDate(),"date",dateKey(selectedDate) === dateKey(date) ? "selected" : "",
      'data-date="' + dateKey(date) + '" aria-label="Open ' + calendarTitle(date) + '"')).join("") + '</div>' : "";
  return '<div class="calendar-scroll" tabindex="0" aria-label="' + period + ' schedule"><div class="calendar-time ' + (week ? "week" : "") + '">' + header +
    '<div class="hours" aria-hidden="true">' + hours.map(hour => '<div>' + timeAt(hour*60) + '</div>').join("") + '</div>' +
    '<div class="time-columns" style="--cols:' + dates.length + '">' + dates.map(date => {
      const key = dateKey(date);
      const slots = hours.map(hour => button("","new-event","time-slot",
        'data-date="' + key + '" data-time="' + timeAt(hour*60) + '" aria-label="Add event on ' + attr(calendarTitle(date)) + ' at ' + timeAt(hour*60) + '"')).join("");
      const events = eventsOn(key);
      const positioned = eventPositions(events).map(({event,width,left}) => {
        return button(esc(event.title) + (event.notes ? '<span>' + esc(event.notes) + '</span>' : ""),
          "event","event",'data-id="' + attr(event.id) + '" title="' + attr(event.start + " " + event.title) + '" style="--start:' +
          minute(event.start)/60 + ';--duration:' + (minute(event.end)-minute(event.start))/60 +
          ';--event-left:' + left + '%;--event-width:' + width + '%"');
      }).join("");
      return '<div class="time-column">' + slots + positioned + '</div>';
    }).join("") + '</div></div></div>';
}
function renderJournal(key) {
  const journal = data().journals[key] || {};
  return '<div class="journal">' + [["progress","Today’s Progress","What did you do or learn?"],["next","Next step","What would you do next?"],["notes","Notes","Add a note about this day…"]].map(([part,label,hint]) =>
    '<section><h2>' + label + '</h2>' + button(optional(journal[part],hint),"journal-note","surface note-box",
      'data-date="' + key + '" data-key="' + part + '" aria-label="Edit ' + label + '" title="Edit ' + label + '"') + '</section>'
  ).join("") + '</div>';
}
function renderMonth(date) {
  const first = dateAt(date.getFullYear(),date.getMonth());
  const begin = weekStart(first);
  const dayCount = dateAt(date.getFullYear(),date.getMonth()+1,0).getDate();
  const count = Math.ceil((dayCount + (first.getDay()+6)%7)/7)*7;
  return '<div class="month">' + weekdays.map(day => '<span class="weekday">' + day + '</span>').join("") +
    Array.from({length:count},(_,i) => {
      const day = addDays(begin,i);
      const key = dateKey(day);
      const events = eventsOn(key);
      const journal = data().journals[key];
      return button('<span class="day-number' + (key===todayKey() ? " today" : "") + '">' + day.getDate() + '</span>' +
        events.slice(0,2).map(event => '<span class="month-item">' + esc(event.title) + '</span>').join("") +
        (events.length > 2 ? '<span class="month-item">+' + (events.length-2) + ' more</span>' : "") +
        (journal && Object.values(journal).some(Boolean) ? '<span class="month-item">Journal</span>' : ""),
        "date","month-cell"+(day.getMonth()!==date.getMonth() ? " outside" : ""),
        'data-date="' + key + '" aria-label="' + calendarTitle(day) + (events.length ? ", " + events.length + " events" : "") + '"');
    }).join("") + '</div>';
}
function renderYear(year) {
  return '<div class="year-grid">' + Array.from({length:12},(_,month) => {
    const first = dateAt(year,month);
    const total = dateAt(year,month+1,0).getDate();
    return '<section class="year-month">' + button(formatDate(first,{month:"long"}),"month","",
      'data-date="' + dateKey(first) + '"') + '<div class="year-dates">' +
      weekdays.map(day => '<span title="' + day + '">' + day[0] + '</span>').join("") +
      '<span></span>'.repeat((first.getDay()+6)%7) +
      Array.from({length:total},(_,i) => {
        const date = dateAt(year,month,i+1);
        const key = dateKey(date);
        const journal = data().journals[key];
        const marked = eventsOn(key).length || (journal && Object.values(journal).some(Boolean));
        return button(i+1,"date","year-day" + (marked ? " has-entry" : "") + (key===todayKey() ? " today" : ""),
          'data-date="' + key + '" aria-label="' + calendarTitle(date) + (marked ? ", has entries" : "") + '"');
      }).join("") + '</div></section>';
  }).join("") + '</div>';
}
function shiftDate(offset) {
  if (period === "Day" || period === "Week") {
    selectedDate = addDays(selectedDate,offset*(period === "Week" ? 7 : 1));
    return;
  }
  const year = selectedDate.getFullYear() + (period === "Year" ? offset : 0);
  const month = selectedDate.getMonth() + (period === "Month" ? offset : 0);
  selectedDate = dateAt(year,month,Math.min(selectedDate.getDate(),dateAt(year,month+1,0).getDate()));
}

function showDialog(title, inner, save, extra = "") {
  dialogTrigger = document.activeElement;
  dialogSave = save;
  dialog.innerHTML = '<div class="dialog-head"><h2>' + esc(title) + '</h2>' +
    button(icon("close"),"close-dialog","round",'aria-label="Close"') + '</div>' +
    (save ? '<form class="dialog-form">' + inner + '<div class="dialog-actions">' + extra +
      button("Cancel","close-dialog","action") + '<button class="action primary" type="submit">Save</button></div></form>' : inner);
  dialog.setAttribute("aria-label",title);
  dialog.showModal();
  (dialog.querySelector("input, textarea, select") || dialog.querySelector("button")).focus();
}
dialog.addEventListener("submit", event => {
  event.preventDefault();
  if (!dialogSave || dialogSave(new FormData(event.target),event.target) === false) return;
  dialog.close();
  persist();
  render(true);
  notify("Saved.");
});
dialog.addEventListener("close", () => {
  if (dialogTrigger instanceof HTMLElement && dialogTrigger.isConnected) dialogTrigger.focus();
});
dialog.addEventListener("click", event => {
  if (event.target === dialog) {
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  }
});
function field(label, control) { return '<label class="field"><span>' + esc(label) + '</span>' + control + '</label>'; }
function input(name,value,type = "text",extra = "") {
  return '<input type="' + type + '" name="' + name + '" value="' + attr(value) + '" ' + extra + '>';
}
function area(name,value,hint = "") {
  return '<textarea name="' + name + '" maxlength="12000" placeholder="' + attr(hint) + '">' + esc(value) + '</textarea>';
}
function editNote(title, current, save) {
  showDialog(title,field(title,area("text",current)), form => save(form.get("text").trim()));
}
function editDirection() {
  const dir = data().direction;
  showDialog("Career Direction",
    field("Where are you now?",'<select name="status">' +
      options([["exploring","Still Exploring"],["focused","Direction Chosen"]],dir.status) + '</select>') +
    field("Target role or field",input("goal",dir.goal,"text",'maxlength="120" placeholder="e.g. Human–AI Interaction Designer"')),
    form => {dir.status = form.get("status"); dir.goal = form.get("goal").trim();});
}
function editEvent(existing, key, start) {
  const defaultEnd = minute(start || "09:00") + 60;
  const event = existing || {id:uid(),date:key || dateKey(selectedDate),start:start || "09:00",end:timeAt(Math.min(defaultEnd,1439)),title:"",notes:""};
  showDialog(existing ? "Edit event" : "New event",
    field("Title",input("title",event.title,"text",'maxlength="140" required')) +
    field("Date",input("date",event.date,"date","required")) +
    field("Starts",input("start",event.start,"time","required")) +
    field("Ends",input("end",event.end,"time","required")) +
    field("Notes",area("notes",event.notes)), (form, element) => {
      const start = form.get("start"), end = form.get("end"), title = form.get("title").trim();
      if (!title || minute(end) <= minute(start)) {
        const invalid = title ? element.elements.end : element.elements.title;
        invalid.setCustomValidity(title ? "End time must be later than the start time." : "Enter an event title.");
        invalid.reportValidity();
        invalid.addEventListener("input",() => invalid.setCustomValidity(""),{once:true});
        return false;
      }
      Object.assign(event,{title,date:form.get("date"),start,end,notes:form.get("notes").trim()});
      if (!existing) data().events.push(event);
      selectedDate = parseDate(event.date);
    }, existing ? button("Delete event","delete-event","action danger",'data-id="' + attr(event.id) + '"') : "");
}
function saveToJournal(text) {
  if (!text.trim()) return notify("Write a reflection first.");
  const date = page === "journey" ? selectedDate : new Date();
  const key = dateKey(date);
  const journal = data().journals[key] || {};
  const body = [journal.notes,text].filter(Boolean).join("\n\n").slice(0,12000);
  showDialog("Save to Journey",'<p class="muted">' + calendarTitle(date) + '</p>' + field("Notes",area("text",body)),
    form => { data().journals[key] = {...journal,notes:form.get("text").trim()}; });
}
function showSettings() {
  showDialog("Settings",
    field("Your name",input("name",data().portrait.name,"text",'maxlength="90" placeholder="How should we greet you?"')) +
    field("Workspace",'<select name="mode">' + options([["demo","Examples"],["personal","My blank workspace"]],state.mode) + '</select>') +
    field("AI endpoint (optional)",input("endpoint",state.endpoint,"url",'maxlength="500" placeholder="https://…/reflect"')) +
    field("Endpoint access code (optional)",input("code",accessCode,"password",'maxlength="250" autocomplete="off"')) +
    '<p class="muted">With an AI endpoint, the chat and details relevant to the current page are sent to that service. Without one, chat uses built-in reflection questions. The access code lasts for this browser session until you reload.</p>',
    (form, element) => {
      const endpoint = form.get("endpoint").trim();
      if (endpoint && !/^https:\/\//i.test(endpoint) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(endpoint)) {
        const invalid = element.elements.endpoint;
        invalid.setCustomValidity("Use an HTTPS endpoint or a local development URL.");
        invalid.reportValidity();
        invalid.addEventListener("input",() => invalid.setCustomValidity(""),{once:true});
        return false;
      }
      data().portrait.name = form.get("name").trim();
      state.endpoint = endpoint;
      accessCode = form.get("code");
      if (form.get("mode") !== state.mode) switchMode(form.get("mode"), true);
    });
}
function filterChats() {
  const query = $("#chat-search",dialog).value.trim().toLocaleLowerCase();
  const chats = displayChats().filter(chat => [chat.title, ...chat.messages.map(message => message.text)].some(text => text.toLocaleLowerCase().includes(query)));
  $("#search-results",dialog).innerHTML = chats.length ? chats.map(chat =>
    '<button type="button" data-chat="' + attr(chat.id) + '">' + esc(chat.title) + '</button>').join("") :
    '<p class="muted">No matching chats.</p>';
}
function showSearch() {
  showDialog("Search chats",'<input class="search-input" type="search" id="chat-search" aria-label="Search chat history" placeholder="Search your chats"><div class="search-results" id="search-results"></div>');
  filterChats();
  $("#chat-search",dialog).addEventListener("input",filterChats);
}
function switchMode(mode = isDemo() ? "personal" : "demo", silent = false) {
  state.mode = mode;
  state.draft = "";
  draft.value = "";
  attachment = null;
  selectedDate = isDemo() ? parseDate(sampleDates) : new Date();
  activeChat = null;
  threadOpen = false;
  category = "All";
  persist();
  if (!silent) {
    render();
    notify(isDemo() ? "Example workspace opened." : "Your personal workspace is ready.");
  }
}

function openChat(id) {
  if (dialog.open) dialog.close();
  activeChat = id;
  threadOpen = true;
  page = "home";
  overlay = "";
  if (media.matches) expanded = false;
  render();
}
function useDraft(text) {
  draft.value = text;
  state.draft = text;
  overlay = "";
  persist();
  render();
  draft.focus();
  const blank = text.indexOf("[____]");
  if (blank >= 0) draft.setSelectionRange(blank,blank+6);
  else draft.setSelectionRange(text.length,text.length);
}
function useGuide() {
  const answers = data().guide;
  const priorities = values.map((label,index) => [label,answers.scores[index]]).sort((a,b) => b[1]-a[1]).slice(0,3);
  const context = [
    answers.major && "My area of study is " + answers.major + ".",
    answers.job && "I’m considering " + answers.job + " work.",
    "My priorities are " + priorities.map(([label,score]) => label.toLowerCase() + " (" + score + "/100)").join(", ") + ".",
    answers.timing && "My timeline: " + answers.timing + ".",
    answers.energy && "Work that gives me energy: " + answers.energy + ".",
    answers.priority && "What would help: " + answers.priority + "."
  ].filter(Boolean);
  useDraft("Help me reflect on my career direction. " + context.join(" ") + " Ask me a question and suggest a small next step I could try.");
}
function toggleAdd(force) {
  const menu = $("#add-menu");
  const next = force ?? menu.hidden;
  menu.hidden = !next;
  $('[data-action="add-menu"]').setAttribute("aria-expanded",String(next));
  if (next) $("button",menu).focus();
}
document.addEventListener("click", event => {
  if (!event.target.closest(".add-wrapper")) toggleAdd(false);
  const element = event.target.closest("button");
  if (!element) return;
  const {action, chat, page: destination, value, date, time, id, key, index} = element.dataset;
  if (chat) return openChat(chat);
  if (destination) {
    page = destination;
    overlay = "";
    threadOpen = false;
    expanded = false;
    return render();
  }
  switch (action) {
    case "toggle-sidebar":
      expanded = !expanded;
      return render(true);
    case "new":
      page = "home";
      overlay = "";
      activeChat = null;
      threadOpen = false;
      if (media.matches) expanded = false;
      draft.value = state.draft = "";
      attachment = null;
      persist();
      render();
      return draft.focus();
    case "about":
      page = page === "about" ? "home" : "about";
      overlay = "";
      threadOpen = false;
      if (media.matches) expanded = false;
      return render();
    case "search": return showSearch();
    case "examples": return switchMode();
    case "prompts":
    case "guide":
      overlay = overlay === action ? "" : action;
      if (overlay) expanded = false;
      return render();
    case "category":
      category = value;
      render(true);
      return view.querySelector('[data-action="category"][aria-pressed="true"]').focus();
    case "prompt":
      data().used = [value, ...data().used.filter(item => item !== value)].slice(0,60);
      return useDraft(value);
    case "guide-use": return useGuide();
    case "edit-direction": return editDirection();
    case "direction-note": {
      const group = data().direction.groups[data().direction.status];
      return editNote(element.getAttribute("aria-label"),group[key],text => group[key] = text);
    }
    case "settings": return showSettings();
    case "portrait-note":
      return editNote(element.getAttribute("aria-label"),data().portrait[key],text => data().portrait[key] = text);
    case "period":
      period = value;
      return render();
    case "today":
      selectedDate = new Date();
      return render();
    case "previous":
    case "next":
      shiftDate(action === "next" ? 1 : -1);
      return render();
    case "date":
    case "month":
      selectedDate = parseDate(date);
      period = action === "date" ? "Day" : "Month";
      return render();
    case "new-event": return editEvent(null,date,time);
    case "event": {
      const event = data().events.find(item => item.id===id);
      if (event) return editEvent(event);
      return;
    }
    case "delete-event":
      dialog.close();
      return showDialog("Delete event?",'<p class="muted">Remove this event from your calendar?</p>',() => {
        data().events = data().events.filter(item => item.id!==id);
      });
    case "journal-note": {
      const entry = data().journals[date] || {};
      return editNote(element.getAttribute("aria-label"),entry[key],text => {data().journals[date] = {...entry,[key]:text};});
    }
    case "close-dialog": return dialog.close();
    case "back-context":
      threadOpen = false;
      return render();
    case "save-message": return saveToJournal(currentChat()?.messages[Number(index)]?.text || "");
    case "retry": {
      const chat = currentChat();
      if (chat) requestReflection(chat,chat.context || contextForPage());
      return;
    }
    case "add-menu": return toggleAdd();
    case "attach": return $("#file").click();
    case "remove-file":
      attachment = null;
      return updateComposer();
    case "journal-draft": return saveToJournal(draft.value);
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !$("#add-menu").hidden) {
    toggleAdd(false);
    $('[data-action="add-menu"]').focus();
  }
});
view.addEventListener("input",event => {
  const {score, guide} = event.target.dataset;
  if (score !== undefined) data().guide.scores[Number(score)] = Number(event.target.value);
  else if (guide) data().guide[guide] = event.target.value;
  else return;
  persist();
});
media.addEventListener("change",event => {
  expanded = !event.matches && page === "home" && !overlay;
  render(true);
});
draft.addEventListener("input", () => {
  state.draft = draft.value;
  persist();
  updateComposer();
});
draft.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    composer.requestSubmit();
  }
});
$("#file").addEventListener("change", async event => {
  const [file] = event.target.files;
  event.target.value = "";
  if (!file) return;
  if (!/\.(txt|md|csv)$/i.test(file.name) || file.size > 50000) return notify("Choose a .txt, .md, or .csv file under 50 KB.");
  try { attachment = {name:file.name, text:(await file.text()).slice(0,10000)}; }
  catch { return notify("This file could not be read."); }
  updateComposer();
  draft.focus();
});
function contextForPage() {
  const current = data();
  if (page === "direction") return {page,direction:current.direction};
  if (page === "portrait") return {page,profile:current.portrait};
  if (page === "journey") {
    const date = dateKey(selectedDate);
    return {page,date,journal:current.journals[date],events:eventsOn(date)};
  }
  return {page};
}
function localReflection(messages, context) {
  const text = messages.at(-1).text;
  const match = text.toLowerCase();
  const followUp = messages.length > 1;
  if (/[\u3400-\u9fff]/.test(text)) {
    if (followUp) return "从你刚补充的经历里，选一个最具体的例子。是什么让你愿意继续投入？这周能做哪件小事，来检验这个判断？";
    if (/作品集|项目/.test(text)) return "先选一个和目标岗位相关的项目。写下你做了哪个关键决定、依据是什么、结果有什么变化。哪个项目最能讲清楚这三点？";
    if (/选择|方向|迷茫|比较|转行/.test(text)) return "把你考虑的方向各写一行，再用兴趣、生活条件和成长机会三个维度比较。选一个你最缺证据的判断，这周用一次访谈或一个小项目验证。你最想先验证什么？";
    return "回想一件让你有成就感的具体事情。你做了什么，哪一步最有意思，它用到了哪项能力？选一个能在一周内重复或延伸这项活动的小行动。";
  }
  if (followUp) return "Pick one detail from what you just added and turn it into evidence. When did it happen, what did you do, and what would persuade you to try it again? From that example, what could you test before the end of this week?";
  if (/portfolio|case study|resume|résumé/.test(match)) return "Choose one project that connects to the role you want. Describe one decision you made, the evidence behind it, and how the result changed. Which project gives you the clearest example, and who could review that story this week?";
  if (/not sure|decid|option|direction|compar|explor/.test(match) || context.page === "direction") return "Write down the paths you are considering and what you value most. For each path, name one thing you know from experience and one thing you still assume. Which assumption could you test this week through a short project or conversation?";
  if (/class|internship|project|skill|experience/.test(match) || context.page === "portrait") return "Think of one moment in that experience when you made a decision or got useful feedback. What did you enjoy doing, what did you do well, and what would you change? Choose one skill from that moment to practice again in a different setting.";
  if (context.page === "journey") return "Pick one moment from the day that changed how you thought about your career. What happened, and what did it tell you about the kind of work you want? Write one next step with a date you can check in Journey.";
  return "Start with a specific moment that brought this up. Write down what happened, what felt important, and what remains uncertain. What is one action you could take this week that would give you more evidence?";
}
async function requestReflection(chat, context) {
  if (busy.has(chat.id)) return;
  busy.add(chat.id);
  chatErrors.delete(chat.id);
  if (activeChat === chat.id) render();
  try {
    const messages = chat.messages.slice(-12);
    let reply = localReflection(messages,context);
    if (state.endpoint) {
      const response = await fetch(state.endpoint, {
        method:"POST",headers:{"Content-Type":"application/json",...(accessCode ? {Authorization:"Bearer " + accessCode} : {})},
        body:JSON.stringify({messages,context}),
        signal:AbortSignal.timeout(30000)
      });
      if (!response.ok) throw new Error("AI request returned " + response.status);
      const result = await response.json();
      if (typeof result.reply !== "string" || !result.reply.trim()) throw new Error("Missing reply");
      reply = result.reply.trim().slice(0,12000);
    }
    chat.messages.push({role:"assistant", text:reply});
    persist();
  } catch {
    chatErrors.set(chat.id,"The AI endpoint didn’t return a reply. Check the endpoint and access code in Portrait Settings, then try again.");
  } finally {
    busy.delete(chat.id);
    if (activeChat === chat.id && threadOpen) render();
  }
}
composer.addEventListener("submit", event => {
  event.preventDefault();
  const text = draft.value.trim();
  if (!text && !attachment) return draft.focus();
  const note = !attachment && text.match(/^(?:please\s+)?(?:add|save|log)\s+(?:this\s+)?(?:to\s+journey|(?:a\s+)?(?:journal\s+)?note(?:\s+to\s+journey)?)\s*:\s*([\s\S]+)$/i);
  if (note) return saveToJournal(note[1]);
  const context = contextForPage();
  const existing = threadOpen ? currentChat() : null;
  if (existing && busy.has(existing.id)) return notify("Wait for the current reply before sending another message.");
  const list = data().chats;
  let chat = list.find(item => item.id === existing?.id);
  if (!chat) {
    const title = text.split(/\s+/).slice(0,9).join(" ").slice(0,75) || attachment.name;
    chat = existing ? {id:existing.id,title:existing.title,messages:[...existing.messages]} : {id:uid(),title,messages:[]};
    list.unshift(chat);
  }
  const message = [text,attachment && ("Attachment · " + attachment.name + "\n" + attachment.text)].filter(Boolean).join("\n\n");
  chat.messages.push({role:"user",text:message});
  chat.context = context;
  activeChat = chat.id;
  threadOpen = true;
  overlay = "";
  draft.value = state.draft = "";
  attachment = null;
  persist();
  requestReflection(chat,context);
});
render();
