import { Link } from "react-router-dom";
import { COMPANY, GRACE_DAYS, PRODUCT, TRIAL_DAYS } from "@aeoncare/shared";
import { PolicyPage } from "./PublicLayout.js";

const Email = () => (
  <a href={`mailto:${COMPANY.supportEmail}`} className="font-semibold text-primary hover:underline">
    {COMPANY.supportEmail}
  </a>
);
const WHO = `${COMPANY.legalName}, ${COMPANY.city}, ${COMPANY.state}, ${COMPANY.country}`;

// ---------------------------------------------------------------------------

export function TermsPage() {
  return (
    <PolicyPage
      title="Terms of Service"
      intro={
        <p>
          These terms apply to your use of {PRODUCT.name}, an online rental management service provided by {WHO} ("we", "us"). By creating an account or using the
          service, you agree to them on behalf of yourself and the business you register ("you").
        </p>
      }
    >
      <section>
        <h2>1. Your account</h2>
        <ul>
          <li>You must be at least 18 and able to enter into a contract for your business.</li>
          <li>Keep your login details private. You are responsible for what happens under your account and for the team members you invite and the roles you give them.</li>
          <li>Give accurate information, including your business details and GST number if you add one.</li>
        </ul>
      </section>
      <section>
        <h2>2. Free trial</h2>
        <p>
          New businesses get a free trial of {TRIAL_DAYS} days with every feature. No payment details are needed for the trial. When it ends you can choose a paid plan; if you
          don't, the rules in section 4 apply.
        </p>
      </section>
      <section>
        <h2>3. Plans, prices and payment</h2>
        <ul>
          <li>
            Plans and prices are shown on our <Link to="/pricing" className="font-semibold text-primary hover:underline">pricing page</Link>. All prices are in Indian Rupees
            and include GST at 18%.
          </li>
          <li>Paid plans are subscriptions billed in advance, monthly or yearly, and renew automatically until cancelled.</li>
          <li>Payments are processed by Razorpay. We do not see or store your full card or bank details.</li>
          <li>If you choose a plan during the trial, the first charge is made when the trial ends.</li>
          <li>Plan changes take effect from your next renewal. We may change prices for future periods with at least 30 days' notice by email.</li>
          <li>Each plan has limits on branches and team logins. You can't add more than your plan allows until you upgrade.</li>
        </ul>
      </section>
      <section>
        <h2>4. Late payment, grace period and read-only access</h2>
        <p>
          If a renewal payment fails or a trial or plan ends without a new plan, the service keeps working for {GRACE_DAYS} days. After that your account becomes read-only:
          you and your team can still sign in, view, print and export your data, but can't make changes until a plan is chosen. We do not delete your data because a payment
          was missed.
        </p>
      </section>
      <section>
        <h2>5. Cancellation and refunds</h2>
        <p>
          You can cancel at any time from Settings → Billing &amp; plan. Cancellation takes effect at the end of the period you have paid for. Refunds are covered by our{" "}
          <Link to="/refund-policy" className="font-semibold text-primary hover:underline">Refund &amp; Cancellation policy</Link>.
        </p>
      </section>
      <section>
        <h2>6. Your data</h2>
        <ul>
          <li>
            The data you enter (customers, orders, payments, documents, photos and so on) belongs to you. We use it only to provide the service, as described in our{" "}
            <Link to="/privacy" className="font-semibold text-primary hover:underline">Privacy Policy</Link>.
          </li>
          <li>
            You are responsible for having the right to store your customers' details and documents and for using them lawfully, including under India's Digital Personal
            Data Protection Act, 2023.
          </li>
          <li>You can ask us for an export of your data, or to delete your account and data, by writing to <Email />.</li>
        </ul>
      </section>
      <section>
        <h2>7. Acceptable use</h2>
        <p>You agree not to:</p>
        <ul>
          <li>use the service for anything unlawful, fraudulent or harmful;</li>
          <li>try to access other businesses' data, or test, probe or disrupt the service without our written permission;</li>
          <li>upload malicious files, or content you don't have the right to share;</li>
          <li>resell or copy the service, or use it to build a competing product.</li>
        </ul>
        <p>We may suspend accounts that break these rules, and will tell you why unless the law prevents it.</p>
      </section>
      <section>
        <h2>8. Availability and changes</h2>
        <p>
          We work to keep {PRODUCT.name} available and your data safe, but the service is provided "as is" and may occasionally be unavailable, for example for maintenance.
          We may improve or change features over time; we won't remove a core feature you are paying for without notice.
        </p>
      </section>
      <section>
        <h2>9. Liability</h2>
        <p>
          To the extent the law allows, we are not liable for indirect or consequential losses such as lost profits or business, and our total liability for any claim is
          limited to the fees you paid us in the 3 months before the claim arose. Nothing in these terms limits liability that cannot be limited by law.
        </p>
      </section>
      <section>
        <h2>10. Ending the service</h2>
        <p>
          You may stop using the service at any time. We may end the service for your account with 30 days' notice, or immediately for a serious breach of these terms. If we
          end it without cause, we will refund the unused part of any prepaid period and give you time to export your data.
        </p>
      </section>
      <section>
        <h2>11. Changes to these terms</h2>
        <p>We may update these terms. For important changes we will email account owners at least 15 days before they take effect. The date above shows the latest version.</p>
      </section>
      <section>
        <h2>12. Law and disputes</h2>
        <p>
          These terms are governed by the laws of India. Courts in {COMPANY.jurisdiction} have jurisdiction. Please contact us first at <Email />; most issues can be
          resolved quickly.
        </p>
      </section>
    </PolicyPage>
  );
}

