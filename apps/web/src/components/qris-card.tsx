import { Download } from 'lucide-react'
import { useLanguage } from '@/lib/language'
import './qris-card.css'

/** The merchant name every payment app shows after scanning, so payers can check it before paying. */
export const qrisMerchant = 'Charming Store'

/**
 * The QRIS that takes Album Plus payments. On a phone the payer cannot scan their own screen,
 * so the card offers a PNG to save and open from the gallery in any payment app.
 */
export function QrisCard({ amount, note }: { amount?: string; note?: string }) {
  const { say } = useLanguage()
  return (
    <figure className="qris-card">
      <img src="/qris-charming-store.svg" alt={`QRIS ${qrisMerchant}`} width="220" height="220" />
      <figcaption>
        <strong>{qrisMerchant}</strong>
        <span>NMID ID1026571580756</span>
        {amount && <b>{amount}</b>}
        {note && <small>{note}</small>}
      </figcaption>
      <a className="qris-save" href="/qris-charming-store.png" download="qris-charming-store.png">
        <Download size={16} aria-hidden="true" /> {say('Simpan QR', 'Save QR')}
      </a>
    </figure>
  )
}
