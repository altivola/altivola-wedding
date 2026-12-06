import { describe, expect, it } from 'vitest'
import { publishProblems, sampleInvitation, sections } from '../src/invitation-model'
import { inEnglish } from '../src/studio-english'

// Same word in both languages.
const sameInBoth = new Set(['Photobooth'])

describe('studio english', () => {
  it('translates every section label and hint', () => {
    for (const section of sections) {
      if (!sameInBoth.has(section.label)) expect(inEnglish(section.label), section.label).not.toBe(section.label)
      if (section.hint) expect(inEnglish(section.hint), section.hint).not.toBe(section.hint)
    }
  })

  it('translates every field label', () => {
    const allowed = new Set(['Kicker', 'Instagram'])
    for (const section of sections)
      for (const field of section.fields)
        if (!allowed.has(field.label)) expect(inEnglish(field.label), field.label).not.toBe(field.label)
  })

  it('translates the publish problems', () => {
    const doc = { ...sampleInvitation('telaga-malam'), names: { bride: '', groom: '' }, events: [] }
    for (const problem of publishProblems(doc)) expect(inEnglish(problem)).not.toBe(problem)
  })

  it('returns unknown text as it is', () => {
    expect(inEnglish('teks yang tidak ada')).toBe('teks yang tidak ada')
  })
})
