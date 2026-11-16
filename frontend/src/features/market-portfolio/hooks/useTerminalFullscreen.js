import { useCallback, useEffect, useRef, useState } from 'react'

export function useTerminalFullscreen() {
  const [isTabFullscreen, setIsTabFullscreen] = useState(false)
  const commandInputRef = useRef(null)

  const toggleTabFullscreen = useCallback(() => {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      const elem = document.documentElement
      if (elem?.requestFullscreen) {
        elem.requestFullscreen().catch(() => setIsTabFullscreen((v) => !v))
      } else if (elem?.webkitRequestFullscreen) {
        elem.webkitRequestFullscreen()
      } else {
        setIsTabFullscreen((v) => !v)
      }
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => setIsTabFullscreen(false))
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen()
    } else {
      setIsTabFullscreen(false)
    }
  }, [])

  useEffect(() => {
    const handleFsChange = () => {
      setIsTabFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement))
    }
    document.addEventListener('fullscreenchange', handleFsChange)
    document.addEventListener('webkitfullscreenchange', handleFsChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange)
      document.removeEventListener('webkitfullscreenchange', handleFsChange)
    }
  }, [])

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        commandInputRef.current?.focus()
      }
      if (event.key === 'Escape' && isTabFullscreen) {
        if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
        setIsTabFullscreen(false)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [isTabFullscreen])

  return { isTabFullscreen, toggleTabFullscreen, commandInputRef }
}

