import Link from "next/link";

export default function RefundPage() {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-12">
      <article className="mx-auto max-w-3xl space-y-6 rounded-2xl bg-white p-6 text-gray-700 shadow-lg sm:p-10">
        <Link href="/" className="text-primary-600 font-semibold">Back to Global Link</Link>
        <h1 className="text-3xl font-bold text-gray-900">Refund Policy</h1>
        <p>Refund eligibility depends on shipment status, carrier charges, cancellation timing, service terms, and provider rules.</p>
        <h2 className="text-xl font-bold text-gray-900">Requesting a refund</h2>
        <p>Submit a refund request with the shipment or payment reference and reason. Completed carrier services, third-party charges, taxes, duties, and non-refundable fees may not be refundable.</p>
        <h2 className="text-xl font-bold text-gray-900">Review and timing</h2>
        <p>Requests are reviewed against payment and shipment records. Approved refunds are sent through the original payment method when supported; carrier or bank timing can affect posting.</p>
        <h2 className="text-xl font-bold text-gray-900">Disputes</h2>
        <p>Customers may submit supporting evidence through support or the claims process for a review.</p>
      </article>
    </main>
  );
}
