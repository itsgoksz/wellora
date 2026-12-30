import { Link, useParams } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../utils/legal';

const DOCS = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      ['What we collect', 'Account details (your email address, or the name and email Apple or Google shares when you sign in with them), and the meals, water, weight and profile information you enter. Only if you allow it, we also read health data from Apple Health or Health Connect: steps, distance, energy, heart rate, sleep, workouts, weight and similar.'],
      ['How it is used', 'To show your dashboard, sync your data between your devices, and calculate targets and progress. We do not sell your data, and we do not use it, including health data, for advertising.'],
      ['Where it is stored', 'On your device, and in our cloud database (Supabase) so it can sync. This includes a daily summary of the health data you allow. Access is limited to your own account, apart from what you choose to share in Family Circle. If you allow it on iPhone, the meals, water and weight you log are also saved to Apple Health.'],
      ['Camera, photos and voice', 'Barcodes, nutrition labels and order screenshots are read on your phone, and the pictures are not uploaded. Voice logging uses the speech recognition of your phone or browser, whose maker (such as Apple or Google) may process the audio. We receive only the text.'],
      ['Location', 'If you ask Wellora to find walking trails, your location is used once, on your phone, to pick the nearest city. It is not saved or sent anywhere.'],
      ['Food search and labels', 'When you search for a dish we do not have, the dish name is sent to us and counted, without your account details, so we can add it. A product you add from its label (barcode, name, weight and nutrition values) is shared with other users without your name. If we do not have a barcode you scan, its number is sent to Open Food Facts to look the product up.'],
      ['Family Circle', 'If you start or join a circle, its members see the name you enter there and only the numbers you switch on: how many meals you logged, your water and your steps (which can come from Apple Health or Health Connect). They never see your foods, calories or weight. We keep up to about two weeks of these daily numbers. Turning a number off or leaving your circles deletes it from what is shared.'],
      ['Hevy', 'If you connect Hevy, your Hevy key and workouts stay on your phone. The key is sent only to Hevy.'],
      ['Pro waitlist', 'If you join the waitlist we keep your email address so we can tell you when Wellora Pro is ready. To be removed, delete your account or write to us.'],
      ['Diagnostics', 'We may collect crash reports (through Sentry) and basic usage events such as which screens are opened (through PostHog). We do not put the contents of your meals or your health data in them.'],
      ['How long we keep it', 'We keep your data until you delete it or your account. Settings → Delete account permanently removes your account and your cloud data. Products you added from a label stay available to others, with no link to you. Meals already saved to Apple Health stay there until you remove them in the Health app.'],
      ['Your choices', 'You can edit or delete what you log at any time, and write to us for a copy of your data. You can turn off health, camera, microphone and location access in your phone settings.'],
      ['Children', 'Wellora is not meant for children under 13, and we do not knowingly collect their data. If you believe a child has given us data, write to us and we will delete it.'],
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
