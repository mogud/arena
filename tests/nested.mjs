import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const bytes = await readFile(new URL('../.lin/tmp/nested.wasm', import.meta.url))
const { instance } = await WebAssembly.instantiate(bytes, {})
const { Actual, Control } = instance.exports
assert.deepEqual([Actual(), Control(), Actual()], [3n, 3n, 3n])