// ---------------------------------------------------------------------------

export function PrivacyPage() {
  return (
    <PolicyPage
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what personal data {WHO} collects through {PRODUCT.name}, why, and the choices you have. We follow India's Digital Personal Data Protection
          Act, 2023.
        </p>
      }
    >
      <section>
        <h2>1. Two kinds of data</h2>
        <ul>
          <li>
            <strong>Account data:</strong> details about you and your team that we need to run your account: names, email addresses, business name, address, phone, GST
            number, logo and billing records.
          </li>
          <li>
            <strong>Business data:</strong> what your business enters about its own customers and operations: customer names, phone numbers, addresses, ID documents,
            signatures, photos, orders and payments. For this data your business decides what is collected and why; we process it on your business's behalf and only to
            provide the service.
          </li>
        </ul>
        <p>If you are a customer of a business that uses {PRODUCT.name}, please contact that business first about your data. We will help them respond.</p>
      </section>
      <section>
        <h2>2. How we use data</h2>
        <ul>
          <li>to provide the service: sign-in, storing and showing your records, receipts, reminders and reports;</li>
          <li>to send service emails such as invitations, password resets, receipts and billing notices;</li>
          <li>to process subscription payments (through Razorpay) and keep billing records required by law;</li>
          <li>to keep the service secure, for example to limit repeated failed sign-ins and investigate misuse;</li>
          <li>to provide support when you contact us.</li>
        </ul>
        <p>We do not sell personal data, use it for advertising, or show ads in the product.</p>
      </section>
      <section>
        <h2>3. Cookies</h2>
        <p>
          We use one essential cookie to keep you signed in. We don't use advertising or tracking cookies. When you pay, Razorpay's payment window may set its own cookies,
          covered by Razorpay's privacy policy.
        </p>
      </section>
      <section>
        <h2>4. Who we share data with</h2>
        <p>Only with service providers that help us run {PRODUCT.name}, under contracts that require them to protect it:</p>
        <ul>
          <li>cloud hosting, database and file storage providers;</li>
          <li>Razorpay, for subscription payments;</li>
          <li>our email provider, to deliver service emails.</li>
        </ul>
        <p>
          We may also disclose data when required by law or to protect the rights and safety of our users. Our providers may store data on servers outside India (for
          example in Singapore), with appropriate safeguards.
        </p>
      </section>
      <section>
        <h2>5. Security</h2>
        <ul>
          <li>All connections use HTTPS. Passwords are stored only as secure one-way hashes.</li>
          <li>Each business's data is kept separate, and files can only be opened by signed-in members of that business.</li>
          <li>Team members see only what their role allows, and changes to payments are recorded in an activity log.</li>
        </ul>
        <p>No system is perfectly secure. If we become aware of a breach affecting your data, we will inform you and the authorities as the law requires.</p>
      </section>
      <section>
        <h2>6. How long we keep data</h2>
        <p>
          We keep your data while your account exists, including while it is read-only after a plan ends, so nothing is lost if you come back. If you ask us to delete your
          account, we delete your business data within 30 days, except billing records we must keep under tax law. Backups are overwritten on a rolling basis.
        </p>
      </section>
      <section>
        <h2>7. Your rights</h2>
        <p>
          You can ask to access, correct or delete your personal data, withdraw consent, or nominate someone to act for you. Most details can be changed directly in the app.
          For anything else, write to <Email />. We reply within 30 days.
        </p>
      </section>
      <section>
        <h2>8. Grievances</h2>
        <p>
          For privacy questions or complaints, contact our grievance officer at <Email /> ({COMPANY.legalName}, {COMPANY.city}, {COMPANY.state}). If you are not satisfied
          with our response, you may approach the Data Protection Board of India.
        </p>
      </section>
      <section>
        <h2>9. Children</h2>
        <p>{PRODUCT.name} is a business tool and is not meant for anyone under 18.</p>
      </section>
      <section>
        <h2>10. Changes</h2>
        <p>We may update this policy and will email account owners about important changes. The date above shows the latest version.</p>
      </section>
    </PolicyPage>
  );
}

