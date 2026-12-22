// KAI does things. Project 6.2.
//
// One sentence in, one thing done, one line back. The order is read with plain
// rules first, so the common orders are instant, free and never guessed at by a
// model: add tasks, put something on the calendar, start a Lock In, open a
// page, change the mission. Anything else is a question, and KAI answers it
// on-device. Every action that can be taken back comes with an undo.
//
// A Lock In can be started from here, never ended. That is on purpose.

import { parseEventCommand, isScheduleRequest, smartSchedule, hasExplicitTime, planSchedule, durationMinutes, cleanBlockTitle, answerFromKB, generalAnswer } from './kb.js'

const K_TASKS = 'grow_tasks'
const K_MISSION = 'grow_mission'
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v } catch { return d } }
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} }
const dk = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0') }
const uid = () => 't_' + Math.random().toString(36).slice(2, 9)
const fmt = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
function joinAnd(list) { return list.length <= 1 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] }

// the pages KAI can open, by the words people use for them
const PAGES = [
  { rx: /\b(home|home page|dashboard)\b/, go: 'home', name: 'Home' },
  { rx: /\b(planning|plan|mission page|missionary)\b/, go: 'grow', name: 'Planning' },
  { rx: /\b(calendar|schedule)\b/, go: 'calendar', name: 'your calendar' },
  { rx: /\b(content)\b/, go: 'content', name: 'Content' },
  { rx: /\b(lock ?in|focus)\b/, go: 'lockin', name: 'Lock In' },
  { rx: /\b(weekly|week)\b/, go: 'weekly', name: 'this week' },
  { rx: /\b(monthly|month)\b/, go: 'monthly', name: 'this month' },
  { rx: /\b(settings)\b/, go: 'settings', name: 'Settings' },
  { rx: /\b(memories|journal)\b/, go: 'memories', name: 'Memories' },
  { rx: /\b(kai|chat)\b/, go: 'kai', name: 'KAI chat' }
]

// "gym, read two hours and call Mussie" into three tasks
function splitTasks(text) {
  return String(text || '')
    .split(/\r?\n|,|;|\band then\b|\bthen\b|\band\b|\balso\b/i)
    .map((s) => s.replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, '').trim())
    .filter((s) => s.length > 1)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
}

function addTasks(texts) {
  const key = dk(new Date())
  const all = load(K_TASKS, {})
  const before = (all[key] || []).slice()
  const base = new Date(); base.setHours(0, 0, 0, 0)
  const added = texts.map((raw) => {
    const t = { id: uid(), text: raw, time: null, end: null, dur: 60, done: false, tag: '' }
    if (hasExplicitTime(raw)) {
      const b = planSchedule(raw, [], new Date())[0]
      if (b) {
        t.text = b.summary
        t.time = Math.round((new Date(b.start) - base) / 60000)
        t.end = Math.round((new Date(b.end) - base) / 60000)
        t.dur = t.end - t.time
      }
    } else {
      const m = durationMinutes(raw)
      if (m) { t.dur = m; t.text = cleanBlockTitle(raw) }
    }
    return t
  })
  all[key] = before.concat(added)
  save(K_TASKS, all)
  return { added, undo: () => { const a = load(K_TASKS, {}); a[key] = before; save(K_TASKS, a) } }
}

