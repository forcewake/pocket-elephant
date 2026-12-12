import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/dm-sans'
import './style.css'
import { suggest } from './llm.js'

const $ = selector => document.querySelector(selector)
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
const names = { overview: 'Active projects and reviews', active: 'Active projects by category', review: 'Review queue' }
let running = false
let ready = false
let dead = false
let searchId = 0
let reportId = 0
let sql = {}
let modelReady = false
let lastPick
let selection = 'overview'
let current
let previousSearch
let loading = false
let vectorReady = false

function el(tag, text, className) {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  if (className) node.className = className
  return node
}

function show(next) {
  if (!['reports', 'search', 'ask'].includes(next)) next = 'search'
  current = next
  for (const link of document.querySelectorAll('nav a')) {
    const visible = link.hash === '#' + next
    if (visible) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
    $(link.hash).hidden = !visible
  }
  $('#answer').hidden = true
  ++reportId
  if (ready && next === 'search' && !previousSearch) search()
  if (ready && next === 'reports') runReport(selection)
  if (ready && next === 'ask' && lastPick) runReport(lastPick)
}
function navigate() { show(location.hash.slice(1)) }
// Change experiments without jumping past the tabs.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]')
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (link.hash !== location.hash) history.pushState(null, '', link.hash)
  navigate()
})
window.addEventListener('hashchange', navigate)
navigate()

function search() {
  const query = $('#query').value.trim()
  if (!ready) return
  if (!query) {
    $('#query').setCustomValidity('Type a few words to search.')
    $('#query').reportValidity()
    return
  }
  previousSearch = query
  loading = true
  $('#words').textContent = 'Searching…'
  $('#vectors').textContent = vectorReady ? 'Comparing vectors…' : 'Loading the search model…'
  worker.postMessage({ type: 'search', query, id: ++searchId })
}

$('#query').oninput = () => $('#query').setCustomValidity('')
$('#search-form').onsubmit = event => {
  event.preventDefault()
  search()
}
for (const button of document.querySelectorAll('#samples button')) {
  button.onclick = () => {
    $('#query').setCustomValidity('')
    $('#query').value = button.textContent
    search()
  }
}
function results(target, rows) {
  target.replaceChildren()
  if (!rows.length) {
    target.append(el('strong', 'No keyword match'), el('p', 'Try fewer words, or check what the vector search found.'))
    return
  }
  for (const row of rows) {
    const item = el('article')
    const title = el('h3', row.title)
    if (row.similarity !== undefined) {
      const score = el('span', Number(row.similarity).toFixed(3))
      score.title = 'Cosine similarity'
      title.append(score)
    }
    item.append(title, el('p', row.description))
    target.append(item)
  }
}

function runReport(key) {
  if (!ready) return
  $('#records').hidden = true
  $('#answer').hidden = true
  worker.postMessage({ type: 'report', id: ++reportId, key })
}

for (const button of document.querySelectorAll('[data-report]')) {
  button.onclick = () => {
    selection = button.dataset.report
    for (const member of button.parentElement.children) member.setAttribute('aria-pressed', String(member === button))
    runReport(selection)
  }
}

function displayReport({ key, rows }) {
  $('#answer-title').textContent = names[key]
  $('#report-sql').textContent = sql[key]
  const output = $('#output')
  output.replaceChildren()
  if (key === 'review') {
    for (const row of rows) {
      const line = el('div', row.title, 'line')
      line.append(el('span', row.category))
      output.append(line)
    }
  } else {
    output.append(el('p', 'Select any count to see the records behind it.'))
    const max = Math.max(...rows.map(row => row.total), 1)
    for (const row of rows) {
      output.append(el('h4', row.category))
      for (const field of key === 'overview' ? ['total', 'needs_review'] : ['total']) {
        const flagged = field === 'needs_review'
        const bar = el('button', undefined, 'bar' + (flagged ? ' review' : ''))
        const label = flagged ? 'For review' : 'Active'
        const fill = el('span', undefined, 'track')
        const amount = el('span')
        amount.style.width = row[field] / max * 100 + '%'
        fill.append(amount)
        bar.setAttribute('aria-label', row.category + ', ' + label + ', ' + row[field] + '. Show projects')
        bar.append(el('span', label), fill, el('b', row[field]))
        bar.onclick = () => worker.postMessage({ type: 'drill', id: ++reportId, category: row.category, flagged })
        output.append(bar)
      }
    }
  }
  $('#answer').hidden = false
}

