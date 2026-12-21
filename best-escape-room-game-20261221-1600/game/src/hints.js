import { tell } from './inventory.js'
import { hours, signature, stars, roman } from './puzzles.js'

const nudges = {
  desk: [
    'Look for repeating shapes in the blue light.',
    'The three glass emblems match the wheels on the writing desk.',
    'Set the desk to moon, star, gear from left to right. Pull the drawer.',
  ],
  clock: [
    'The tallest clock has stopped.',
    'The butterfly key has a square end that fits a clock.',
    'Select the winding key, then click the grandfather clock on the left.',
  ],
  torch: [
    'The clockmaker wrote with light.',
    'Check the tools on the workbench under the safe.',
    'Click the workbench to take the UV torch.',
  ],
  power: [
    'Some of your finds might fit together.',
    'The torch needs a power source.',
    'Click the battery, then the UV torch in your inventory.',
  ],
  painting: [
    'Read the folded note from the clock.',
    'Look for the bridge in the picture above the fire.',
    'Select the powered UV torch, then click the painting.',
  ],
  safe: [
    'Four digits in the moonlit landscape.',
    'The writing above the fire belongs to the wall safe.',
    'Enter ' + signature + ' on the safe and press the check mark.',
  ],
  chain: [
    'The chain has an old-fashioned lock.',
    'The safe contained a door key.',
    'Select the brass key, then click the padlock on the door.',
  ],
  code: [
    'Three little clocks stand watch over the safe.',
    'Read the short hands in order, left to right.',
    'Enter ' + hours.join('') + ' on the door keypad and press the check mark.',
  ],
  gear: [
    'The last mechanism is missing its center.',
    'The writing desk held a clockwork part.',
    'Select the star gear and click the round dial on the door.',
  ],
  dial: [
    'The clockmaker hid a sky chart inside a clock.',
    'Open the folded note. Each constellation points to a Roman numeral.',
    'Align ' + stars.map(star => star.name + ' at ' + roman[star.hour]).join(', ') + '.',
  ],
}

function nextPuzzle(s) {
  if (s.panel === 'dial') return 'dial'
  if (s.panel === 'door' && s.tab === 'code' && !s.code) return 'code'
  if (s.panel === 'door' && s.tab === 'dial' && s.drawer && !s.dial) return s.fitted ? 'dial' : 'gear'
  if (!s.drawer) return 'desk'
  if (!s.wound) return 'clock'
  if (!s.bag.includes('torch')) return 'torch'
  if (!s.powered) return 'power'
  if (!s.revealed) return 'painting'
  if (!s.safe) return 'safe'
  if (!s.chain) return 'chain'
  if (!s.code) return 'code'
  if (!s.fitted) return 'gear'
  if (!s.dial) return 'dial'
}

export function requestHint(s) {
  const puzzle = nextPuzzle(s)
  if (!puzzle) return tell(s, 'The door is ready. Push it open!')
  const wait = Math.ceil(s.hintAt - s.elapsed)
  if (wait > 0) return tell(s, 'Next hint in ' + wait + 's. Hints lower your rank.')
  const step = s.hintSteps[puzzle] || 0
  if (step < 3) {
    s.hints++
    s.hintSteps[puzzle] = step + 1
    s.hintAt = s.elapsed + 25
  }
  s.sounds.push('hint')
  tell(s, 'Hint ' + Math.min(3, step + 1) + '/3   ·   ' + nudges[puzzle][Math.min(2, step)], 'hint', 9)
}
