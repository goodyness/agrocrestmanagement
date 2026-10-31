const { withProjectBuildGradle, withGradleProperties } = require('@expo/config-plugins');

/**
 * Expo Config Plugin for WatermelonDB compatibility with AGP 8.0+
 * Ensures BuildConfig is generated for library subprojects (:nozbe_watermelondb).
 */
function withWatermelonDB(config) {
  // 1. Enable buildconfig globally via gradle.properties
  config = withGradleProperties(config, (modConfig) => {
    const key = 'android.defaults.buildfeatures.buildconfig';
    const exists = modConfig.modResults.some((item) => item.key === key);
    if (!exists) {
      modConfig.modResults.push({
        type: 'property',
        key,
        value: 'true',
      });
    }
    return modConfig;
  });

  // 2. Enable buildFeatures.buildConfig = true in all subprojects via root build.gradle
  config = withProjectBuildGradle(config, (modConfig) => {
    if (modConfig.modResults.language === 'groovy') {
      const injection = `
allprojects {
    afterEvaluate { project ->
        if (project.hasProperty("android")) {
            project.android {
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

  return config;
}

module.exports = withWatermelonDB;