function clearSuggestion() {
  if (current !== 'ask' || running) return
  lastPick = undefined
  ++reportId
  $('#answer').hidden = true
  $('#feedback').textContent = ''
}
$('#question').oninput = clearSuggestion
function lockQuestion(busy) {
  $('#question').readOnly = busy
  for (const button of document.querySelectorAll('#questions button')) button.disabled = busy
}
for (const button of document.querySelectorAll('#questions button')) {
  button.onclick = () => { $('#question').value = button.textContent; clearSuggestion() }
}
$('#ask-form').onsubmit = async event => {
  event.preventDefault()
  if (!ready || running) return
  running = true
  lockQuestion(true)
  lastPick = undefined
  $('#answer').hidden = true
  ++reportId
  $('#ask-button').disabled = true
  $('#progress').hidden = false
  try {
    const key = await suggest($('#question').value, (text, fraction) => {
      $('#feedback').textContent = text
      $('#progress').value = fraction
    })
    modelReady = true
    if (key === 'other') {
      $('#feedback').textContent = 'Qwen found no matching report. Try asking about active projects or reviews.'
    } else {
      lastPick = key
      $('#feedback').textContent = 'Qwen picked “' + names[key] + '”.'
      if (current === 'ask') runReport(key)
    }
  } catch (error) {
    $('#feedback').textContent = error.message
  } finally {
    running = false
    lockQuestion(false)
    $('#ask-button').disabled = !ready
    $('#ask-button').textContent = modelReady ? 'Ask Qwen' : 'Load Qwen & ask'
    $('#progress').hidden = true
  }
}

function offlineError() {
  ready = false
  dead = true
  $('#fault').hidden = false
  $('#status').textContent = 'Database unavailable'
  $('#status').classList.remove('online')
  for (const button of document.querySelectorAll('[data-db]')) button.disabled = true
  $('#words').textContent = $('#vectors').textContent = 'Database unavailable'
}
$('#restart').onclick = () => location.reload()
worker.onerror = offlineError
worker.onmessage = ({ data }) => {
  if (dead) return
  switch (data.type) {
    case 'ready':
      ready = true
      sql = data.reports
      $('#search-sql').textContent = data.keywordSQL + ';\n\n' + data.meaningSQL + ';'
      $('#status').textContent = 'Postgres running in this tab'
      $('#status').classList.add('online')
      for (const button of document.querySelectorAll('[data-db]')) button.disabled = false
      show(current)
      break
    case 'unavailable': offlineError(); break
    case 'keywords':
      if (data.id === searchId) results($('#words'), data.rows)
      break
    case 'progress':
      if (loading) $('#vectors').textContent = 'Loading MiniLM · ' + data.percent + '%'
      break
    case 'indexing':
      $('#vectors').textContent = 'Embedding 14 projects…'
      break
    case 'semantic':
      if (data.id !== searchId) return
      loading = false
      vectorReady = true
      results($('#vectors'), data.rows)
      break
    case 'report':
      if (data.id === reportId) displayReport(data)
      break
    case 'drill': {
      if (data.id !== reportId) return
      const box = $('#records')
      const detail = data.flagged ? ' for review' : ' active'
      box.replaceChildren(el('strong', data.category + ' · ' + data.rows.length + detail))
      for (const row of data.rows) box.append(el('div', row.title))
      box.hidden = false
      box.scrollIntoView({ block: 'nearest' })
      break
    }
    case 'error':
      if (data.operation === 'search') {
        if (data.id !== searchId) return
        loading = false
        $('#vectors').textContent = 'Could not load vector search. Check your connection and search again.'
      } else if (data.id === reportId) {
        $('#answer').hidden = false
        $('#answer-title').textContent = 'Report unavailable. Try another report.'
        $('#output').replaceChildren()
      }
  }
}
