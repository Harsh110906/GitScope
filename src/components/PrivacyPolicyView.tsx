import React from 'react';
import { Shield, Lock } from 'lucide-react';

export const PrivacyPolicyView: React.FC = () => {
  return (
    <div className="max-w-[800px] mx-auto px-4 sm:px-6 py-12 md:py-16 space-y-8">
      <div className="space-y-3">
        <div className="w-12 h-12 bg-gh-accent/10 rounded-lg flex items-center justify-center mb-6 border border-gh-accent/20">
          <Shield className="w-6 h-6 text-gh-accent" />
        </div>
        <h1 className="text-3xl font-bold text-gh-fg">Privacy Policy</h1>
        <p className="text-sm text-gh-fgMuted">Last Updated: {new Date().toLocaleDateString()}</p>
      </div>

      <div className="prose prose-invert prose-sm max-w-none text-gh-fgMuted space-y-6">
        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3 flex items-center gap-2">
            <Lock className="w-4 h-4" /> 1. Information We Collect
          </h2>
          <p>
            GitScope is committed to protecting your privacy. We strictly collect only the necessary data required to provide our repository intelligence and profile analysis services. This includes:
          </p>
          <ul className="list-disc pl-5 space-y-2 mt-2">
            <li><strong>Public GitHub Data:</strong> When you search for a username or repository, we query the public GitHub API. We do not store or claim ownership of this public data.</li>
            <li><strong>Authentication Data:</strong> If you choose to create an account, we securely authenticate you (e.g. via OAuth). We only store basic profile information such as your email address and preferred name.</li>
            <li><strong>Saved Items:</strong> If you are signed in, the projects, ideas and reports you save are stored with your account until you remove them. If you are not, they stay in your browser, and move to your account when you sign in. Private pre-checks are only ever kept in your browser.</li>
            <li><strong>Usage Data:</strong> We may collect non-personally identifiable analytics to understand how our tool is used (e.g., search volume, page views) to improve our application.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">2. How We Use Your Data</h2>
          <p>The information we collect is used solely to:</p>
          <ul className="list-disc pl-5 space-y-2 mt-2">
            <li>Provide and maintain our service functionality.</li>
            <li>Enforce our daily rate limits to prevent abuse.</li>
            <li>Improve the accuracy of our AI intelligence models.</li>
          </ul>
          <p className="mt-2">We do <strong>not</strong> sell, rent, or trade your personal information to third parties.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">3. Cookies and Tracking</h2>
          <p>
            We use strictly necessary cookies to keep you authenticated and to remember your preferences (like your daily search count). We do not use intrusive third-party marketing trackers.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">4. Security</h2>
          <p>
            We implement industry-standard security measures to protect your personal information. However, no method of transmission over the Internet or electronic storage is 100% secure.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">5. Contact Us</h2>
          <p>
            If you have any questions or concerns about this Privacy Policy, please contact us at <a href="mailto:gitscopesupport@gmail.com" className="text-gh-accent hover:underline">gitscopesupport@gmail.com</a>.
          </p>
        </section>
      </div>
    </div>
  );
};
