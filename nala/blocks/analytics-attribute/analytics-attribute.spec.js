export default {
  FeatureName: 'DX Analytics Attribute',
  features: [
    {
      tcid: '1',
      name: '@analytics-attribute-card-collection',
      path: '/digitalexperience/events/upcoming',
      tags: '@da-dx-analytics-attribute @regression @circleCi',
      data: {
        partnerLevel: 'dxp-platinum:',
        searchKeyWord: 'QA',
        filter: 'Session Format',
        checkBoxName: 'Online',
        daaLh: 'Card Collection | Filters: No Filters | Search Query: None',
        daaLhAfterSearch: 'Card Collection | Filters: Online | Search Query: QA',
      },
    },
    {
      tcid: '2',
      name: '@analytics-attribute-search-page',
      path: '/digitalexperience/drafts/automation/regression/search-page',
      tags: '@da-dx-analytics-attribute @regression @circleCi',
      data: {
        partnerLevel: 'dxp-platinum:',
        searchKeyWord: 'Automation',
        filter: 'Region',
        checkBoxName: 'North America',
        daaLh: 'Search Cards Content | Filters: No Filters | Search Query: None',
        daaLhAfterSearch: 'Search Cards Content | Filters: North America | Search Query: Automation',
      },
    },
  ],
};
