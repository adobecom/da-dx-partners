export default {
  FeatureName: 'Certification Popup',
  features: [
    {
      tcid: '0',
      name: '@certification-popup-expiration-181-days',
      path: '/digitalexperience/drafts/automation/regression/#',
      tags: '@da-dx-certification-popup @regression @circleCi',
      data: {
        partnerLevel: 'dx-certification-popup:',
        expirationInDays: 181,
      },
    },
    {
      tcid: '1',
      name: '@certification-popup-expiration-180-days',
      path: '/digitalexperience/drafts/automation/regression/#',
      tags: '@da-dx-certification-popup @regression @circleCi',
      data: {
        partnerLevel: 'dx-certification-popup:',
        expirationInDays: 180,
        renewUrl: 'https://certification.adobe.com/user/renewals',
      },
    },
    {
      tcid: '2',
      name: '@certification-popup-expiration-1-day',
      path: '/digitalexperience/drafts/automation/regression/#',
      tags: '@da-dx-certification-popup @mobile @regression @circleCi',
      data: {
        partnerLevel: 'dx-certification-popup:',
        expirationInDays: 1,
        renewUrl: 'https://certification.adobe.com/user/renewals',
      },
    },
  ],
};
