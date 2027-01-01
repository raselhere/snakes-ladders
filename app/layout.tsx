import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, DM_Sans } from 'next/font/google'
import './globals.css'

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-bricolage',
  display: 'swap',
})

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'Snakes & Ladders — roll, climb, dodge',
    template: '%s · Snakes & Ladders',
  },
  description:
    'A cozy, modern Snakes & Ladders for 2–4 players. Open a private online room with a 6-character code, or pass one device around the table. No sign-up needed.',
  applicationName: 'Snakes & Ladders',
  generator: 'v0.app',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  themeColor: '#efe6d4',
}

// Applies the saved board theme before first paint so there is no flash of the default.
const themeBootScript = `(function(){try{var raw=localStorage.getItem('snakes-ladders:settings');if(raw){var s=JSON.parse(raw);if(s&&(s.theme==='neon'||s.theme==='wood'||s.theme==='daylight')){document.documentElement.dataset.theme=s.theme}}}catch(e){}})()`

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`bg-background ${bricolage.variable} ${dmSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