// minutes out of "two hours", "90 minutes", "an hour and a half", "1.5h"
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5 }
function minutesIn(s) {
  const m = /(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|half)\s*(?:an?\s+)?(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/.exec(s)
  if (!m) return null
  const n = isNaN(+m[1]) ? WORDS[m[1]] : +m[1]
  let mins = /^h/.test(m[2]) ? n * 60 : n
  if (/and a half/.test(s) && /^h/.test(m[2])) mins += 30
  return Math.round(mins)
}

/* ctx: events, createEvent, deleteEvent, goTo(page), profile
   gives back { say, undo?, done: true } */
export async function kaiDo(text, ctx) {
  const said = String(text || '').trim()
  const s = said.toLowerCase().replace(/[.!?]+$/, '')
  if (!s) return { say: "I didn't catch that. Say it again." }

  // START A LOCK IN. Never stops one.
  if (/\b(lock ?in|focus lock|focus mode|lock me)\b/.test(s) && /\b(start|begin|lock|put|for)\b/.test(s) && !/\b(open|show|go to)\b/.test(s)) {
    if (/\b(stop|end|cancel|unlock|turn off)\b/.test(s)) return { say: "I can start a Lock In, but I never end one early. That one is on you." }
    const mins = minutesIn(s) || 60
    const lock = window.kd && window.kd.lock
    if (!lock || !lock.focusStart) return { say: "Lock In only works in the Mac app." }
    const ok = await lock.focusStart(mins * 60)
    return ok ? { say: `Locked in for ${mins >= 60 ? (mins / 60) + (mins === 60 ? ' hour' : ' hours') : mins + ' minutes'}. Distractions are blocked. Go.`, done: true }
              : { say: "The Lock In didn't start. Open Lock In once and enter your Mac password, then ask me again." }
  }

  // OPEN A PAGE
  if (/^(open|go to|show( me)?|take me to|bring up)\b/.test(s)) {
    const p = PAGES.find((x) => x.rx.test(s.replace(/^(open|go to|show( me)?|take me to|bring up)\s+(the\s+|my\s+)?/, '')))
    if (p) { ctx.goTo && ctx.goTo(p.go); return { say: `Here's ${p.name}.`, done: true } }
  }

  // CHANGE THE MISSION
  const mis = /\b(?:change|set|make|update)\s+(?:my\s+|the\s+)?mission\s+(?:to|as|is)?\s*(.+)$|\bmy mission is\s+(.+)$|\bnew mission[:\s]+(.+)$/.exec(said)
  if (mis) {
    const title = (mis[1] || mis[2] || mis[3] || '').trim().replace(/[.!]+$/, '')
    if (title) {
      const prev = load(K_MISSION, null)
      save(K_MISSION, Object.assign({}, prev || {}, { title }, prev && prev.startISO ? {} : { startISO: new Date().toISOString() }))
      return { say: `Done. The mission is now ${title}.`, undo: () => save(K_MISSION, prev), done: true }
    }
  }

  // PUT IT ON THE CALENDAR: "add gym 6 to 7", "book reading tomorrow 9 to 11"
  const ev = parseEventCommand(said)
  if (ev && ctx.createEvent) {
    await ctx.createEvent({ summary: ev.summary, start: ev.start, end: ev.end })
    return { say: `Done. ${ev.summary} is on your calendar ${ev.dayOffset ? 'tomorrow' : 'today'}, ${fmt(ev.start)} to ${fmt(ev.end)}.`,
             undo: () => removeEvent(ctx, ev), done: true }
  }
  // "find time for X", "schedule X at 6"
  if (isScheduleRequest(said) || (/^(schedule|book|put|block)\b/.test(s) && hasExplicitTime(said))) {
    if (hasExplicitTime(said)) {
      const b = planSchedule(said.replace(/^(schedule|book|put|block)\s+/i, ''), ctx.events || [], new Date())[0]
      if (b && ctx.createEvent) {
        await ctx.createEvent({ summary: b.summary, start: b.start, end: b.end })
        return { say: `Done. ${b.summary}, ${fmt(b.start)} to ${fmt(b.end)}, is on your calendar.`, undo: () => removeEvent(ctx, b), done: true }
      }
    }
    const r = smartSchedule(ctx.events || [], ctx.profile || {}, said)
    if (r.create && ctx.createEvent) {
      await ctx.createEvent(r.create)
      return { say: r.text, undo: () => removeEvent(ctx, r.create), done: true }
    }
    return { say: r.text }
  }

  // ADD TASKS: "add gym and reading to my tasks", "remind me to call Mussie"
  const task = /^(?:add|put|new task|create task|make a task)\s+(.+?)(?:\s+(?:to|on|in)\s+(?:my|the|today'?s?)\s+(?:tasks?|to ?do( list)?|list|day))?$/i.exec(said)
    || /^(?:remind me to|i need to|i have to|today i(?:'m| am) going to)\s+(.+)$/i.exec(said)
    || /^(?:tasks?|to ?do)[:\s]+(.+)$/i.exec(said)
  if (task) {
    const texts = splitTasks(task[1])
    if (texts.length) {
      const r = addTasks(texts)
      return { say: `Added ${joinAnd(r.added.map((t) => t.text))} to today.`, undo: r.undo, done: true }
    }
  }

  // ANYTHING ELSE IS A QUESTION
  const kb = answerFromKB(said, ctx.events || [], ctx.profile || {})
  if (kb && kb.text) return { say: kb.text }
  try {
    const sys = "You are KAI inside the Out Past Focus app. Answer like a person talking, two or three short sentences, no lists, no symbols, no dashes."
    const r = window.kd && window.kd.ai ? await window.kd.ai.local(sys, said) : null
    if (r && r.answer) return { say: r.answer }
  } catch (e) {}
  return { say: generalAnswer(ctx.events || [], ctx.profile || {}).text }
}

// the event KAI just made, found again by its title and start, and taken off
async function removeEvent(ctx, made) {
  const t0 = new Date(made.start).getTime()
  const hit = (ctx.eventsNow ? ctx.eventsNow() : ctx.events || []).find((e) => e.summary === made.summary && Math.abs(new Date(e.start).getTime() - t0) < 60000)
  if (hit && ctx.deleteEvent) await ctx.deleteEvent({ id: hit.id, calendarId: hit.calendarId })
}
