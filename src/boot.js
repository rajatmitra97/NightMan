// Runs before any other module (imported first in main.jsx), so a save
// made before the rebrand is under the new key before the store hydrates.
import { moveLegacyKeys } from './lib/legacyKeys'

moveLegacyKeys()
