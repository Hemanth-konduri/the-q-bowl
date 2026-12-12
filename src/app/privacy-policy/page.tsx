import type { Metadata } from "next";
import { LegalPolicyShell } from "@/components/legal/LegalPolicyShell";

export const metadata: Metadata = {
  title: "Privacy Policy | The Q Bowl",
  description:
    "Learn how The Q Bowl collects, uses, stores, and protects your personal, location, and payment information.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPolicyShell
      activePolicy="privacy"
      title="Privacy Policy"
      subtitle="Your privacy matters to us. This Privacy Policy explains how The Q Bowl Kitchen collects, uses, protects, and handles your information when you use our website, mobile app, meal ordering, and subscription services."
      lastUpdated="December 12, 2026"
    >
      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          1. Information We Collect
        </h2>
        <p>
          When you register, browse our menu, place an order, or subscribe to a meal plan on The Q Bowl, we may collect:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 font-medium">
          <li>
            <strong>Account &amp; Profile Details:</strong> Your name, email address, phone number, dietary preferences, and optional profile photo.
          </li>
          <li>
            <strong>Delivery &amp; Location Details:</strong> Saved delivery addresses, landmarks, pincodes, and map pin coordinates (latitude/longitude) used to verify delivery zone eligibility and dispatch riders accurately.
          </li>
          <li>
            <strong>Verification Information:</strong> Where applicable for campus or identity-verified accounts, submitted verification documents are stored securely and reviewed solely for account approval.
          </li>
          <li>
            <strong>Order &amp; Subscription Records:</strong> Dishes ordered, portion sizes, bowl customizations, add-ons, delivery schedules, feedback, and support complaints.
          </li>
          <li>
            <strong>Technical &amp; Session Data:</strong> Essential authentication cookies, local cart preferences, and device/browser metadata required to keep your session and cart working smoothly.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          2. How We Use Your Information
        </h2>
        <ul className="list-disc pl-5 space-y-1.5 font-medium">
          <li>Preparing your customized meals, protein bowls, and scheduled subscription deliveries accurately.</li>
          <li>Validating delivery radius coverage and coordinating live order tracking and QR delivery verification with our delivery partners.</li>
          <li>Processing payments, generating tax invoices/receipts, and issuing eligible refunds.</li>
          <li>Sending order status updates, OTP verification emails, and menu notifications (only according to your notification preferences).</li>
          <li>Resolving customer complaints, quality checks, and preventing fraud or unauthorized account access.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          3. Payment Security
        </h2>
        <p className="font-medium">
          Online payments (UPI, Credit/Debit Cards, NetBanking) are processed securely through{" "}
          <strong>Razorpay</strong>, a PCI-DSS compliant payment gateway. The Q Bowl does{" "}
          <strong>not</strong> store your full card number, CVV, bank login credentials, or UPI PIN on our servers. We store only transaction references, payment status, and order billing records needed for receipts and refunds.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          4. Sharing of Information
        </h2>
        <p className="font-medium">
          We never sell or rent your personal data to third parties. We share only the minimum required information with:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 font-medium">
          <li>
            <strong>Assigned Delivery Partners:</strong> Recipient name, phone number, delivery address/map pin, and order summary solely to complete delivery.
          </li>
          <li>
            <strong>Payment &amp; Infrastructure Providers:</strong> Razorpay for payment processing, and secure cloud database/email providers for order alerts and OTP delivery.
          </li>
          <li>
            <strong>Legal Authorities:</strong> When required by applicable Indian law, regulation, or valid legal process.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          5. Cookies &amp; Local Storage
        </h2>
        <p className="font-medium">
          We use strictly necessary HTTP-only session cookies for secure sign-in and browser local storage to remember your active cart items, customizations, and sidebar preferences. You can clear browser storage at any time, though doing so may sign you out or clear an unsubmitted cart.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          6. Data Retention &amp; Your Rights
        </h2>
        <p className="font-medium">
          We retain your account, order, and billing records for as long as your account is active or as required for tax, food safety, and accounting compliance. You can update your profile, saved addresses, and notification preferences directly in your{" "}
          <strong>Customer Dashboard → Settings</strong>, or contact us at{" "}
          <a href="mailto:support@theqbowl.com" className="underline font-bold">
            support@theqbowl.com
          </a>{" "}
          to request data correction or account deletion.
        </p>
      </section>
    </LegalPolicyShell>
  );
}
