import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { Keyboard } from '@capacitor/keyboard'
import { ScreenOrientation } from '@capacitor/screen-orientation'

export async function initNative() {
  if (!Capacitor.isNativePlatform()) return
  try {
    await StatusBar.setOverlaysWebView({ overlay: false })
    await StatusBar.setStyle({ style: Style.Dark })
    await StatusBar.setBackgroundColor({ color: '#070707' })
  } catch {
    // статус-бар может быть недоступен в симуляторе
  }
  try {
    await Keyboard.setStyle({ style: 'DARK' })
  } catch {
    // стиль клавиатуры поддерживается не везде
  }
  try {
    await ScreenOrientation.lock({ orientation: 'portrait' })
  } catch {
    // ориентация блокируется только на устройстве
  }
}
