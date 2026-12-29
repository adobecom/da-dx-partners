export default {
  FeatureName: 'Milo Popup',
  features: [
    {
      tcid: '1',
      name: '@milo-popup-submitted-user',
      path: '/digitalexperience/drafts/automation/regression/#',
      tags: '@da-dx-milo-popup @regression @circleCi',
      data: {
        partnerLevel: 'dx-submitted:',
        popupTitle: 'Welcome to the Adobe Digital Experience Partner Program!',
      },
    },
    {
      tcid: '2',
      name: '@milo-popup-locked-compliance-designation-legal',
      path: '/digitalexperience/drafts/automation/regression/#',
      tags: '@da-dx-milo-popup @regression @circleCi',
      data: {
        partnerLevel: 'dx-locked-compliance-past:',
        ctaText: 'Complete compliance',
        ctaUrl: 'https://partners.stage.adobe.com/digitalexperience/m/manageprofile/companyinfo/information?open=compliance',
        newPageUrl: 'https://partners.stage.adobe.com/digitalexperience/m/manageprofile/companyinfo/information',
      },
    },
    {
      tcid: '3',
      name: '@milo-popup-locked-missing-payment-not-billing-admin',
      path: '/digitalexperience/drafts/automation/regression/#',
      tags: '@da-dx-milo-popup @regression @circleCi',
      data: {
        partnerLevel: 'dx-locked-payment-future:',
        ctaText: 'Company contacts',
        ctaUrl: 'https://partners.stage.adobe.com/digitalexperience/m/manageprofile/companyinfo/contacts',
      },
    },
    {
      tcid: '4',
      name: '@milo-popup-locked-compliance-not-designation-legal',
      path: '/digitalexperience/drafts/automation/regression/#',
      tags: '@da-dx-milo-popup @regression @circleCi',
      data: {
        partnerLevel: 'dx-locked-compliance-past-admin:',
        companyName: 'DONOT USE Yugo DX Stage Locked Compliance Past Admin 2',
        ctaText: 'Partner Support',
        ctaUrl: 'https://partners.stage.adobe.com/digitalexperience/m/forms/case',
      },
    },
    {
      tcid: '5',
      name: '@milo-popup-locked-missing-payment-billing-admin',
      path: '/digitalexperience/drafts/automation/regression/#',
      tags: '@da-dx-milo-popup @regression @circleCi',
      data: {
        partnerLevel: 'dx-locked-payment-future-admin:',
        ctaText: 'Complete payment',
        ctaUrl: 'https://pp-staging.adobe.com/benefits-center.html',
      },
    },
    {
      tcid: '6',
      name: '@milo-popup-welcome-submitted-user-mobile',
      path: '/digitalexperience/drafts/automation/regression/#',
      tags: '@da-dx-milo-popup @regression @circleCi @mobile',
      data: {
        partnerLevel: 'dx-submitted:',
        popupTitle: 'Welcome to the Adobe Digital Experience Partner Program!',
        accountName: 'DONOT USE Yugo DX Stage Submitted in review2',
      },
    },
  ],
};
