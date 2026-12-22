import React, { useMemo, useState } from 'react'
import { chartBtn } from './PanChart.jsx'
import { HISTORY_START, inHistory } from '../lib/history.js'
import { analyzeDay } from '../lib/analysis.js'

// The Home page: one screen that answers "where am I, across everything".
// The chart at the top is the LIFETIME one — it does not reset when a mission
// ends. Every day you have ever tracked is on it, with a marker where each
// mission started, so a new mission continues the same line instead of
// starting a fresh one from zero.

const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v } catch { return d } }
const dk = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0') }
const midnight = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
const startOfWeekMon = (d) => { const x = midnight(d); const wd = (x.getDay() + 6) % 7; return new Date(x.getTime() - wd * 864e5) }
const finishMin = (t) => { if (t.time == null) return null; return (t.end != null && t.end > t.time) ? t.end : t.time + (t.dur || 60) }
const minToHHMM = (m) => { if (m == null) return ''; const h = Math.floor(m / 60), mm = m % 60; return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0') }
const fmtDur = (m) => { if (m == null) return '0m'; if (m < 60) return Math.round(m) + 'm'; const h = Math.floor(m / 60), mm = Math.round(m % 60); return h + 'h' + (mm ? ' ' + mm + 'm' : '') }

export default function HomeView({ now, day, yesterday, week, month, events, onGoTab }) {
  const nowD = now || new Date()
  const today = midnight(nowD)
  const nowMin = nowD.getHours() * 60 + nowD.getMinutes()
  const todayK = dk(today)

  // Read fresh on every mount. Home is unmounted when you leave the tab, so
  // this is always current with whatever the mission page just saved.
  const tasks = useMemo(() => load('grow_tasks', {}), [])
  const north = useMemo(() => load('grow_north_star', ''), [])
  const mission = useMemo(() => load('grow_mission', null), [])
  const missionLog = useMemo(() => load('grow_mission_log', []), [])

  // Every mission ever, oldest first, with the current one on the end.
  const missions = useMemo(() => {
    // Collapse by start date. Older logs saved a row per keystroke of the title;
    // all share one startISO, so keep only the fullest title per mission.
    const byStart = new Map()
    const put = (m, current) => {
      const key = String(m.startISO || m.title || '')
      const prev = byStart.get(key)
      const longest = !prev || (m.title || '').length >= (prev.title || '').length ? m.title : prev.title
      byStart.set(key, {
        title: longest,
        startISO: m.startISO || (prev && prev.startISO) || null,
        endISO: current ? null : (m.endISO || (prev && prev.endISO) || null),
        horizonWeeks: m.horizonWeeks || (m.months ? m.months * 4 : 16) || (prev && prev.horizonWeeks),
        current: current || (prev && prev.current) || false
      })
    }
    missionLog.filter((m) => m && m.title).forEach((m) => put(m, false))
    if (mission && mission.title) put({ title: mission.title, startISO: mission.startISO || null, horizonWeeks: mission.horizonWeeks || (mission.months ? mission.months * 4 : 16) }, true)
    return [...byStart.values()].sort((a, b) => new Date(a.startISO || 0) - new Date(b.startISO || 0))
  }, [missionLog, mission])

  // Same scoring rule the mission Stats chart uses: done is +1, missed is -1.
  const tally = (list, dayDate) => {
    // A day before your record starts scores nothing, even when it falls inside
    // a week or month bucket that is otherwise counted.
    if (!inHistory(dk(dayDate))) return { done: 0, missed: 0, planned: 0 }
    const dayPast = midnight(dayDate).getTime() < today.getTime()
    const isTod = dk(dayDate) === todayK
    let done = 0, missed = 0
    for (const t of list) { if (t.done) done++; else if (t.missed || dayPast || (isTod && t.end != null && t.end < nowMin)) missed++ }
    return { done, missed, planned: list.length }
  }
  const rng = (t) => (t.time != null ? minToHHMM(t.time) + ' → ' + minToHHMM(finishMin(t)) : 'no time set')
  const itemsFrom = (list, prefix) => list.map((t) => ({ text: t.text || '(untitled)', when: (prefix ? prefix + ' ' : '') + rng(t), done: t.done }))

  // The span the lifetime chart covers: your very first tracked day through
  // today (or the end of the current mission, whichever is later).
  const bounds = useMemo(() => {
    // The chart is THIS mission. It opens on the day the current mission started
    // and resets when a new one begins. (Falls back to the all-time start only
    // when there is no mission yet.)
    const first = mission && mission.startISO
      ? midnight(new Date(mission.startISO))
      : midnight(new Date(HISTORY_START + 'T00:00:00'))
    return { first, last: today }
  }, [mission, todayK])

  // Productive vs wasted minutes for one day, straight from the same engine the
  // top cards use. Days that haven't happened yet score nothing.
  const dayProd = (d) => {
    if (!events || midnight(d).getTime() > today.getTime()) return { p: 0, w: 0 }
    try { const a = analyzeDay(events, new Date(d), nowD); return { p: a.productive || 0, w: a.wasted || 0 } } catch (e) { return { p: 0, w: 0 } }
  }
  const hrs = (min) => Math.round((min / 60) * 10) / 10

  // Last 30 days, one bar per day: productive minutes. Green when the day was net
  // productive, red when wasted won, gold for today. No running total, no zoom.
  const monthBars = useMemo(() => {
    const out = []
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 864e5)
      const { p, w } = dayProd(d)
      out.push({ key: dk(d), date: d, p, w, isToday: dk(d) === todayK })
    }
    return out
  }, [events, todayK, nowMin]) // eslint-disable-line

  // Where the current mission stands.
  const cur = useMemo(() => {
    if (!mission || !mission.title) return null
    const weeks = mission.horizonWeeks || (mission.months ? mission.months * 4 : 16)
    const startMon = startOfWeekMon(mission.startISO ? new Date(mission.startISO) : today)
    const week = Math.min(weeks, Math.max(1, Math.round((startOfWeekMon(today) - startMon) / (7 * 864e5)) + 1))
    let planned = 0, done = 0
    for (let i = 0; i < weeks * 7; i++) {
      const d = new Date(startMon.getTime() + i * 864e5)
      const list = tasks[dk(d)] || []
      planned += list.length
      done += list.filter((t) => t.done).length
    }
    const pct = planned ? Math.round((done / planned) * 100) : 0
    const elapsed = Math.min(100, Math.max(0, ((today - startMon) / (weeks * 7 * 864e5)) * 100))
    return { title: mission.title, weeks, week, planned, done, pct, elapsed, onPace: pct >= elapsed }
  }, [mission, tasks, todayK])

  const todayList = tasks[todayK] || []
  const todayDone = todayList.filter((t) => t.done).length

  // The four tiles across the top: today, yesterday, this week, this month.
  // Each shows the productive/wasted split and the focus percent for that span.
  const rangeSleep = (r) => (r && r.perDay ? r.perDay.reduce((a, d) => a + (d.sleepMinutes || 0), 0) : 0)
  const bars = [
    { key: 'today', label: 'Today', p: day ? day.productive : 0, w: day ? day.wasted : 0, s: day ? day.sleepMinutes : 0 },
    { key: 'yday', label: 'Yesterday', p: yesterday ? yesterday.productive : 0, w: yesterday ? yesterday.wasted : 0, s: yesterday ? yesterday.sleepMinutes : 0 },
    { key: 'week', label: 'This week', p: week ? week.totalProductive : 0, w: week ? week.totalWasted : 0, s: rangeSleep(week) },
    { key: 'month', label: 'This month', p: month ? month.totalProductive : 0, w: month ? month.totalWasted : 0, s: rangeSleep(month) }
  ]

  return (
    <div>
      <div className="home-head">
        <div className="home-hello">Where your time is going</div>
        {north ? <div className="home-north" title="Your north star">{north}</div> : null}
      </div>

      <div className="timebars">
        {bars.map((b) => <TimeBar key={b.key} {...b} fmt={fmtDur} />)}
      </div>

      {/* Productive time — last 30 days, one bar per day. */}
      <div className="panel" style={{ marginBottom: 10, padding: '14px 20px' }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--gold)' }}>Productive time — last 30 days</div>
        <div className="muted" style={{ fontSize: 12, marginTop: 2, marginBottom: 16 }}>Each bar is one day. Green when the day was net productive, red when wasted won.</div>
        <MonthBars days={monthBars} fmt={fmtDur} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 10, alignItems: 'stretch' }}>
        <div className="panel">
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--gold)' }}>Current mission</div>
          {cur ? (
            <>
              <div style={{ fontFamily: 'var(--display)', fontWeight: 900, fontSize: 22, marginTop: 8 }}>{cur.title}</div>
              <div style={{ display: 'flex', gap: 26, marginTop: 14, flexWrap: 'wrap' }}>
                <Stat big={`${cur.done} / ${cur.planned}`} small="Done, whole mission" />
                <Stat big={`${cur.pct}%`} small="Of the mission" color={cur.onPace ? 'var(--done)' : 'var(--red)'} />
                <Stat big={`${cur.week} / ${cur.weeks}`} small="Weeks in" />
              </div>
              <div style={{ height: 8, background: 'var(--bg)', borderRadius: 6, marginTop: 16, overflow: 'hidden' }}>
                <div style={{ width: cur.pct + '%', height: '100%', background: 'var(--gold)' }} />
              </div>
              <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>{Math.round(cur.elapsed)}% of the time is gone. {cur.onPace ? 'You are ahead of pace.' : 'You are behind pace.'}</div>
              <button onClick={() => onGoTab && onGoTab('grow')} style={{ ...chartBtn, marginTop: 14, borderColor: 'var(--gold)', color: 'var(--gold)' }}>Open the mission</button>
            </>
          ) : <div className="muted" style={{ marginTop: 10 }}>No mission set yet.</div>}
        </div>

        <div className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--gold)' }}>Today</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px 26px', marginTop: 16 }}>
            <Stat big={`${todayDone} / ${todayList.length}`} small="Kill list" size="lg" />
            <Stat big={fmtDur(day ? day.worked : 0)} small="Worked" color="var(--done)" size="lg" />
            <Stat big={fmtDur(day ? day.wasted : 0)} small="Wasted" color="var(--red)" size="lg" />
            <Stat big={fmtDur(day ? day.sleepMinutes : 0)} small="Slept" color="var(--muted-2)" size="lg" />
          </div>
          <button onClick={() => onGoTab && onGoTab('daily')} style={{ ...chartBtn, marginTop: 'auto', alignSelf: 'flex-start' }}>Open today</button>
        </div>

        <div className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--gold)' }}>Missions you have run</div>
          {missions.length ? (
            <div style={{ marginTop: 14 }}>
              {[...missions].reverse().map((m, i) => (
                <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'baseline', padding: '13px 0', borderTop: i ? '1px solid var(--line)' : 'none' }}>
                  <span style={{ color: m.current ? 'var(--gold)' : 'var(--muted)', fontSize: 15 }}>{m.current ? '◆' : '◇'}</span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ fontFamily: 'var(--display)', fontWeight: 900, fontSize: 19 }}>{m.title}</span>
                    <span className="muted" style={{ fontSize: 13, display: 'block', marginTop: 3 }}>
                      {m.startISO ? new Date(m.startISO).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'no start date'}
                      {m.current ? ' · running now' : m.endISO ? ' to ' + new Date(m.endISO).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          ) : <div className="muted" style={{ marginTop: 10 }}>No missions yet.</div>}
          {missionLog.length === 0 && (
            <div className="muted" style={{ fontSize: 12, marginTop: 'auto', paddingTop: 14, lineHeight: 1.55 }}>
              Missions started before today were never saved anywhere, so only the one you are on is listed. From now on every mission you finish is kept here.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// A real framed bar chart: hours up the left (Y axis), the day of the month
// across the bottom (X axis), faint gridlines behind the bars.
const AXIS_W = 38
function MonthBars({ days, fmt }) {
  const H = 200                                 // plot height in pixels
  const rawMax = Math.max(60, ...days.map((d) => d.p))
  const maxH = Math.max(1, Math.ceil(rawMax / 60))   // top of the scale, whole hours
  const max = maxH * 60                          // minutes at the top
  const steps = Math.min(4, maxH)
  const ticks = []                               // hour labels, top to bottom
  for (let i = steps; i >= 0; i--) ticks.push(Math.round((maxH / steps) * i))
  return (
    <div>
      <div style={{ display: 'flex' }}>
        {/* Y axis — hours */}
        <div style={{ width: AXIS_W, height: H, position: 'relative', flexShrink: 0 }}>
          {ticks.map((t, i) => (
            <span key={i} style={{ position: 'absolute', right: 8, top: `calc(${(1 - t / maxH) * 100}% - 7px)`, fontSize: 10, color: 'var(--muted)', fontWeight: 600 }}>{t}h</span>
          ))}
        </div>
        {/* Plot */}
        <div style={{ flex: 1, position: 'relative' }}>
          {ticks.map((t, i) => (
            <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: `${(1 - t / maxH) * 100}%`, borderTop: '1px solid var(--line)', opacity: t === 0 ? 0.9 : 0.4 }} />
          ))}
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: H, position: 'relative' }}>
            {days.map((d) => {
              const h = (d.p / max) * 100
              const net = d.p >= d.w
              return (
                <div key={d.key} title={`${d.date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · ${fmt(d.p)} productive, ${fmt(d.w)} wasted`}
                  style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                  <div style={{ height: (d.p > 0 ? Math.max(2, h) : 0) + '%', background: d.isToday ? 'var(--gold)' : (net ? 'var(--done)' : 'var(--red)'), borderRadius: '3px 3px 0 0', transition: 'height .4s ease' }} />
                </div>
              )
            })}
          </div>
        </div>
      </div>
      {/* X axis — day of the month */}
      <div style={{ display: 'flex', marginTop: 6, paddingLeft: AXIS_W }}>
        {days.map((d, i) => (
          <span key={d.key} style={{ flex: 1, textAlign: 'center', fontSize: 9.5, color: d.isToday ? 'var(--gold)' : 'var(--muted)', fontWeight: d.isToday ? 800 : 400 }}>{(i % 5 === 0 || d.isToday) ? d.date.getDate() : ''}</span>
        ))}
      </div>
      <div style={{ textAlign: 'center', fontSize: 10, color: 'var(--muted)', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', marginTop: 4, paddingLeft: AXIS_W }}>Day of month</div>
    </div>
  )
}

