import test from 'node:test'
import assert from 'node:assert/strict'
import {fileUrl, isActive} from '../../features/learn-hub/research/researchApi.js'
import {isPrivateLibraryUrl, safeBookUrl} from '../../features/learn-hub/pages/bookSource.js'

test('research PDFs use authenticated reader transport for both versions', () => {
  const id = 'f'.repeat(32)
  for (const version of ['original','translated']) {
    const url = fileUrl(id, version)
    assert.equal(isPrivateLibraryUrl(url), true)
    assert.equal(safeBookUrl(url), url)
    assert.equal(isPrivateLibraryUrl('https://example.org' + url), false)
  }
  assert.equal(isPrivateLibraryUrl(fileUrl(id, 'path')), false)
})

test('active translations poll until a terminal status', () => {
  for (const s of ['queued','fetching','repairing','reviewing']) assert.equal(isActive(s), true)
  for (const s of ['failed','completed','cancelled']) assert.equal(isActive(s), false)
})
