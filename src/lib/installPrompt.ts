export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferredPrompt: InstallPromptEvent | null = null
let installed = false
let version = 0
let initialized = false
const listeners = new Set<() => void>()

function emit(): void {
  version += 1
  for (const listener of listeners) listener()
}

/**
 * Chrome dispara `beforeinstallprompt` una sola vez y puede hacerlo antes de
 * que se monte Ajustes. Lo capturamos al arrancar para no perderlo.
 */
export function initInstallPrompt(): void {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event as InstallPromptEvent
    installed = false
    emit()
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    installed = true
    emit()
  })
}

export function subscribeInstallPrompt(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getInstallVersion(): number {
  return version
}

export function canInstall(): boolean {
  return deferredPrompt !== null
}

export function wasInstalled(): boolean {
  return installed
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    navigatorWithStandalone.standalone === true
  )
}

export async function promptInstall(): Promise<
  'accepted' | 'dismissed' | 'unavailable'
> {
  if (!deferredPrompt) return 'unavailable'
  const event = deferredPrompt
  await event.prompt()
  const choice = await event.userChoice
  if (choice.outcome === 'accepted') {
    deferredPrompt = null
    installed = true
    emit()
  }
  return choice.outcome
}
