import { Link, useParams } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../utils/legal';

const DOCS = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      ['What we collect', 'Account details (email or phone), the meals, water, weight and profile information you enter, and, only if you allow it, health data from Apple Health or Health Connect (steps, energy, heart rate, weight and similar). Photos you choose for order screenshots are read on your device to extract text and are not uploaded.'],
      ['How it is used', 'To show your dashboard, sync your data between your devices, and calculate targets and progress. We do not sell your data and do not use it for advertising.'],
      ['Where it is stored', 'On your device, and in our cloud database (Supabase) when you are signed in so it can sync. Access is limited to your own account.'],
      ['Pro waitlist', 'If you join the waitlist we keep your email address so we can tell you when Wellora Pro is ready. To be removed, delete your account or write to us.'],
      ['Food search and labels', 'When you search for a dish we do not have, the dish name is sent to us and counted, without your account details, so we can add it. A product you add from its label (barcode, name, weight and nutrition values) is shared with other users without your name. Label photos are read on your phone and are not uploaded.'],
      ['Diagnostics', 'We may collect anonymous crash reports and basic usage events (such as which screens are opened). These never include the contents of your meals or your health data.'],
      ['Your choices', 'You can export or delete your data at any time. Settings → Delete account permanently removes your account and all cloud data. You can revoke health permissions in your phone settings.'],
      ['Contact', `Questions or requests: ${SUPPORT_EMAIL}`],
    ],
  },
  terms: {
    title: 'Terms of Use',
    sections: [
      ['Using Wellora', 'Wellora helps you track food, water and activity. You are responsible for the information you enter and for keeping your account secure.'],
      ['Not medical advice', 'Wellora is for general wellness and information only. It is not a medical device and does not diagnose, treat or prevent any condition. Calorie and nutrient values, including estimates, can be wrong. Talk to a doctor or dietitian before changing your diet or exercise, especially if you are pregnant, have a medical condition or an eating disorder.'],
      ['Food data', 'Food data comes from official nutrition disclosures, community sources such as Open Food Facts, and recipe-based estimates. Always check the label on the pack.'],
      ['Changes and availability', 'We may change or stop features, and we provide the app as is, without warranties, to the extent permitted by law.'],
      ['Contact', `Questions: ${SUPPORT_EMAIL}`],
    ],
  },
  disclaimer: {
    title: 'Health Disclaimer',
    sections: [
      ['General wellness only', 'Wellora is not a medical device and gives no medical advice. Targets and suggestions are general estimates. Consult a qualified professional before making health decisions. If you think you have a medical emergency, contact local emergency services.'],
    ],
  },
};

export default function Legal() {
  const { doc } = useParams();
  const d = DOCS[doc] || DOCS.privacy;
  return (
    <div className="max-w-2xl mx-auto px-5 pt-10 pb-8 text-zinc-200 space-y-5">
      <Link to="/settings" className="text-xs text-sky-400">← Back to Settings</Link>
      <h1 className="font-display text-2xl font-semibold text-white">{d.title}</h1>
      {d.sections.map(([h, t]) => (
        <section key={h} className="space-y-1">
          <h2 className="text-sm font-semibold text-white">{h}</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">{t}</p>
        </section>
      ))}
    </div>
  );
}
