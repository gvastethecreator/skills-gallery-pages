const one = selector => document.querySelector(selector)
const works = [...document.querySelectorAll('article')]
const picks = [...document.querySelectorAll('[data-pick]')]
const categories = [...document.querySelectorAll('form div button')]
const feature = one('#feature')
const search = one('input')
const form = one('form')
let current = 5
let category = 'All'

const dialog = one('dialog')
const preview = one('#preview')
let opener

function display(link,item) {
  const image = link.querySelector('img')
  const src = item.querySelector('img').getAttribute('src')
  const large = src.replace('.webp','-large.webp')
  link.dataset.work = item.id
  image.srcset = src + ' 528w, ' + large + ' 1320w'
  image.src = large
  link.href = item.querySelector('a').href
  link.querySelector('p').textContent = item.querySelector('p').textContent
  link.querySelector('h2').textContent = item.querySelector('h3').textContent
}

function select(index) {
  current = (index + works.length) % works.length
  display(feature,works[current])
  one('#plate').textContent = 'Plate ' + String(current + 1).padStart(2,'0') + ' / 40'
  picks.forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.pick) === current))
}

const clean = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim()
function filter() {
  const terms = clean(search.value).split(' ')
  let count = 0
  works.forEach(item => {
    const text = clean([item.id,item.dataset.tags,item.querySelector('a').textContent].join(' '))
    item.hidden = !(category === 'All' || item.querySelector('small').textContent.endsWith('/ ' + category))
      || !terms.every(word => text.includes(word))
    if (!item.hidden) count++
  })
  categories.forEach(button => button.setAttribute('aria-pressed',button.textContent === category))
  one('#count').dataset.empty = !count
  one('#count').textContent = count ? count + (count === 1 ? ' demo' : ' demos') : 'No matches. Try fewer words or reset the filters.'
}

function inspect(item) {
  opener = item.querySelector('button')
  display(preview,item)
  dialog.querySelector('small').textContent = item.querySelector('small').textContent
  dialog.showModal()
}
dialog.querySelector('button').onclick = () => dialog.close()
dialog.onclick = event => {
  if (event.target !== dialog) return
  const box = dialog.getBoundingClientRect()
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) dialog.close()
}
dialog.onclose = () => opener.focus({preventScroll:true})

works.forEach(item => {
  const button = document.createElement('button')
  button.textContent = 'Preview'
  button.setAttribute('aria-haspopup','dialog')
  button.setAttribute('aria-label','Preview ' + item.querySelector('h3').textContent)
  button.onclick = () => inspect(item)
  item.append(button)
})
picks.forEach(button => button.onclick = () => select(Number(button.dataset.pick)))
one('#arrows').onclick = event => {
  if (event.target.matches('button')) select(current + (event.target.matches(':first-child') ? -1 : 1))
}
categories.forEach(button => button.onclick = () => {
  category = button.textContent
  filter()
})
form.onsubmit = event => event.preventDefault()
form.onreset = event => {
  event.preventDefault()
  search.value = ''
  category = 'All'
  filter()
  search.focus()
}
search.oninput = filter
for (const selector of ['.picks','#arrows','form']) one(selector).hidden = false

// Keep the state on the gallery history entry, separately for each visit.
function remember(link) {
  const target = link?.closest('article')?.id || link?.id
  history.replaceState({q:search.value,category,current,y:scrollY,target,
    preview: dialog.open ? preview.dataset.work : null},'')
}
document.addEventListener('click', event => {
  const link = event.target.closest('a')
  if (link) remember(link)
})
window.addEventListener('pagehide', () => remember(document.activeElement.closest('a')))
function restore() {
  const state = history.state
  if (!state) return
  search.value = state.q
  category = state.category
  select(state.current)
  filter()
  if (state.preview && !dialog.open) inspect(document.getElementById(state.preview))
  const target = document.getElementById(state.target)
  if (target) (target.querySelector('a') || target).focus({preventScroll:true})
  scrollTo(0,state.y)
}
select(current)
filter()
window.addEventListener('popstate',restore)
window.addEventListener('pageshow', () => document.fonts.ready.then(restore))
