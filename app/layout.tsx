import type { Metadata }  from 'next'
import { ClerkProvider }  from '@clerk/nextjs'
import { Geist, Geist_Mono } from 'next/font/google'
import { auth }           from '@clerk/nextjs/server'
import Sidebar            from '@/components/Sidebar'
import './globals.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'ReqFlow — Approval System',
  description: 'Office requisition and approval management',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const { userId } = await auth()
  const isSignedIn = !!userId

  return (
    <ClerkProvider>
      <html lang="en">
        <body className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[#0a0a0f]`}>
          {isSignedIn ? (
            // Authenticated layout: sidebar + scrollable main content
            <div className="flex min-h-screen">
              <Sidebar />
              {/* Main content — offset on mobile for the hamburger button */}
              <main className="flex-1 min-w-0 lg:pl-0 pt-0">
                {/* Mobile top padding so content doesn't sit under the hamburger */}
                <div className="lg:hidden h-14" />
                {children}
              </main>
            </div>
          ) : (
            // Unauthenticated layout: full-width, no sidebar (sign-in / sign-up pages)
            <main className="min-h-screen">
              {children}
            </main>
          )}
        </body>
      </html>
    </ClerkProvider>
  )
}