// ---------------------------------------------------------------------------

export function RefundPolicyPage() {
  return (
    <PolicyPage
      title="Refund & Cancellation Policy"
      intro={<p>This policy covers subscriptions to {PRODUCT.name}, provided by {WHO}.</p>}
    >
      <section>
        <h2>Free trial</h2>
        <p>
          The {TRIAL_DAYS}-day free trial costs nothing and needs no payment details. If you choose a plan during the trial, you are charged only when the trial ends, and you
          can cancel before then without any charge.
        </p>
      </section>
      <section>
        <h2>Cancelling a subscription</h2>
        <ul>
          <li>Owners can cancel at any time from Settings → Billing &amp; plan, or by emailing <Email /> from the account owner's email address.</li>
          <li>Cancellation stops future renewals. You keep full access until the end of the period you have already paid for; no further charges are made.</li>
          <li>Your data is not deleted when you cancel. The account becomes read-only after the paid period (and a {GRACE_DAYS}-day grace period), so you can still view and export it.</li>
        </ul>
      </section>
      <section>
        <h2>Refunds</h2>
        <ul>
          <li>
            Subscription fees are paid in advance and are <strong>not refundable</strong> for a period that has already started, including partly used months or years.
          </li>
          <li>Downgrading or reducing team logins takes effect from the next renewal and does not create a refund for the current period.</li>
          <li>
            We <strong>will refund in full</strong>: duplicate charges, charges made after you cancelled, and charges for a period in which the service could not be used
            because of a fault on our side.
          </li>
          <li>If we end the service for your account without cause, we refund the unused part of any prepaid period.</li>
        </ul>
      </section>
      <section>
        <h2>How to request a refund</h2>
        <p>
          Email <Email /> within 30 days of the charge with your business name, the account owner's email and the payment date or Razorpay payment ID. We will respond
          within 3 working days. Approved refunds are sent to the original payment method through Razorpay and usually reach your account within 5–7 working days,
          depending on your bank.
        </p>
      </section>
    </PolicyPage>
  );
}

// ---------------------------------------------------------------------------

export function DeliveryPolicyPage() {
  return (
    <PolicyPage title="Service Delivery Policy" intro={<p>{PRODUCT.name} is an online software service. No physical goods are shipped.</p>}>
      <section>
        <h2>How the service is delivered</h2>
        <ul>
          <li>Your account is created instantly when you sign up, and the free trial starts immediately.</li>
          <li>When a subscription payment succeeds, your plan is active straight away (or from the end of your trial, if you chose a plan during it). You will see it in Settings → Billing &amp; plan and receive an email receipt.</li>
          <li>The service is used through a web browser on computer or phone, at the address where you signed up. Nothing needs to be installed.</li>
        </ul>
      </section>
      <section>
        <h2>If something doesn't arrive</h2>
        <p>
          If you were charged but your plan doesn't show as active within 1 hour, or an expected email (invitation, password reset or receipt) doesn't arrive, check your spam
          folder and then write to <Email />. We will resolve it within 1–2 working days.
        </p>
      </section>
    </PolicyPage>
  );
}
