import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { ShieldCheck } from 'lucide-react'

export const metadata = {
  title: 'Refund & Cancellation Policy — HireNova AI',
  description: 'Our 100% money-back guarantee, refund conditions, and cancellation terms.',
}

export default function RefundPolicyPage() {
  return (
    <main className="bg-white min-h-screen">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 pt-28 pb-16">
        <h1 className="text-4xl font-black text-slate-900 mb-2">Refund &amp; Cancellation Policy</h1>
        <p className="text-slate-500 text-sm mb-10">Last updated: 3 May 2026</p>

        <div className="prose prose-slate max-w-none">
          <section className="mb-10">
            <div className="bg-green-50 border-2 border-green-200 rounded-2xl p-6 mb-8">
              <h2 className="text-2xl font-bold text-green-800 mb-3 mt-0 flex items-center gap-2"><ShieldCheck className="w-7 h-7" /> 100% Money-Back Guarantee</h2>
              <p className="text-slate-700 mb-0">
                At HireNova AI we stand behind our work. If you do not receive any interview call within 30 days of downloading your ATS-friendly resume, we will refund your full payment — no questions asked.
              </p>
            </div>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">1. When You Are Eligible for a Refund</h2>
            <ul className="list-disc pl-6 space-y-2 text-slate-700">
              <li><strong>Download failed:</strong> Your payment succeeded but the ATS-friendly resume did not download and we cannot resolve it within 48 hours of you contacting us.</li>
              <li><strong>Quality concerns:</strong> The delivered resume has obvious errors (factual, grammatical, formatting) and we are unable to fix them after one revision request.</li>
              <li><strong>No interview calls:</strong> You apply to at least 15 relevant jobs using our resume within 30 days and receive zero interview callbacks (proof may be requested).</li>
              <li><strong>Technical failure:</strong> Payment was deducted but you did not receive your resume (share your Razorpay payment ID with us).</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">2. When Refunds Are Not Available</h2>
            <ul className="list-disc pl-6 space-y-2 text-slate-700">
              <li>You have already downloaded the ATS-friendly resume and more than 7 days have passed.</li>
              <li>You submitted incomplete or false information (e.g. fake resume text, placeholder email).</li>
              <li>Change of mind after the resume has been successfully generated and delivered.</li>
              <li>The order was purchased using a discount / promotional code that explicitly states &ldquo;non-refundable&rdquo;.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">3. How to Request a Refund</h2>
            <p className="text-slate-700 mb-4">Send an email to <a href="mailto:support@gethirenova.com" className="text-blue-600 underline">support@gethirenova.com</a> with:</p>
            <ul className="list-disc pl-6 space-y-2 text-slate-700">
              <li>Your Order ID (starts with an 8-character code)</li>
              <li>Email used during purchase</li>
              <li>Reason for refund request</li>
              <li>Any supporting screenshots / evidence</li>
            </ul>
            <p className="text-slate-700 mt-4">We will respond within <strong>2 business days</strong>.</p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">4. Refund Processing Time</h2>
            <p className="text-slate-700 mb-3">
              Once approved, refunds are processed to your original payment method via Razorpay within <strong>5&ndash;7 business days</strong>. The exact time may vary based on your bank / card provider:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-slate-700">
              <li>UPI / Wallet: 1&ndash;3 business days</li>
              <li>Debit / Credit Card: 5&ndash;7 business days</li>
              <li>Net Banking: 3&ndash;5 business days</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">5. Cancellation</h2>
            <p className="text-slate-700">
              Your ATS-friendly resume is delivered instantly after payment, so orders cannot be cancelled once paid. Refund requests are handled under the conditions in Section 1.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">6. Contact</h2>
            <p className="text-slate-700">
              For any refund or cancellation questions, reach us at <a href="mailto:support@gethirenova.com" className="text-blue-600 underline">support@gethirenova.com</a>. We reply within 24 hours on business days.
            </p>
          </section>
        </div>
      </div>
      <Footer />
    </main>
  )
}
