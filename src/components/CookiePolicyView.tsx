import React from 'react';
import { Cookie, Info } from 'lucide-react';

export const CookiePolicyView: React.FC = () => {
  return (
    <div className="max-w-[800px] mx-auto px-4 sm:px-6 py-12 md:py-16 space-y-8">
      <div className="space-y-3">
        <div className="w-12 h-12 bg-gh-accent/10 rounded-lg flex items-center justify-center mb-6 border border-gh-accent/20">
          <Cookie className="w-6 h-6 text-gh-accent" />
        </div>
        <h1 className="text-3xl font-bold text-gh-fg">Cookie Policy</h1>
        <p className="text-sm text-gh-fgMuted">Last Updated: {new Date().toLocaleDateString()}</p>
      </div>

      <div className="prose prose-invert prose-sm max-w-none text-gh-fgMuted space-y-6">
        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3 flex items-center gap-2">
            <Info className="w-4 h-4" /> 1. What Are Cookies?
          </h2>
          <p>
            Cookies are small text files that are placed on your computer or mobile device by websites you visit. They are widely used to make websites work, or work more efficiently, as well as to provide information to the owners of the site.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">2. How We Use Cookies</h2>
          <p>
            GitScope uses cookies primarily for essential platform functionalities. We do not use third-party tracking or advertising cookies.
          </p>
          <ul className="list-disc pl-5 space-y-2 mt-2">
            <li>
              <strong>Strictly Necessary Cookies:</strong> These cookies are essential for you to browse the website and use its features, such as accessing secure areas of the site (e.g. maintaining your authentication session) and enforcing daily search limits.
            </li>
            <li>
              <strong>Preference Cookies:</strong> These cookies allow us to remember choices you have made in the past, like your cookie consent preferences.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">3. Managing Cookies</h2>
          <p>
            You have the right to decide whether to accept or reject cookies. You can set or amend your web browser controls to accept or refuse cookies. If you choose to reject cookies, you may still use our website though your access to some functionality and areas of our website may be restricted.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">4. Updates to this Policy</h2>
          <p>
            We may update this Cookie Policy from time to time in order to reflect changes to the cookies we use or for other operational, legal or regulatory reasons. Please revisit this Cookie Policy regularly to stay informed about our use of cookies and related technologies.
          </p>
        </section>
      </div>
    </div>
  );
};
