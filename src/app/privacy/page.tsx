import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-12">
      <article className="mx-auto max-w-3xl space-y-6 rounded-2xl bg-white p-6 text-gray-700 shadow-lg sm:p-10">
        <Link href="/" className="text-primary-600 font-semibold">Back to Global Link</Link>
        <h1 className="text-3xl font-bold text-gray-900">Privacy Policy</h1>
        <p>Global Link Enterprise processes account, shipment, payment, communication, and support information to provide and protect our services.</p>
        <h2 className="text-xl font-bold text-gray-900">Information use</h2>
        <p>We use information to create shipments, authenticate users, process payments, provide tracking and notifications, prevent fraud, meet legal obligations, and operate customer support.</p>
        <h2 className="text-xl font-bold text-gray-900">Service providers</h2>
        <p>Authorized providers such as payment, carrier, email, SMS, database, and hosting services may process necessary information subject to their security and contractual obligations.</p>
        <h2 className="text-xl font-bold text-gray-900">Choices and security</h2>
        <p>Customers should protect account credentials and use available notification/privacy controls. Security incidents or privacy requests should be directed to the support contact for the deployment.</p>
      </article>
    </main>
  );
}
