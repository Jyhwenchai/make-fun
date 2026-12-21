// Item order follows discovery. Installed components remain as checked records,
// except for the battery which becomes part of the torch.
export const items = {
  winding: { name: 'Winding Key', sprite: 0 },
  gear: { name: 'Star Gear', sprite: 1 },
  battery: { name: 'Battery', sprite: 2 },
  note: { name: 'Folded Note', sprite: 3 },
  torch: { name: 'UV Torch', sprite: 4 },
  brass: { name: 'Brass Key', sprite: 5 },
}

export function used(s, item) {
  return (item === 'winding' && s.wound) || (item === 'gear' && s.fitted)
    || (item === 'brass' && s.chain)
}

export function collect(s, source, ...loot) {
  s.selected = null
  for (const [index, item] of loot.entries()) {
    if (s.bag.includes(item)) continue
    s.bag.push(item)
    s.flights.push({ item, source, start: s.time + 0.19 * index })
  }
  s.sounds.push('pickup')
}

export function tell(s, message, type = 'info', duration = 3.2) {
  s.notice = { message, type, until: s.time + duration }
}

export function selectItem(s, item) {
  if (!s.bag.includes(item)) return
  if (item === 'note') {
    s.selected = null
    s.read = true
    s.overlay = 'note'
    s.sounds.push('paper')
    return
  }
  if (used(s, item)) {
    const places = { winding: 'The clock is running.', brass: 'The chain has dropped.', gear: 'The gear is on the door.' }
    tell(s, places[item])
    return
  }
  const pair = [s.selected, item]
  if (pair.includes('torch') && pair.includes('battery')) {
    s.powered = true
    s.bag.splice(s.bag.indexOf('battery'), 1)
    s.selected = 'torch'
    s.sounds.push('metal', 'uv')
    tell(s, 'The torch glows violet. What did the clockmaker hide?', 'success')
  } else {
    s.selected = item === s.selected ? null : item
    s.sounds.push('click')
    if (s.selected === 'torch' && !s.powered) tell(s, 'An empty battery slot in the handle.')
    if (s.selected === 'battery') tell(s, 'Select another item to power it.')
  }
}
