import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { Mail, MessageCircle, Clock, MapPin, Phone, Building2, ArrowRight } from 'lucide-react'

export const metadata = {
  title: 'Contact Us — HireNova AI',
  description: 'Get in touch with the HireNova AI team for support, refunds, or business enquiries.',
}

export default function ContactPage() {
  return (
    <main className="bg-white min-h-screen">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 pt-28 pb-16">
        <h1 className="text-4xl font-black text-slate-900 mb-2">Contact Us</h1>
        <p className="text-slate-500 text-base mb-10">
          We are here to help. Reach us through any of the channels below — we typically respond within 24 hours on business days.
        </p>

        <div className="grid md:grid-cols-2 gap-6 mb-10">
          {/* Email — Support */}
          <div className="bg-white border-2 border-slate-200 hover:border-blue-300 rounded-2xl p-6 transition-all">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <Mail className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg mb-1">Customer Support</h3>
            <p className="text-slate-500 text-sm mb-3">Order questions, status, refunds</p>
            <a href="mailto:support@gethirenova.com" className="text-blue-600 font-semibold hover:underline">
              support@gethirenova.com
            </a>
          </div>

          {/* Email — Privacy */}
          <div className="bg-white border-2 border-slate-200 hover:border-blue-300 rounded-2xl p-6 transition-all">
            <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-4">
              <Mail className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg mb-1">Privacy &amp; Data</h3>
            <p className="text-slate-500 text-sm mb-3">Data access, deletion, or GDPR requests</p>
            <a href="mailto:privacy@gethirenova.com" className="text-blue-600 font-semibold hover:underline">
              privacy@gethirenova.com
            </a>
          </div>

          {/* Email — Business */}
          <div className="bg-white border-2 border-slate-200 hover:border-blue-300 rounded-2xl p-6 transition-all">
            <div className="w-12 h-12 rounded-xl bg-green-50 text-green-600 flex items-center justify-center mb-4">
              <Mail className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg mb-1">Business &amp; Partnerships</h3>
            <p className="text-slate-500 text-sm mb-3">Collaborations, bulk orders, integrations</p>
            <a href="mailto:hello@gethirenova.com" className="text-blue-600 font-semibold hover:underline">
              hello@gethirenova.com
            </a>
          </div>

          {/* WhatsApp */}
          <div className="bg-white border-2 border-slate-200 hover:border-green-300 rounded-2xl p-6 transition-all">
            <div className="w-12 h-12 rounded-xl bg-green-50 text-green-600 flex items-center justify-center mb-4">
              <MessageCircle className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg mb-1">WhatsApp Quick Chat</h3>
            <p className="text-slate-500 text-sm mb-3">Fastest response, Mon–Sat 10am–7pm IST</p>
            <a
              href="https://wa.me/916301408578?text=Hi%20HireNova%20AI%20team%2C%20I%20have%20a%20question%20about%20my%20order."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-green-600 font-semibold hover:underline"
            >
              Chat on WhatsApp <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* Hours + Location */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 grid md:grid-cols-2 gap-6">
          <div className="flex gap-4">
            <div className="w-10 h-10 shrink-0 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 mb-1">Support Hours</h4>
              <p className="text-slate-600 text-sm">
                Monday – Saturday<br />
                10:00 AM – 7:00 PM IST
              </p>
              <p className="text-slate-500 text-xs mt-2">
                Email support available 24/7 — replies within 24 hours.
              </p>
            </div>
          </div>
          <div className="flex gap-4">
            <div className="w-10 h-10 shrink-0 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 mb-1">Registered Office</h4>
              <p className="text-slate-600 text-sm">
                HireNova AI<br />
                Kukatpally, Hyderabad<br />
                Telangana, India &mdash; 500085
              </p>
              <p className="text-slate-500 text-xs mt-2 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" /> +91 63014 08578
              </p>
              <p className="text-slate-500 text-xs mt-1 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" /> GSTIN: 36AAICK1215C1Z2
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 bg-blue-50 border border-blue-200 rounded-2xl p-6 text-center">
          <h3 className="font-bold text-slate-900 mb-2">Paid but your resume didn&apos;t download?</h3>
          <p className="text-slate-600 text-sm">
            Email us your Razorpay payment ID (it starts with <code className="bg-white px-1.5 py-0.5 rounded text-slate-700">pay_</code>) and we&apos;ll sort it out quickly.
          </p>
        </div>
      </div>
      <Footer />
    </main>
  )
}
