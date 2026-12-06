import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'

export const metadata = {
  title: 'Privacy Policy — HireNova AI',
  description: 'How we collect, use, and protect your personal and resume data.',
}

export default function PrivacyPage() {
  return (
    <main className="bg-white min-h-screen">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 pt-28 pb-16">
        <h1 className="text-4xl font-black text-slate-900 mb-2">Privacy Policy</h1>
        <p className="text-slate-500 text-sm mb-10">Last updated: 3 May 2026</p>

        <div className="prose prose-slate max-w-none">
          <section className="mb-8">
            <p className="text-slate-700">
              HireNova AI (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;) respects your privacy. This Policy explains what information we collect, how we use it, and your rights regarding your data.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">1. Information We Collect</h2>
            <h3 className="text-lg font-bold text-slate-800 mt-4 mb-2">a) Information You Provide</h3>
            <ul className="list-disc pl-6 space-y-1 text-slate-700">
              <li>Your resume file (PDF, DOCX, TEX or TXT) or pasted resume text, and an optional target role</li>
            </ul>
            <p className="text-slate-700 mt-2">
              <strong>Your resume is read, scored and converted inside your own browser.</strong> It is not stored on our servers. The only exception is the optional &ldquo;Improve with AI&rdquo; button: if you click it, the text of your resume (and any job description you pasted) passes through our server to Google Gemini to be rewritten, and the result is sent back to your browser. We do not store or log it.
            </p>
            <h3 className="text-lg font-bold text-slate-800 mt-4 mb-2">b) Payment Information</h3>
            <p className="text-slate-700">
              Processed directly by Razorpay. We only receive a payment ID and transaction status — <strong>we never see or store your card / UPI credentials</strong>.
            </p>
            <h3 className="text-lg font-bold text-slate-800 mt-4 mb-2">c) Automatic Information</h3>
            <ul className="list-disc pl-6 space-y-1 text-slate-700">
              <li>IP address (for spam / rate-limit protection only)</li>
              <li>Browser type, device type</li>
              <li>Pages viewed and interaction events (anonymised)</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">2. How We Use Your Data</h2>
            <ul className="list-disc pl-6 space-y-2 text-slate-700">
              <li>To calculate your ATS score and create your ATS-friendly resume (on your device).</li>
              <li>To process your payment through Razorpay and respond to support requests.</li>
              <li>To improve our service (aggregated, non-personally-identifiable analytics).</li>
              <li>To prevent fraud and enforce our Terms of Service.</li>
              <li>To comply with legal obligations.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">3. Third-Party Services We Use</h2>
            <p className="text-slate-700 mb-3">We share minimum necessary data with trusted processors:</p>
            <ul className="list-disc pl-6 space-y-2 text-slate-700">
              <li><strong>Razorpay</strong> — payment processing. Your name and email from the resume may be pre-filled in the Razorpay checkout so you don\'t have to type them.</li>
              <li><strong>Cloudflare cdnjs</strong> — serves the open-source libraries that read PDF and Word files in your browser.</li>
              <li><strong>Overleaf</strong> (overleaf.com) — only if you click “Open in Overleaf” after payment: your converted resume is sent to Overleaf to create a project there, under Overleaf&apos;s own privacy policy. Downloading the LaTeX or Word file sends nothing anywhere.</li>
              <li><strong>Google Gemini</strong> (Google&apos;s AI service) — only if you click &ldquo;Improve with AI&rdquo;: the text of your resume and any job description you pasted are sent to Google to rewrite your resume, under Google&apos;s Gemini API terms. We do not store this text.</li>
              <li><strong>Google Analytics / Search Console</strong> — anonymised traffic analytics (if enabled).</li>
            </ul>
            <p className="text-slate-700 mt-3">
              We <strong>never</strong> sell your data to advertisers, recruiters, or third parties.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">4. Data Retention</h2>
            <ul className="list-disc pl-6 space-y-2 text-slate-700">
              <li>Resume files and text: not retained by us — they stay in your browser and are cleared when you close the tab.</li>
              <li>Payment records: kept by Razorpay and in our Razorpay account as required by Indian accounting rules.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">5. Your Rights</h2>
            <p className="text-slate-700 mb-3">You can at any time:</p>
            <ul className="list-disc pl-6 space-y-2 text-slate-700">
              <li><strong>Access</strong> your data — email us and we will export everything we have on you.</li>
              <li><strong>Correct</strong> inaccurate data.</li>
              <li><strong>Delete</strong> your data — subject to legal retention requirements (e.g. we must keep payment records for tax purposes).</li>
              <li><strong>Withdraw consent</strong> — by emailing us.</li>
            </ul>
            <p className="text-slate-700 mt-3">
              Send requests to <a href="mailto:privacy@gethirenova.com" className="text-blue-600 underline">privacy@gethirenova.com</a>. We respond within 30 days.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">6. Data Security</h2>
            <p className="text-slate-700">
              All data is transmitted over HTTPS / TLS. Resume files are never uploaded or stored; resume text leaves your browser only if you choose &ldquo;Improve with AI&rdquo;, and then only to Google Gemini, without being stored. We conduct regular security reviews.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">7. Cookies</h2>
            <p className="text-slate-700">
              We use essential cookies to keep your session active. We do not use tracking or advertising cookies. Third-party analytics (if any) use anonymised first-party cookies.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">8. Children</h2>
            <p className="text-slate-700">
              Our Service is not intended for users under 18 years of age. We do not knowingly collect data from children.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">9. Changes to This Policy</h2>
            <p className="text-slate-700">
              We may update this policy. Material changes will be communicated on this page. Your continued use of the Service constitutes acceptance.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">10. Contact</h2>
            <p className="text-slate-700">
              Privacy questions or requests: <a href="mailto:privacy@gethirenova.com" className="text-blue-600 underline">privacy@gethirenova.com</a>
            </p>
          </section>
        </div>
      </div>
      <Footer />
    </main>
  )
}
