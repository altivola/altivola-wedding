// A single short message at the bottom of the screen.
let timer: number | undefined

export function toast(message: string, duration = 2600) {
  document.querySelector('.hb-toast')?.remove()
  window.clearTimeout(timer)
  const element = document.createElement('div')
  element.className = 'hb-toast'
  element.setAttribute('role', 'status')
  element.textContent = message
  document.body.append(element)
  timer = window.setTimeout(() => element.remove(), duration)
}

// The page language (set on <html> by the root layout) picks the wording when the caller gives none.
const english = () => document.documentElement.lang === 'en'

export async function copyText(text: string, message = english() ? 'Copied' : 'Disalin') {
  try {
    await navigator.clipboard.writeText(text)
    toast(message)
  } catch {
    window.prompt(english() ? 'Copy this text' : 'Salin teks ini', text)
  }
}
