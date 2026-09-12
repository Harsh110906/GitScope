import React from 'react';
import { FileText, CheckCircle } from 'lucide-react';

export const TermsConditionsView: React.FC = () => {
  return (
    <div className="max-w-[800px] mx-auto px-4 sm:px-6 py-12 md:py-16 space-y-8">
      <div className="space-y-3">
        <div className="w-12 h-12 bg-gh-accent/10 rounded-lg flex items-center justify-center mb-6 border border-gh-accent/20">
          <FileText className="w-6 h-6 text-gh-accent" />
        </div>
        <h1 className="text-3xl font-bold text-gh-fg">Terms and Conditions</h1>
        <p className="text-sm text-gh-fgMuted">Last Updated: {new Date().toLocaleDateString()}</p>
      </div>

      <div className="prose prose-invert prose-sm max-w-none text-gh-fgMuted space-y-6">
        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3 flex items-center gap-2">
            <CheckCircle className="w-4 h-4" /> 1. Acceptance of Terms
          </h2>
          <p>
            By accessing and using GitScope, you agree to be bound by these Terms and Conditions and all applicable laws and regulations. If you do not agree with any of these terms, you are prohibited from using this site.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">2. Use License</h2>
          <p>
            Permission is granted to temporarily access the materials (information or software) on GitScope's website for personal, non-commercial transitory viewing only. This is the grant of a license, not a transfer of title, and under this license you may not:
          </p>
          <ul className="list-disc pl-5 space-y-2 mt-2">
            <li>Modify or copy the materials;</li>
            <li>Use the materials for any commercial purpose;</li>
            <li>Attempt to decompile or reverse engineer any software contained on the site;</li>
            <li>Transfer the materials to another person or "mirror" the materials on any other server.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">3. Disclaimer</h2>
          <p>
            The materials on GitScope are provided on an 'as is' basis. GitScope makes no warranties, expressed or implied, and hereby disclaims and negates all other warranties including, without limitation, implied warranties or conditions of merchantability, fitness for a particular purpose, or non-infringement of intellectual property or other violation of rights.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">4. Limitations</h2>
          <p>
            In no event shall GitScope or its suppliers be liable for any damages (including, without limitation, damages for loss of data or profit, or due to business interruption) arising out of the use or inability to use the materials on GitScope, even if GitScope or an authorized representative has been notified orally or in writing of the possibility of such damage.
          </p>
        </section>
        
        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">5. Third-Party Data</h2>
          <p>
            GitScope interfaces with the public GitHub API. We do not claim ownership of any third-party repositories, code, or user profiles displayed on the platform. Your use of this data is subject to GitHub's own Terms of Service.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gh-fg mb-3">6. Modifications</h2>
          <p>
            GitScope may revise these terms of service at any time without notice. By using this website, you are agreeing to be bound by the then-current version of these terms of service.
          </p>
        </section>
      </div>
    </div>
  );
};
