export default {
  FeatureName: 'Homepage Tiles',
  features: [
    {
      tcid: '1',
      name: '@homepage-tiles-logged-in-vs-logged-out',
      path: '/digitalexperience/drafts/automation/regression/journey-cards-test-page',
      tags: '@da-dx-homepage-tiles @regression @circleCi',
      data: {
        partnerLevel: 'dxp-tiles-platinum-admin:',
        todoTab: 'To do',
        completedTab: 'Completed',
        todoTilesCount: 9,
        desktopColumns: 3,
        firstTile: {
          label: 'Suggested next',
          title: 'How the Px Hub can help you',
          description: 'Explore how the Partner Experience Hub can help you grow, sell, and drive success',
          ctaText: 'Open',
          ctaUrl: 'https://partners.stage.adobe.com/digitalexperience/activation/guide/leveraging-pxhub',
        },
      },
    },
    {
      tcid: '2',
      name: '@homepage-tiles-completion-and-undo',
      path: '/digitalexperience/drafts/automation/regression/journey-cards-test-page',
      tags: '@da-dx-homepage-tiles @regression @circleCi',
      data: {
        partnerLevel: 'dxp-tiles-platinum-admin:',
        tileTitle: 'How the Px Hub can help you',
        markCompleteText: 'Mark complete',
        undoText: 'Undo',
        boardAnalyticsNotCompleted: 'Journey board | admin solution | total cards: 61 | completed cards: 0',
        boardAnalyticsCompleted: 'Journey board | admin solution | total cards: 61 | completed cards: 1',
      },
    },
  ],
};
