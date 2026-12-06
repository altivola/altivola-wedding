import { describe, expect, it } from 'vitest'
import { newInvitation } from '../src/invitation-model.ts'
import { invitationShareMeta, shareMetaTags } from '../src/share-meta.ts'

const origin = 'https://wedding.example'

describe('invitation link preview', () => {
  it('names the couple, the first dated event and falls back to the theme picture', () => {
    const doc = newInvitation({ theme: 'monogram', lang: 'id', bride: 'Chelsea', groom: 'Shaun' })
    doc.events = [
      {
        id: 'a',
        title: 'Akad',
        date: '',
        start: '',
        end: '',
        untilDone: false,
        tz: 'Asia/Jakarta',
        venue: '',
        address: '',
        maps: '',
      },
      {
        id: 'b',
        title: 'Resepsi',
        date: '2027-02-14',
        start: '',
        end: '',
        untilDone: false,
        tz: 'Asia/Jakarta',
        venue: 'Gedung Sate',
        address: '',
        maps: '',
      },
    ]
    const meta = invitationShareMeta(doc, { origin, slug: 'chelsea-shaun' })
    expect(meta.title).toBe('Chelsea & Shaun · Undangan pernikahan')
    expect(meta.description).toContain('14 Februari 2027')
    expect(meta.description).toContain('Gedung Sate')
    expect(meta.image).toBe(`${origin}/og/monogram.jpg`)
    expect(meta.url).toBe(`${origin}/u/chelsea-shaun`)
  })

  it('greets the guest from a personal link and prefers the cover photo', () => {
    const doc = newInvitation({ theme: 'zamrud', lang: 'en', bride: 'Chelsea', groom: 'Shaun' })
    const photo = '0b6f2f4e-8f43-4c55-9d43-3c1b2a7e9a10'
    doc.values['cover.photo'] = photo
    const meta = invitationShareMeta(doc, { origin, slug: 'cs', guest: 'Budi' })
    expect(meta.title).toBe("For Budi: Chelsea & Shaun's wedding invitation")
    expect(meta.image).toBe(`${origin}/api/m/${photo}`)
  })

  it('escapes what a creator or a link typed', () => {
    const doc = newInvitation({ theme: 'zamrud', lang: 'id', bride: 'A"><script>', groom: 'B' })
    const html = shareMetaTags(invitationShareMeta(doc, { origin, slug: 'ab', guest: '<b>' }))
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<b>')
    expect(html).toContain('&quot;&gt;&lt;script&gt;')
  })
})
