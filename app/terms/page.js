import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'

export const metadata = {
  title: 'Terms of Service — HireNova AI',
  description: 'The terms and conditions governing your use of HireNova AI services.',
}

export default function TermsPage() {
  return (
    <main className="bg-white min-h-screen">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 pt-28 pb-16">
        <h1 className="text-4xl font-black text-slate-900 mb-2">Terms of Service</h1>
        <p className="text-slate-500 text-sm mb-10">Last updated: 3 May 2026</p>

        <div className="prose prose-slate max-w-none">
          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">1. Agreement to Terms</h2>
            <p className="text-slate-700">
              By accessing or using <strong>HireNova AI</strong> (the &ldquo;Service&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) operated at <a href="https://gethirenova.com" className="text-blue-600 underline">gethirenova.com</a>, you agree to be bound by these Terms of Service. If you do not agree, please do not use the Service.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">2. Description of Service</h2>
            <p className="text-slate-700 mb-3">
              HireNova AI is an online resume tool. The service provides:
            </p>
            <ul className="list-disc pl-6 space-y-1 text-slate-700">
              <li>A free ATS score with recommendations for your resume</li>
              <li>A paid conversion of your resume into an ATS-friendly format, downloaded instantly as a LaTeX (.tex) file and a Word (.docx) file after successful payment</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">3. User Eligibility</h2>
            <p className="text-slate-700">
              You must be at least 18 years of age (or the age of majority in your jurisdiction) to use this Service. By creating an order, you represent that you meet this requirement.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">4. Pricing &amp; Payment</h2>
            <ul className="list-disc pl-6 space-y-2 text-slate-700">
              <li>All prices are listed in Indian Rupees (INR) and inclusive of applicable taxes.</li>
              <li>Payments are processed via Razorpay, a PCI-DSS compliant payment gateway.</li>
              <li>We do not store your card / UPI credentials.</li>
              <li>Current plans: Basic ₹49, Plus ₹99, Premium ₹299 (subject to change — locked at time of purchase).</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">5. Your Responsibilities</h2>
            <ul className="list-disc pl-6 space-y-2 text-slate-700">
              <li>Provide accurate and truthful resume content. We cannot verify your work experience — you are solely responsible for the factual accuracy of the information you submit.</li>
              <li>Do not submit confidential, copyrighted, or third-party protected material.</li>
              <li>Do not use the Service for illegal, fraudulent, or misleading purposes (e.g. resume fraud for visa applications).</li>
              <li>One purchase = one person. Sharing orders across multiple candidates is not allowed.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">6. Intellectual Property</h2>
            <p className="text-slate-700">
              The ATS-friendly resume you download is yours to use freely for personal job-hunting purposes. However, the underlying HireNova AI platform, brand and technology remain the exclusive property of HireNova AI.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">7. AI Disclaimer</h2>
            <p className="text-slate-700">
              The Service uses Large Language Models. While we strive for high quality, we cannot guarantee:
            </p>
            <ul className="list-disc pl-6 space-y-1 text-slate-700">
              <li>That you will receive job offers or interview calls.</li>
              <li>That the AI output will be free of errors or omissions.</li>
              <li>That the Service will always be available without interruption.</li>
            </ul>
            <p className="text-slate-700 mt-3">
              <strong>We strongly recommend reviewing the AI output carefully before using it for real job applications.</strong>
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">8. Limitation of Liability</h2>
            <p className="text-slate-700">
              To the maximum extent permitted by law, HireNova AI is not liable for any indirect, incidental, consequential, or punitive damages arising from your use of the Service — including but not limited to loss of job opportunities, reputational harm, or missed deadlines. Our total liability in any case is limited to the amount you paid us in the 12 months preceding the claim.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">9. Refunds</h2>
            <p className="text-slate-700">
              Refunds are governed by our <a href="/refund-policy" className="text-blue-600 underline">Refund &amp; Cancellation Policy</a>.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">10. Termination</h2>
            <p className="text-slate-700">
              We reserve the right to suspend or terminate your access if you violate these terms, abuse the Service, or attempt to defraud us or our payment processor.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">11. Governing Law</h2>
            <p className="text-slate-700">
              These Terms are governed by the laws of India. Any dispute shall be subject to the exclusive jurisdiction of the courts at <strong>Hyderabad, Telangana</strong>.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">12. Changes to Terms</h2>
            <p className="text-slate-700">
              We may revise these Terms at any time. Material changes will be communicated on this page. Continued use after changes constitutes acceptance.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">13. Contact</h2>
            <p className="text-slate-700">
              Questions about these Terms? Email <a href="mailto:support@gethirenova.com" className="text-blue-600 underline">support@gethirenova.com</a>.
            </p>
          </section>
        </div>
      </div>
      <Footer />
    </main>
  )
}
