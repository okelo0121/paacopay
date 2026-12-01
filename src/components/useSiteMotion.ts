import { useEffect } from 'react'

export default function useSiteMotion() {
  useEffect(() => {
    const canvas = document.getElementById('hero-network-canvas')
    const context = canvas instanceof HTMLCanvasElement ? canvas.getContext('2d') : null
    let animationFrame = 0
    let width = 0
    let height = 0
    let particles: Array<{
      x: number
      y: number
      vx: number
      vy: number
      radius: number
      isCoral: boolean
    }> = []
    const mouse = { x: -1000, y: -1000 }

    const resizeCanvas = () => {
      if (!canvas || !(canvas instanceof HTMLCanvasElement) || !canvas.parentElement) return
      const rect = canvas.parentElement.getBoundingClientRect()
      width = canvas.width = rect.width
      height = canvas.height = rect.height
      const count = Math.min(40, Math.floor((width * height) / 26000))
      particles = Array.from({ length: count }, (_, index) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        radius: index % 3 === 0 ? 2.8 : 1.8,
        isCoral: index % 3 !== 0,
      }))
    }

    const trackMouse = (event: MouseEvent) => {
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      mouse.x = event.clientX - rect.left
      mouse.y = event.clientY - rect.top
    }

    const animateCanvas = () => {
      if (!context) return
      context.clearRect(0, 0, width, height)
      particles.forEach((particle, index) => {
        particle.x += particle.vx
        particle.y += particle.vy
        if (particle.x < 0 || particle.x > width) particle.vx *= -1
        if (particle.y < 0 || particle.y > height) particle.vy *= -1

        for (let nextIndex = index + 1; nextIndex < particles.length; nextIndex += 1) {
          const next = particles[nextIndex]
          const distance = Math.hypot(particle.x - next.x, particle.y - next.y)
          if (distance < 155) {
            context.beginPath()
            context.strokeStyle = `rgba(242, 56, 58, ${(1 - distance / 155) * 0.14})`
            context.lineWidth = 1
            context.moveTo(particle.x, particle.y)
            context.lineTo(next.x, next.y)
            context.stroke()
          }
        }

        const mouseDistance = Math.hypot(particle.x - mouse.x, particle.y - mouse.y)
        if (mouseDistance < 190) {
          context.beginPath()
          context.strokeStyle = `rgba(242, 56, 58, ${(1 - mouseDistance / 190) * 0.28})`
          context.lineWidth = 1.2
          context.moveTo(particle.x, particle.y)
          context.lineTo(mouse.x, mouse.y)
          context.stroke()
        }

        context.beginPath()
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
        context.fillStyle = particle.isCoral
          ? 'rgba(242, 56, 58, 0.45)'
          : 'rgba(35, 31, 32, 0.18)'
        context.fill()
      })
      animationFrame = window.requestAnimationFrame(animateCanvas)
    }

    resizeCanvas()
    if (context) animationFrame = window.requestAnimationFrame(animateCanvas)
    window.addEventListener('mousemove', trackMouse)
    window.addEventListener('resize', resizeCanvas)

    const cardMoveHandlers = new Map<HTMLElement, (event: MouseEvent) => void>()
    document.querySelectorAll<HTMLElement>('.spotlight-card').forEach((card) => {
      const handler = (event: MouseEvent) => {
        const rect = card.getBoundingClientRect()
        card.style.setProperty('--mouse-x', `${event.clientX - rect.left}px`)
        card.style.setProperty('--mouse-y', `${event.clientY - rect.top}px`)
      }
      card.addEventListener('mousemove', handler)
      cardMoveHandlers.set(card, handler)
    })

    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.classList.add('is-visible')
      })
    }, { threshold: 0.12 })
    document.querySelectorAll('.reveal-up').forEach((element) => revealObserver.observe(element))

    const updateStickyOffsets = () => {
      const sheets = document.querySelectorAll<HTMLElement>('.oval-sheet-sticky')
      const viewportHeight = window.innerHeight
      const headerHeight = document.getElementById('main-header')?.offsetHeight ?? 80
      const availableHeight = viewportHeight - headerHeight
      sheets.forEach((sheet) => {
        const sheetHeight = sheet.offsetHeight
        const top = sheetHeight > availableHeight
          ? viewportHeight - sheetHeight
          : headerHeight
        sheet.style.setProperty('--sticky-top', `${top}px`)
      })
    }

    let resizeFrame = 0
    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame)
      resizeFrame = requestAnimationFrame(updateStickyOffsets)
    })
    document.querySelectorAll('.oval-sheet-sticky').forEach((sheet) => resizeObserver.observe(sheet))
    window.addEventListener('resize', updateStickyOffsets)
    updateStickyOffsets()

    return () => {
      cancelAnimationFrame(animationFrame)
      cancelAnimationFrame(resizeFrame)
      window.removeEventListener('mousemove', trackMouse)
      window.removeEventListener('resize', resizeCanvas)
      window.removeEventListener('resize', updateStickyOffsets)
      cardMoveHandlers.forEach((handler, card) => card.removeEventListener('mousemove', handler))
      revealObserver.disconnect()
      resizeObserver.disconnect()
    }
  }, [])
}
