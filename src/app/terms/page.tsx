import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 px-4 py-12">
      <article className="mx-auto max-w-3xl space-y-6 rounded-2xl bg-white dark:bg-gray-900 p-6 text-gray-700 dark:text-gray-200 shadow-lg sm:p-10">
        <Link href="/" className="text-primary-600 dark:text-primary-300 font-semibold">Back to Global Link</Link>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Shipping Terms</h1>
        <p>These terms govern use of Global Link Enterprise shipping services and the customer portal.</p>
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Shipments</h2>
        <p>Customers must provide accurate sender, recipient, package, customs, and declared-value information. Restricted, prohibited, or inaccurately described shipments may be refused or delayed.</p>
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Pricing and payment</h2>
        <p>Quotes are estimates until confirmed. Taxes, duties, carrier fees, insurance, address corrections, and other applicable charges may apply and are shown or disclosed before payment when available.</p>
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Tracking and delivery</h2>
        <p>Tracking information depends on carrier updates and may not be real-time. Delivery estimates are not guaranteed unless explicitly stated by the selected service.</p>
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Claims</h2>
        <p>Claims must be submitted promptly through the shipment or support process and include relevant shipment and evidence details.</p>
      </article>
    </main>
  );
}
