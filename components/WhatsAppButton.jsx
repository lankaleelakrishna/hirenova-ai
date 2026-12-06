'use client'

/**
 * Floating WhatsApp button — fixed bottom-right
 * Update WHATSAPP_NUMBER below with your real number (digits only, no +).
 * Format: country code + number, e.g. 919876543210 for +91 98765 43210
 */

const WHATSAPP_NUMBER = '916301408578' // +91 63014 08578
const PREFILL_MESSAGE = "Hi! I'd like to know more about HireNova AI."

export default function WhatsAppButton() {
  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(PREFILL_MESSAGE)}`
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-50 flex items-center justify-center w-14 h-14 rounded-full bg-[#25D366] hover:bg-[#1ebe5a] shadow-2xl shadow-green-500/30 hover:scale-110 transition-all duration-200 group"
    >
      {/* WhatsApp SVG icon (white) */}
      <svg viewBox="0 0 32 32" className="w-7 h-7 fill-white" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M19.11 17.205c-.372 0-1.088 1.39-1.518 1.39a.63.63 0 0 1-.315-.1c-.802-.402-1.504-.817-2.163-1.447-.545-.516-1.146-1.29-1.46-1.963a.426.426 0 0 1-.073-.215c0-.33.99-.945.99-1.49 0-.143-.73-2.09-.832-2.335-.143-.372-.214-.487-.6-.487-.187 0-.36-.043-.53-.043-.302 0-.53.115-.745.315-.688.645-1.032 1.318-1.06 2.264v.114c-.015.99.472 1.977 1.017 2.78 1.23 1.82 2.506 3.41 4.554 4.34.616.287 2.035.787 2.682.787.32 0 .82-.06 1.118-.07.46-.16 1.075-.516 1.318-.95.142-.36.27-.802.27-1.218 0-.45-.057-.74-.327-.945-.32-.244-.58-.36-.93-.487zm-2.985 7.2c-1.56 0-2.96-.43-4.205-1.146l-2.97 1.146.95-2.85a8.39 8.39 0 0 1-1.5-4.85 8.43 8.43 0 0 1 7.725-8.421h.001c4.626 0 8.404 3.78 8.404 8.42 0 4.642-3.778 8.422-8.405 8.422zm.014-18.358c-5.49 0-9.95 4.46-9.95 9.95 0 1.832.5 3.62 1.444 5.18L5 28l6.45-1.84a9.86 9.86 0 0 0 4.66 1.18h.005c5.49 0 9.95-4.46 9.95-9.95s-4.46-9.94-9.92-9.94z"/>
      </svg>
      {/* Tooltip */}
      <span className="hidden md:block absolute right-full mr-3 top-1/2 -translate-y-1/2 bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
        Chat with us
        <span className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-2 bg-slate-900 rotate-45"></span>
      </span>
      {/* Pulse ring */}
      <span className="absolute inset-0 rounded-full bg-[#25D366] opacity-50 animate-ping pointer-events-none" style={{ animationDuration: '2s' }}></span>
    </a>
  )
}
