// Strings for shared components (nav, pickers, onboarding, ATT pre-prompt).
export const tr = {
  'nav.home': 'Ana Sayfa',
  'nav.history': 'Geçmiş',
  'nav.profile': 'Profil',
  'nav.addBill': 'Fatura ekle',

  'common.back': 'Geri',
  'common.skip': 'Geç',
  'common.next': 'İleri',
  'common.start': 'Başla',
  'common.privacyPolicy': 'Gizlilik Politikası',
  'common.dataNotice': 'Aydınlatma Metni',

  'captcha.title': 'Güvenlik doğrulaması',

  // "Her ayın <b>5.</b> günü" — the day is bolded, so the sentence is split around it.
  'dayPicker.pre': 'Her ayın ',
  'dayPicker.daySuffix': '.',
  'dayPicker.post': ' günü',
  'dayPicker.aria': 'Ayın günü seç',

  'onboarding.aria': 'Uygulama tanıtımı',
  'onboarding.stepOf': '{n} / {total}',
  'onboarding.next': 'Devam',
  'onboarding.addFirst': 'İlk faturanı ekle',
  'onboarding.later': 'Önce uygulamaya bakayım',
  'onboarding.sample.month': 'Kasım faturası',
  'onboarding.sample.amount': 'Tutar',
  'onboarding.sample.usage': 'Tüketim',
  'onboarding.split.title': 'Faturan nereye gidiyor?',
  'onboarding.split.desc':
    'Watt Payı elektrik faturanı evindeki cihazlara bölüştürür; hangisinin sana kaç lira tuttuğunu görürsün.',
  'onboarding.bill.title': 'Faturanı ekle',
  'onboarding.bill.desc':
    'Fotoğrafını çek, tutarı ve tüketimi biz okuyalım. İstersen birkaç saniyede elle de yazabilirsin.',
  'onboarding.devices.title': 'Cihazlarını seç',
  'onboarding.devices.desc':
    'Evinde olanları işaretle, ne kadar kullandığını kabaca söyle. Buzdolabı gibi hep açık olanlar kendiliğinden tam sayılır.',
  'onboarding.result.title': 'Payını gör',
  'onboarding.result.desc':
    'Her cihazın faturadaki payını lira olarak gör. Fatura ekledikçe tahminler senin evine göre düzelir.',

  'att.title': 'Reklam deneyimini kişiselleştir',
  'att.desc': 'Devam edince iOS sana izin sorusunu gösterecek. Seçim tamamen senin.',
  'att.can': 'Ne sağlar',
  'att.cant': 'Ne yapmaz',
  'att.can1': 'Sana daha alakalı reklamlar gösterilmesine yardımcı olur.',
  'att.can2': 'Uygulamayı ücretsiz tutan reklam gelirini destekler.',
  'att.cant1': 'Fatura, cihaz veya tüketim verilerine erişmez.',
  'att.cant2': 'Reddedersen uygulama aynı şekilde çalışır; yalnızca reklamlar daha az kişisel olur.',
  'att.continue': 'Devam',
};

export const en: Record<keyof typeof tr, string> = {
  'nav.home': 'Home',
  'nav.history': 'History',
  'nav.profile': 'Profile',
  'nav.addBill': 'Add bill',

  'common.back': 'Back',
  'common.skip': 'Skip',
  'common.next': 'Next',
  'common.start': 'Get started',
  'common.privacyPolicy': 'Privacy Policy',
  'common.dataNotice': 'Data Notice',

  'captcha.title': 'Security check',

  'dayPicker.pre': 'On day ',
  'dayPicker.daySuffix': '',
  'dayPicker.post': ' of every month',
  'dayPicker.aria': 'Pick the day of the month',

  'onboarding.aria': 'App introduction',
  'onboarding.stepOf': '{n} / {total}',
  'onboarding.next': 'Continue',
  'onboarding.addFirst': 'Add your first bill',
  'onboarding.later': 'Look around first',
  'onboarding.sample.month': 'November bill',
  'onboarding.sample.amount': 'Amount',
  'onboarding.sample.usage': 'Usage',
  'onboarding.split.title': 'Where does your bill go?',
  'onboarding.split.desc':
    'Watt Payı splits your electricity bill across your appliances, so you see what each one really costs you.',
  'onboarding.bill.title': 'Add your bill',
  'onboarding.bill.desc':
    'Snap a photo and we’ll read the amount and usage. Or type them in — it takes a few seconds.',
  'onboarding.devices.title': 'Pick your appliances',
  'onboarding.devices.desc':
    'Tick what you have and roughly how much you use it. Always-on ones like the fridge count in full on their own.',
  'onboarding.result.title': 'See each share',
  'onboarding.result.desc':
    'See each appliance’s share of the bill in money. The more bills you add, the better the estimates fit your home.',

  'att.title': 'Personalize your ad experience',
  'att.desc': 'When you continue, iOS will ask for your permission. The choice is entirely yours.',
  'att.can': 'What it does',
  'att.cant': 'What it doesn’t do',
  'att.can1': 'Helps show you more relevant ads.',
  'att.can2': 'Supports the ad revenue that keeps the app free.',
  'att.cant1': 'It never accesses your bill, appliance or usage data.',
  'att.cant2': 'If you decline, the app works the same; ads just become less personal.',
  'att.continue': 'Continue',
};
