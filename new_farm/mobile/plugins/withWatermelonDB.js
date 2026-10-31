const { withProjectBuildGradle } = require('@expo/config-plugins');

/**
 * Expo Config Plugin for WatermelonDB compatibility with AGP 8.0+
 * Ensures BuildConfig is generated for library subprojects without touching gradle.properties.
 */
function withWatermelonDB(config) {
  return withProjectBuildGradle(config, (modConfig) => {
    if (modConfig.modResults.language === 'groovy') {
      const injection = `
subprojects { subproject ->
    afterEvaluate {
        if (subproject.hasProperty("android")) {
            subproject.android {
                buildFeatures {
                    buildConfig = true
                }
            }
        }
    }
}
`;
      if (!modConfig.modResults.contents.includes('buildConfig = true')) {
        modConfig.modResults.contents += '\n' + injection;
      }
    }
    return modConfig;
  });
}

module.exports = withWatermelonDB;