function TimeBar({ label, p, w, s, fmt }) {
  const total = Math.max(1, p + w + s)
  const pw = (p / total) * 100, ww = (w / total) * 100, sw = (s / total) * 100
  const focus = p + w > 0 ? Math.round((p / (p + w)) * 100) : 0
  return (
    <div className="tb-card">
      <div className="tb-top">
        <span className="tb-label">{label}</span>
        <span className="tb-focus" title="Share of your used-or-lost time that was productive">{focus}<i>%</i></span>
      </div>
      <div className="tb-track" role="img" aria-label={`${fmt(p)} productive, ${fmt(w)} wasted`}>
        {pw > 0 && <span className="tb-seg tb-p" style={{ width: pw + '%' }} />}
        {ww > 0 && <span className="tb-seg tb-w" style={{ width: ww + '%' }} />}
        {sw > 0 && <span className="tb-seg tb-s" style={{ width: sw + '%' }} />}
      </div>
      <div className="tb-legend">
        <span><i className="dot dot-p" />{fmt(p)} <em>productive</em></span>
        <span><i className="dot dot-w" />{fmt(w)} <em>wasted</em></span>
      </div>
    </div>
  )
}

function Stat({ big, small, color, size }) {
  const lg = size === 'lg'
  return (
    <div>
      <div style={{ fontFamily: 'var(--display)', fontWeight: 900, fontSize: lg ? 'clamp(24px,2.1vw,36px)' : 'clamp(18px,1.5vw,26px)', color: color || 'var(--text)', lineHeight: 1.1 }}>{big}</div>
      <div style={{ color: 'var(--muted)', fontSize: lg ? 11.5 : 11, letterSpacing: 1, textTransform: 'uppercase', marginTop: lg ? 5 : 3 }}>{small}</div>
    </div>
  )
}
